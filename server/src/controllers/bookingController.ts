import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { getRazorpay } from '../config/razorpay';
import { Booking } from '../models/Booking';
import { Event } from '../models/Event';
import { Ticket } from '../models/Ticket';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { generateQrDataUrl, generateTicketCode } from '../utils/qr';
import { verifyRazorpaySignature } from '../utils/razorpay';

async function restoreInventory(
  eventId: mongoose.Types.ObjectId,
  tierId: mongoose.Types.ObjectId,
  quantity: number
): Promise<void> {
  await Event.updateOne(
    { _id: eventId, 'ticketTiers._id': tierId },
    {
      $inc: {
        'ticketTiers.$.soldCount': -quantity,
        'ticketTiers.$.remainingCount': quantity,
      },
    }
  );
}

async function issueTickets(booking: {
  _id: mongoose.Types.ObjectId;
  eventId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  tierId: mongoose.Types.ObjectId;
  tierName: string;
  quantity: number;
}) {
  const docs = Array.from({ length: booking.quantity }, () => ({
    bookingId: booking._id,
    eventId: booking.eventId,
    userId: booking.userId,
    tierId: booking.tierId,
    tierName: booking.tierName,
    code: generateTicketCode(),
    status: 'valid' as const,
  }));

  return Ticket.insertMany(docs);
}

/**
 * Step 1: Atomically reserve tickets & create a Razorpay order (or confirm immediately for free tiers).
 */
export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const { eventId, tierId, quantity } = req.body as {
    eventId: string;
    tierId: string;
    quantity: number;
  };

  if (!mongoose.Types.ObjectId.isValid(eventId) || !mongoose.Types.ObjectId.isValid(tierId)) {
    throw new ApiError(400, 'Invalid event or tier ID');
  }

  const eventObjectId = new mongoose.Types.ObjectId(eventId);
  const tierObjectId = new mongoose.Types.ObjectId(tierId);

  // Check basic event existence and state first for clear error messages
  const targetEvent = await Event.findById(eventObjectId).lean();
  if (!targetEvent || targetEvent.status !== 'published') {
    throw new ApiError(404, 'Published event not found');
  }
  if (new Date(targetEvent.endDate) < new Date()) {
    throw new ApiError(400, 'This event has already ended');
  }
  const targetTier = targetEvent.ticketTiers.find((t) => t._id.toString() === tierId);
  if (!targetTier) {
    throw new ApiError(404, 'Ticket tier not found');
  }

  const totalAmount = targetTier.price * quantity;
  const isPaid = totalAmount > 0;

  // Fail fast before reserving inventory if paid event & Razorpay isn't configured
  const razorpayClient = isPaid ? getRazorpay() : null;

  // Atomic conditional reservation — prevents overselling on standalone local MongoDB
  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: eventObjectId,
      status: 'published',
      ticketTiers: {
        $elemMatch: {
          _id: tierObjectId,
          remainingCount: { $gte: quantity },
        },
      },
    },
    {
      $inc: {
        'ticketTiers.$.soldCount': quantity,
        'ticketTiers.$.remainingCount': -quantity,
      },
    },
    { new: true }
  );

  if (!reservedEvent) {
    throw new ApiError(409, 'Not enough tickets remaining for this tier');
  }

  // Free ticket flow — confirm immediately without Razorpay
  if (!isPaid) {
    let booking;
    try {
      booking = await Booking.create({
        eventId: eventObjectId,
        userId: req.user!.objectId,
        tierId: tierObjectId,
        tierName: targetTier.name,
        quantity,
        unitPrice: 0,
        totalAmount: 0,
        currency: 'INR',
        status: 'confirmed',
      });
      const tickets = await issueTickets(booking);
      res.status(201).json({
        success: true,
        requiresPayment: false,
        booking,
        tickets,
      });
      return;
    } catch (err) {
      await restoreInventory(eventObjectId, tierObjectId, quantity);
      if (booking) {
        await Booking.deleteOne({ _id: booking._id });
      }
      throw err;
    }
  }

  // Paid ticket flow — create Razorpay order & pending booking with expiry
  const expiresAt = new Date(Date.now() + env.BOOKING_EXPIRY_MINUTES * 60 * 1000);
  const receipt = `ep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    const order = await razorpayClient!.orders.create({
      amount: Math.round(totalAmount * 100), // INR -> paise
      currency: 'INR',
      receipt,
      notes: {
        eventId,
        tierId,
        userId: req.user!.id,
        quantity: String(quantity),
      },
    });

    const booking = await Booking.create({
      eventId: eventObjectId,
      userId: req.user!.objectId,
      tierId: tierObjectId,
      tierName: targetTier.name,
      quantity,
      unitPrice: targetTier.price,
      totalAmount,
      currency: 'INR',
      status: 'pending',
      razorpayOrderId: order.id,
      expiresAt,
    });

    res.status(201).json({
      success: true,
      requiresPayment: true,
      booking,
      razorpayOrder: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
      razorpayKeyId: env.RAZORPAY_KEY_ID,
      eventTitle: targetEvent.title,
      prefill: {
        name: req.user!.name,
        email: req.user!.email,
      },
    });
  } catch (err) {
    // Roll back reserved seats if Razorpay order or booking creation fails
    await restoreInventory(eventObjectId, tierObjectId, quantity);
    throw err;
  }
});

/**
 * Step 2: Verify Razorpay HMAC-SHA256 signature & issue QR tickets.
 */
export const verifyPayment = asyncHandler(async (req: Request, res: Response) => {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
    bookingId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  };

  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new ApiError(400, 'Invalid booking ID');
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }
  if (booking.userId.toString() !== req.user!.id) {
    throw new ApiError(403, 'Access denied');
  }
  if (booking.status === 'confirmed') {
    const existingTickets = await Ticket.find({ bookingId: booking._id }).lean();
    res.json({ success: true, booking, tickets: existingTickets });
    return;
  }
  if (booking.status !== 'pending') {
    throw new ApiError(409, `Booking cannot be confirmed in status "${booking.status}"`);
  }
  if (booking.razorpayOrderId !== razorpay_order_id) {
    throw new ApiError(400, 'Razorpay order ID mismatch');
  }

  const isValid = verifyRazorpaySignature(
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature
  );

  if (!isValid) {
    throw new ApiError(400, 'Invalid Razorpay payment signature');
  }

  // Atomically transition pending -> confirmed to prevent duplicate ticket issuance
  const confirmed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending' },
    {
      $set: {
        status: 'confirmed',
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
      },
      $unset: { expiresAt: '' },
    },
    { new: true }
  );

  if (!confirmed) {
    const fresh = await Booking.findById(booking._id).lean();
    const existingTickets = await Ticket.find({ bookingId: booking._id }).lean();
    res.json({ success: true, booking: fresh, tickets: existingTickets });
    return;
  }

  const tickets = await issueTickets(confirmed);

  res.json({
    success: true,
    booking: confirmed,
    tickets,
  });
});

/**
 * Release a pending booking when the user closes Razorpay checkout or payment fails.
 */
export const releasePendingBooking = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid booking ID');
  }

  const booking = await Booking.findOneAndUpdate(
    {
      _id: id,
      userId: req.user!.objectId,
      status: 'pending',
    },
    {
      $set: { status: 'cancelled' },
      $unset: { expiresAt: '' },
    },
    { new: true }
  );

  if (!booking) {
    throw new ApiError(404, 'Pending booking not found');
  }

  await restoreInventory(booking.eventId, booking.tierId, booking.quantity);

  res.json({ success: true, message: 'Reservation released', booking });
});

/**
 * Cancel a confirmed booking & release inventory back to the event tier.
 */
export const cancelBooking = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid booking ID');
  }

  const existing = await Booking.findById(id).lean();
  if (!existing) {
    throw new ApiError(404, 'Booking not found');
  }
  if (existing.userId.toString() !== req.user!.id) {
    throw new ApiError(403, 'Access denied');
  }
  if (existing.status !== 'confirmed') {
    throw new ApiError(400, `Cannot cancel a booking with status "${existing.status}"`);
  }

  const event = await Event.findById(existing.eventId).lean();
  if (event && new Date(event.startDate) <= new Date()) {
    throw new ApiError(400, 'Cannot cancel after the event has started');
  }

  const usedTickets = await Ticket.countDocuments({
    bookingId: existing._id,
    status: 'used',
  });
  if (usedTickets > 0) {
    throw new ApiError(400, 'Cannot cancel a booking with checked-in tickets');
  }

  const cancelled = await Booking.findOneAndUpdate(
    { _id: existing._id, status: 'confirmed' },
    { $set: { status: 'cancelled' } },
    { new: true }
  );

  if (!cancelled) {
    throw new ApiError(409, 'Booking was already updated');
  }

  await Promise.all([
    Ticket.updateMany({ bookingId: cancelled._id }, { $set: { status: 'cancelled' } }),
    restoreInventory(cancelled.eventId, cancelled.tierId, cancelled.quantity),
  ]);

  res.json({
    success: true,
    message:
      cancelled.totalAmount > 0
        ? 'Booking cancelled and seats released. Refund can be initiated from your Razorpay dashboard.'
        : 'Booking cancelled and seats released.',
    booking: cancelled,
  });
});

export const getMyBookings = asyncHandler(async (req: Request, res: Response) => {
  const bookings = await Booking.find({
    userId: req.user!.objectId,
    status: { $ne: 'pending' },
  })
    .populate('eventId', 'title venue city startDate endDate bannerUrl status')
    .sort({ createdAt: -1 })
    .lean();

  const bookingIds = bookings.map((b) => b._id);
  const tickets = await Ticket.find({ bookingId: { $in: bookingIds } }).lean();

  const ticketsWithQr = await Promise.all(
    tickets.map(async (t) => ({
      ...t,
      qrDataUrl: t.status === 'valid' ? await generateQrDataUrl(t.code) : undefined,
    }))
  );

  const byBooking = new Map<string, typeof ticketsWithQr>();
  for (const ticket of ticketsWithQr) {
    const key = ticket.bookingId.toString();
    const list = byBooking.get(key) ?? [];
    list.push(ticket);
    byBooking.set(key, list);
  }

  const result = bookings.map((b) => ({
    ...b,
    tickets: byBooking.get(b._id.toString()) ?? [],
  }));

  res.json({ success: true, data: result });
});

/**
 * Periodic job to expire unpaid Razorpay reservations and return seats to stock.
 */
export async function releaseExpiredBookings(): Promise<number> {
  const now = new Date();
  let released = 0;

  while (true) {
    const expired = await Booking.findOneAndUpdate(
      {
        status: 'pending',
        expiresAt: { $lte: now },
      },
      {
        $set: { status: 'expired' },
        $unset: { expiresAt: '' },
      },
      { new: true }
    );

    if (!expired) break;
    await restoreInventory(expired.eventId, expired.tierId, expired.quantity);
    released += 1;
  }

  return released;
}

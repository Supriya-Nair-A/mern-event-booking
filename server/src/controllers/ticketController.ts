import { Request, Response } from 'express';
import { Ticket } from '../models/Ticket';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { generateQrDataUrl } from '../utils/qr';

export const getTicketByCode = asyncHandler(async (req: Request, res: Response) => {
  const code = req.params.code.trim().toUpperCase();

  const ticket = await Ticket.findOne({ code })
    .populate('eventId', 'title venue city startDate endDate organizerId')
    .populate('userId', 'name email')
    .lean();

  if (!ticket) {
    throw new ApiError(404, 'Ticket not found');
  }

  const event = ticket.eventId as unknown as { organizerId?: { toString(): string } };
  const owner = ticket.userId as unknown as { _id?: { toString(): string } };
  const isOwner = owner?._id?.toString() === req.user!.id;
  const isOrganizer = event?.organizerId?.toString() === req.user!.id;

  if (!isOwner && !isOrganizer) {
    throw new ApiError(403, 'Access denied');
  }

  const qrDataUrl = await generateQrDataUrl(ticket.code);

  res.json({
    success: true,
    data: {
      ...ticket,
      qrDataUrl,
    },
  });
});

export const checkInTicket = asyncHandler(async (req: Request, res: Response) => {
  const { code, eventId } = req.body as { code: string; eventId?: string };
  const normalizedCode = code.trim().toUpperCase();

  const existing = await Ticket.findOne({ code: normalizedCode })
    .populate('eventId', 'title organizerId venue city startDate')
    .populate('userId', 'name email')
    .lean();

  if (!existing) {
    throw new ApiError(404, 'No ticket found with that code');
  }

  const eventDoc = existing.eventId as unknown as {
    _id: { toString(): string };
    title: string;
    organizerId: { toString(): string };
  };

  if (eventDoc.organizerId.toString() !== req.user!.id) {
    throw new ApiError(403, 'You can only check in tickets for your own events');
  }

  if (eventId && eventDoc._id.toString() !== eventId) {
    throw new ApiError(400, `This ticket belongs to "${eventDoc.title}", not the selected event`);
  }

  if (existing.status === 'cancelled') {
    throw new ApiError(409, 'This ticket has been cancelled');
  }

  if (existing.status === 'used') {
    throw new ApiError(
      409,
      `Ticket already checked in at ${existing.checkedInAt?.toLocaleString() ?? 'earlier'}`
    );
  }

  // Atomic status transition ensures the same QR cannot be scanned twice simultaneously
  const checkedIn = await Ticket.findOneAndUpdate(
    { _id: existing._id, status: 'valid' },
    {
      $set: {
        status: 'used',
        checkedInAt: new Date(),
        checkedInBy: req.user!.objectId,
      },
    },
    { new: true }
  )
    .populate('eventId', 'title venue city startDate')
    .populate('userId', 'name email')
    .lean();

  if (!checkedIn) {
    throw new ApiError(409, 'Ticket has already been checked in');
  }

  res.json({
    success: true,
    message: 'Ticket checked in successfully',
    data: checkedIn,
  });
});

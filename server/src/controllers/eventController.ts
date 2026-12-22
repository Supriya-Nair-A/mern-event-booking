import { Request, Response } from 'express';
import mongoose, { FilterQuery } from 'mongoose';
import { Booking } from '../models/Booking';
import { Event, IEvent } from '../models/Event';
import { Ticket } from '../models/Ticket';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const listEvents = asyncHandler(async (req: Request, res: Response) => {
  const { search, category, city, page = 1, limit = 12 } = req.query as {
    search?: string;
    category?: string;
    city?: string;
    page?: number;
    limit?: number;
  };

  const filter: FilterQuery<IEvent> = {
    status: 'published',
  };

  if (search?.trim()) {
    filter.$text = { $search: search.trim() };
  }
  if (category?.trim() && category !== 'All') {
    filter.category = category.trim();
  }
  if (city?.trim()) {
    filter.city = { $regex: city.trim(), $options: 'i' };
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));
  const skip = (pageNum - 1) * limitNum;

  const [events, total, categories] = await Promise.all([
    Event.find(filter)
      .populate('organizerId', 'name')
      .sort({ startDate: 1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Event.countDocuments(filter),
    Event.distinct('category', { status: 'published' }),
  ]);

  res.json({
    success: true,
    data: events,
    categories,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

export const getEventById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid event ID');
  }

  const event = await Event.findById(id).populate('organizerId', 'name email').lean();
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.status === 'draft') {
    const isOwner =
      req.user &&
      event.organizerId &&
      ((event.organizerId as unknown as { _id: mongoose.Types.ObjectId })._id?.toString() ===
        req.user.id);
    if (!isOwner) {
      throw new ApiError(404, 'Event not found');
    }
  }

  res.json({ success: true, data: event });
});

export const getMyEvents = asyncHandler(async (req: Request, res: Response) => {
  const events = await Event.find({ organizerId: req.user!.objectId })
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: events });
});

export const createEvent = asyncHandler(async (req: Request, res: Response) => {
  const {
    title,
    description,
    category,
    venue,
    city,
    startDate,
    endDate,
    bannerUrl,
    status,
    ticketTiers,
  } = req.body;

  if (new Date(endDate) <= new Date(startDate)) {
    throw new ApiError(400, 'End date must be after start date');
  }

  const preparedTiers = ticketTiers.map(
    (tier: { name: string; description?: string; price: number; capacity: number }) => ({
      name: tier.name,
      description: tier.description,
      price: tier.price,
      capacity: tier.capacity,
      soldCount: 0,
      remainingCount: tier.capacity,
    })
  );

  const event = await Event.create({
    organizerId: req.user!.objectId,
    title,
    description,
    category,
    venue,
    city,
    startDate: new Date(startDate),
    endDate: new Date(endDate),
    bannerUrl: bannerUrl || undefined,
    status: status ?? 'published',
    ticketTiers: preparedTiers,
  });

  res.status(201).json({ success: true, data: event });
});

export const updateEvent = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const event = await Event.findById(id);

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }
  if (event.organizerId.toString() !== req.user!.id) {
    throw new ApiError(403, 'You can only update your own events');
  }

  const {
    title,
    description,
    category,
    venue,
    city,
    startDate,
    endDate,
    bannerUrl,
    status,
    ticketTiers,
  } = req.body;

  if (title !== undefined) event.title = title;
  if (description !== undefined) event.description = description;
  if (category !== undefined) event.category = category;
  if (venue !== undefined) event.venue = venue;
  if (city !== undefined) event.city = city;
  if (startDate !== undefined) event.startDate = new Date(startDate);
  if (endDate !== undefined) event.endDate = new Date(endDate);
  if (bannerUrl !== undefined) event.bannerUrl = bannerUrl || undefined;
  if (status !== undefined) event.status = status;

  if (event.endDate <= event.startDate) {
    throw new ApiError(400, 'End date must be after start date');
  }

  if (Array.isArray(ticketTiers)) {
    const existingById = new Map(event.ticketTiers.map((t) => [t._id.toString(), t]));
    const updatedTiers = ticketTiers.map(
      (tier: {
        _id?: string;
        name: string;
        description?: string;
        price: number;
        capacity: number;
      }) => {
        if (tier._id && existingById.has(tier._id)) {
          const current = existingById.get(tier._id)!;
          if (tier.capacity < current.soldCount) {
            throw new ApiError(
              400,
              `Cannot reduce capacity of "${tier.name}" below ${current.soldCount} sold tickets`
            );
          }
          current.name = tier.name;
          current.description = tier.description;
          current.price = tier.price;
          current.capacity = tier.capacity;
          current.remainingCount = tier.capacity - current.soldCount;
          return current;
        }
        return {
          name: tier.name,
          description: tier.description,
          price: tier.price,
          capacity: tier.capacity,
          soldCount: 0,
          remainingCount: tier.capacity,
        };
      }
    );
    event.set('ticketTiers', updatedTiers);
  }

  await event.save();
  res.json({ success: true, data: event });
});

export const deleteEvent = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const event = await Event.findById(id);

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }
  if (event.organizerId.toString() !== req.user!.id) {
    throw new ApiError(403, 'You can only delete your own events');
  }

  const confirmedCount = await Booking.countDocuments({
    eventId: event._id,
    status: 'confirmed',
  });
  if (confirmedCount > 0) {
    throw new ApiError(
      400,
      'Cannot delete an event with confirmed bookings. Set status to "cancelled" instead.'
    );
  }

  await event.deleteOne();
  res.json({ success: true, message: 'Event deleted' });
});

export const getEventDashboard = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const event = await Event.findById(id).lean();

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }
  if (event.organizerId.toString() !== req.user!.id) {
    throw new ApiError(403, 'Access denied');
  }

  const [bookingStats, ticketStats] = await Promise.all([
    Booking.aggregate([
      { $match: { eventId: event._id, status: 'confirmed' } },
      {
        $group: {
          _id: '$tierName',
          bookings: { $sum: 1 },
          ticketsSold: { $sum: '$quantity' },
          revenue: { $sum: '$totalAmount' },
        },
      },
    ]),
    Ticket.aggregate([
      { $match: { eventId: event._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const totalCapacity = event.ticketTiers.reduce((acc, t) => acc + t.capacity, 0);
  const totalSold = event.ticketTiers.reduce((acc, t) => acc + t.soldCount, 0);
  const totalRevenue = bookingStats.reduce((acc, s) => acc + s.revenue, 0);

  const ticketCounts = ticketStats.reduce(
    (acc, item) => {
      acc[item._id as string] = item.count;
      return acc;
    },
    { valid: 0, used: 0, cancelled: 0 } as Record<string, number>
  );

  res.json({
    success: true,
    data: {
      event: {
        id: event._id,
        title: event.title,
        status: event.status,
        startDate: event.startDate,
        venue: event.venue,
        city: event.city,
        ticketTiers: event.ticketTiers,
      },
      summary: {
        totalCapacity,
        totalSold,
        remaining: totalCapacity - totalSold,
        totalRevenue,
        checkedIn: ticketCounts.used,
        validTickets: ticketCounts.valid,
        cancelledTickets: ticketCounts.cancelled,
      },
      tierBreakdown: bookingStats,
    },
  });
});

export const getEventAttendees = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const event = await Event.findById(id).lean();

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }
  if (event.organizerId.toString() !== req.user!.id) {
    throw new ApiError(403, 'Access denied');
  }

  const tickets = await Ticket.find({ eventId: event._id })
    .populate('userId', 'name email')
    .populate('bookingId', 'totalAmount status razorpayPaymentId createdAt')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: tickets });
});

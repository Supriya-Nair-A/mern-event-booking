import { Router } from 'express';
import { z } from 'zod';
import {
  createEvent,
  deleteEvent,
  getEventAttendees,
  getEventById,
  getEventDashboard,
  getMyEvents,
  listEvents,
  updateEvent,
} from '../controllers/eventController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

const tierSchema = z.object({
  _id: z.string().optional(),
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200).optional(),
  price: z.coerce.number().min(0).max(500000),
  capacity: z.coerce.number().int().min(1).max(100000),
});

const createEventSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(10).max(4000),
    category: z.string().trim().min(2).max(50),
    venue: z.string().trim().min(2).max(160),
    city: z.string().trim().min(2).max(80),
    startDate: z.string().datetime({ offset: true }).or(z.string().min(8)),
    endDate: z.string().datetime({ offset: true }).or(z.string().min(8)),
    bannerUrl: z.string().url().optional().or(z.literal('')),
    status: z.enum(['draft', 'published', 'cancelled']).optional(),
    ticketTiers: z.array(tierSchema).min(1, 'Add at least one ticket tier').max(10),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

const updateEventSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().min(10).max(4000).optional(),
    category: z.string().trim().min(2).max(50).optional(),
    venue: z.string().trim().min(2).max(160).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    startDate: z.string().min(8).optional(),
    endDate: z.string().min(8).optional(),
    bannerUrl: z.string().url().optional().or(z.literal('')),
    status: z.enum(['draft', 'published', 'cancelled']).optional(),
    ticketTiers: z.array(tierSchema).min(1).max(10).optional(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({ id: z.string().min(1) }),
});

router.get('/', listEvents);
router.get('/organizer/mine', authenticate, authorize('organizer'), getMyEvents);
router.get('/:id', getEventById);
router.get('/:id/dashboard', authenticate, authorize('organizer'), getEventDashboard);
router.get('/:id/attendees', authenticate, authorize('organizer'), getEventAttendees);
router.post('/', authenticate, authorize('organizer'), validate(createEventSchema), createEvent);
router.patch('/:id', authenticate, authorize('organizer'), validate(updateEventSchema), updateEvent);
router.delete('/:id', authenticate, authorize('organizer'), deleteEvent);

export default router;

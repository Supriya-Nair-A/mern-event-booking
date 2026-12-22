import { Router } from 'express';
import { z } from 'zod';
import { checkInTicket, getTicketByCode } from '../controllers/ticketController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

const checkInSchema = z.object({
  body: z.object({
    code: z.string().trim().min(4).max(40),
    eventId: z.string().optional(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

router.use(authenticate);

router.get('/:code', getTicketByCode);
router.post('/check-in', authorize('organizer'), validate(checkInSchema), checkInTicket);

export default router;

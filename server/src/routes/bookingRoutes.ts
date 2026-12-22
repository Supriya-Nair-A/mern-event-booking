import { Router } from 'express';
import { z } from 'zod';
import {
  cancelBooking,
  createOrder,
  getMyBookings,
  releasePendingBooking,
  verifyPayment,
} from '../controllers/bookingController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

const createOrderSchema = z.object({
  body: z.object({
    eventId: z.string().min(1),
    tierId: z.string().min(1),
    quantity: z.coerce.number().int().min(1).max(10),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

const verifyPaymentSchema = z.object({
  body: z.object({
    bookingId: z.string().min(1),
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

router.use(authenticate);

router.get('/me', getMyBookings);
router.post('/create-order', validate(createOrderSchema), createOrder);
router.post('/verify-payment', validate(verifyPaymentSchema), verifyPayment);
router.post('/:id/release', releasePendingBooking);
router.post('/:id/cancel', cancelBooking);

export default router;

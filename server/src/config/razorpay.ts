import Razorpay from 'razorpay';
import { env } from './env';
import { ApiError } from '../utils/ApiError';

let instance: Razorpay | null = null;

export function isRazorpayConfigured(): boolean {
  return Boolean(
    env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      !env.RAZORPAY_KEY_ID.includes('xxxxx')
  );
}

export function getRazorpay(): Razorpay {
  if (!isRazorpayConfigured()) {
    throw new ApiError(
      503,
      'Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env'
    );
  }
  if (!instance) {
    instance = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }
  return instance;
}

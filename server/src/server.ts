import app from './app';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';
import { isRazorpayConfigured } from './config/razorpay';
import { releaseExpiredBookings } from './controllers/bookingController';

async function bootstrap(): Promise<void> {
  await connectDB();

  const cleanupInterval = setInterval(() => {
    releaseExpiredBookings()
      .then((count) => {
        if (count > 0) {
          console.log(`Released ${count} expired pending booking(s)`);
        }
      })
      .catch((err) => {
        console.error('Failed to release expired bookings:', err);
      });
  }, 60 * 1000);

  const server = app.listen(env.PORT, () => {
    console.log(`EventPulse API running on http://localhost:${env.PORT}`);
    console.log(
      `Razorpay: ${isRazorpayConfigured() ? 'configured' : 'NOT configured (add keys to server/.env for paid events)'}`
    );
  });

  const shutdown = async () => {
    clearInterval(cleanupInterval);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});

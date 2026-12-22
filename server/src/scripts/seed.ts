import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db';
import { Booking } from '../models/Booking';
import { Event } from '../models/Event';
import { Ticket } from '../models/Ticket';
import { User } from '../models/User';

async function seed(): Promise<void> {
  await connectDB();

  await Promise.all([
    Ticket.deleteMany({}),
    Booking.deleteMany({}),
    Event.deleteMany({}),
    User.deleteMany({
      email: { $in: ['organizer@eventpulse.dev', 'attendee@eventpulse.dev'] },
    }),
  ]);

  const passwordHash = await bcrypt.hash('Password123!', 12);

  const organizer = await User.create({
    name: 'Aarav Mehta',
    email: 'organizer@eventpulse.dev',
    passwordHash,
    role: 'organizer',
  });

  await User.create({
    name: 'Priya Sharma',
    email: 'attendee@eventpulse.dev',
    passwordHash,
    role: 'attendee',
  });

  const day = 24 * 60 * 60 * 1000;
  const now = Date.now();

  const events = [
    {
      organizerId: organizer._id,
      title: 'React & TypeScript Summit Bengaluru 2027',
      description:
        'A full-day engineering conference exploring React Server Components, advanced TypeScript patterns, build performance, and scalable frontend architecture with hands-on lightning talks.',
      category: 'Tech',
      venue: 'NIMHANS Convention Centre',
      city: 'Bengaluru',
      startDate: new Date(now + 14 * day),
      endDate: new Date(now + 14 * day + 8 * 60 * 60 * 1000),
      bannerUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
      status: 'published',
      ticketTiers: [
        { name: 'Early Bird', description: 'Standard conference seat + lunch', price: 799, capacity: 100, soldCount: 0, remainingCount: 100 },
        { name: 'VIP Pass', description: 'Front-row seating + speaker lounge + swag kit', price: 2499, capacity: 30, soldCount: 0, remainingCount: 30 },
      ],
    },
    {
      organizerId: organizer._id,
      title: 'Indie Nights: Live Acoustic & Synth Showcase',
      description:
        'An intimate evening featuring four emerging independent bands blending acoustic storytelling with atmospheric analog synths under the stars.',
      category: 'Music',
      venue: 'Antisocial Lower Parel',
      city: 'Mumbai',
      startDate: new Date(now + 21 * day),
      endDate: new Date(now + 21 * day + 5 * 60 * 60 * 1000),
      bannerUrl: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80',
      status: 'published',
      ticketTiers: [
        { name: 'General Entry', description: 'Standing floor access', price: 499, capacity: 200, soldCount: 0, remainingCount: 200 },
        { name: 'Deck Table (Single)', description: 'Reserved balcony seat + 1 beverage coupon', price: 1299, capacity: 40, soldCount: 0, remainingCount: 40 },
      ],
    },
    {
      organizerId: organizer._id,
      title: 'Weekend Founders & Builders Meetup',
      description:
        'Connect with local developers, designers, and early-stage founders for lightning demos, feedback circles, and open networking. Free to attend — reserve your spot!',
      category: 'Community',
      venue: '91springboard Koramangala',
      city: 'Bengaluru',
      startDate: new Date(now + 7 * day),
      endDate: new Date(now + 7 * day + 3 * 60 * 60 * 1000),
      bannerUrl: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80',
      status: 'published',
      ticketTiers: [
        { name: 'Free RSVP', description: 'Community entry + coffee', price: 0, capacity: 80, soldCount: 0, remainingCount: 80 },
      ],
    },
    {
      organizerId: organizer._id,
      title: 'Practical MongoDB & Node.js Performance Workshop',
      description:
        'Hands-on 4-hour lab covering indexing strategies, aggregation pipelines, atomic concurrency patterns, and profiling production Node.js APIs.',
      category: 'Workshop',
      venue: 'T-Hub Phase 2',
      city: 'Hyderabad',
      startDate: new Date(now + 28 * day),
      endDate: new Date(now + 28 * day + 4 * 60 * 60 * 1000),
      bannerUrl: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80',
      status: 'published',
      ticketTiers: [
        { name: 'Workshop Seat', description: 'Bring your laptop; starter repo included', price: 599, capacity: 50, soldCount: 0, remainingCount: 50 },
      ],
    },
    {
      organizerId: organizer._id,
      title: 'Artisan Street Food & Craft Carnival',
      description:
        'Celebrate regional flavors, specialty coffee roasters, handmade ceramics, and live culinary pop-ups across 40+ curated stalls.',
      category: 'Food',
      venue: 'Jawaharlal Nehru Stadium Grounds',
      city: 'New Delhi',
      startDate: new Date(now + 35 * day),
      endDate: new Date(now + 35 * day + 7 * 60 * 60 * 1000),
      bannerUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=80',
      status: 'published',
      ticketTiers: [
        { name: 'Festival Pass', description: 'Full-day entry to all food & craft zones', price: 299, capacity: 500, soldCount: 0, remainingCount: 500 },
        { name: 'Tasting Bundle', description: 'Entry + ₹500 tasting vouchers', price: 749, capacity: 120, soldCount: 0, remainingCount: 120 },
      ],
    },
    {
      organizerId: organizer._id,
      title: 'Late-Night Stand-Up Comedy Gala',
      description:
        'A tightly curated lineup of five touring comics testing brand-new hour-long material in an intimate theater setting.',
      category: 'Comedy',
      venue: 'The Habitat Khar',
      city: 'Mumbai',
      startDate: new Date(now + 10 * day),
      endDate: new Date(now + 10 * day + 2.5 * 60 * 60 * 1000),
      bannerUrl: 'https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=80',
      status: 'published',
      ticketTiers: [
        { name: 'Standard Seat', description: 'General auditorium seating', price: 399, capacity: 120, soldCount: 0, remainingCount: 120 },
        { name: 'Front Row', description: 'Rows A–B (splash zone!)', price: 699, capacity: 24, soldCount: 0, remainingCount: 24 },
      ],
    },
  ];

  await Event.insertMany(events);

  console.log('Seed completed!');
  console.log('Demo Organizer -> organizer@eventpulse.dev / Password123!');
  console.log('Demo Attendee  -> attendee@eventpulse.dev / Password123!');
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});

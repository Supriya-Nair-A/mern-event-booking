export type UserRole = 'attendee' | 'organizer';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface TicketTier {
  _id: string;
  name: string;
  description?: string;
  price: number;
  capacity: number;
  soldCount: number;
  remainingCount: number;
}

export type EventStatus = 'draft' | 'published' | 'cancelled';

export interface EventItem {
  _id: string;
  organizerId: string | { _id: string; name: string; email?: string };
  title: string;
  description: string;
  category: string;
  venue: string;
  city: string;
  startDate: string;
  endDate: string;
  bannerUrl?: string;
  status: EventStatus;
  ticketTiers: TicketTier[];
  createdAt: string;
  updatedAt: string;
}

export type TicketStatus = 'valid' | 'used' | 'cancelled';

export interface TicketItem {
  _id: string;
  bookingId: string;
  eventId: string | Pick<EventItem, '_id' | 'title' | 'venue' | 'city' | 'startDate'>;
  userId: string | { _id: string; name: string; email: string };
  tierId: string;
  tierName: string;
  code: string;
  status: TicketStatus;
  checkedInAt?: string;
  qrDataUrl?: string;
  createdAt: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired';

export interface BookingItem {
  _id: string;
  eventId: Pick<EventItem, '_id' | 'title' | 'venue' | 'city' | 'startDate' | 'endDate' | 'bannerUrl' | 'status'>;
  tierId: string;
  tierName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  currency: 'INR';
  status: BookingStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  tickets: TicketItem[];
  createdAt: string;
}

export interface CreateOrderResponse {
  success: true;
  requiresPayment: boolean;
  booking: { _id: string; status: BookingStatus; totalAmount: number };
  tickets?: TicketItem[];
  razorpayOrder?: {
    id: string;
    amount: number;
    currency: string;
  };
  razorpayKeyId?: string;
  eventTitle?: string;
  prefill?: {
    name: string;
    email: string;
  };
}

export interface EventDashboardData {
  event: {
    id: string;
    title: string;
    status: EventStatus;
    startDate: string;
    venue: string;
    city: string;
    ticketTiers: TicketTier[];
  };
  summary: {
    totalCapacity: number;
    totalSold: number;
    remaining: number;
    totalRevenue: number;
    checkedIn: number;
    validTickets: number;
    cancelledTickets: number;
  };
  tierBreakdown: Array<{
    _id: string;
    bookings: number;
    ticketsSold: number;
    revenue: number;
  }>;
}

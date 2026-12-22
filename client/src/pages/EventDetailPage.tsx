import { ArrowLeft, Calendar, CheckCircle2, MapPin, Minus, Plus, ShieldCheck, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { CreateOrderResponse, EventItem } from '../types';
import { formatDateTime, formatINR } from '../utils/format';
import { openRazorpayCheckout } from '../utils/razorpay';

const FALLBACK_BANNER =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [selectedTierId, setSelectedTierId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadEvent = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<{ data: EventItem }>(`/events/${id}`);
      setEvent(data.data);
      const firstAvailable = data.data.ticketTiers.find((t) => t.remainingCount > 0);
      setSelectedTierId(firstAvailable?._id || data.data.ticketTiers[0]?._id || '');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load event'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  const selectedTier = event?.ticketTiers.find((t) => t._id === selectedTierId);
  const maxQty = Math.min(10, selectedTier?.remainingCount ?? 0);
  const totalAmount = (selectedTier?.price ?? 0) * quantity;

  const handleBook = async () => {
    if (!event || !selectedTier) return;
    if (!user) {
      navigate('/login', { state: { from: { pathname: `/events/${event._id}` } } });
      return;
    }

    setBookingLoading(true);
    setError('');
    setMessage('');

    let pendingBookingId: string | null = null;

    try {
      const { data } = await api.post<CreateOrderResponse>('/bookings/create-order', {
        eventId: event._id,
        tierId: selectedTier._id,
        quantity,
      });

      if (!data.requiresPayment) {
        setMessage('Booking confirmed! Redirecting to your tickets...');
        setTimeout(() => navigate('/my-tickets'), 800);
        return;
      }

      pendingBookingId = data.booking._id;

      const payment = await openRazorpayCheckout({
        keyId: data.razorpayKeyId || import.meta.env.VITE_RAZORPAY_KEY_ID || '',
        orderId: data.razorpayOrder!.id,
        amountPaise: data.razorpayOrder!.amount,
        currency: data.razorpayOrder!.currency,
        eventTitle: data.eventTitle || event.title,
        description: `${selectedTier.name} × ${quantity}`,
        prefill: data.prefill,
      });

      await api.post('/bookings/verify-payment', {
        bookingId: data.booking._id,
        ...payment,
      });

      setMessage('Payment verified! Redirecting to your QR tickets...');
      setTimeout(() => navigate('/my-tickets'), 800);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not complete booking');

      // Release reserved inventory immediately when checkout is dismissed or fails
      if (pendingBookingId) {
        try {
          await api.post(`/bookings/${pendingBookingId}/release`);
        } catch {
          // Periodic server cleanup will release it if this request fails
        }
        await loadEvent();
      }

      if (msg === 'PAYMENT_CANCELLED') {
        setError('Checkout closed. Your reserved seats have been released.');
      } else {
        setError(msg);
      }
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="font-semibold text-slate-700">{error || 'Event not found'}</p>
        <Link to="/" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Back to events
        </Link>
      </div>
    );
  }

  const organizerName =
    typeof event.organizerId === 'object' ? event.organizerId.name : 'Event Organizer';

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600">
        <ArrowLeft className="h-4 w-4" /> Back to events
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <img
              src={event.bannerUrl || FALLBACK_BANNER}
              alt={event.title}
              className="aspect-[16/9] w-full object-cover"
            />
            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  {event.category}
                </span>
                <StatusBadge status={event.status} />
              </div>

              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {event.title}
              </h1>
              <p className="mt-1 text-sm text-slate-500">Hosted by {organizerName}</p>

              <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                  <div className="text-sm">
                    <p className="font-semibold text-slate-900">Date & Time</p>
                    <p className="text-slate-600">{formatDateTime(event.startDate)}</p>
                    <p className="text-xs text-slate-500">Ends {formatDateTime(event.endDate)}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                  <div className="text-sm">
                    <p className="font-semibold text-slate-900">Venue</p>
                    <p className="text-slate-600">{event.venue}</p>
                    <p className="text-xs text-slate-500">{event.city}</p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <h2 className="text-lg font-bold text-slate-900">About this event</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {event.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Ticket className="h-5 w-5 text-indigo-600" /> Select Tickets
            </h2>

            <div className="mt-4 space-y-3">
              {event.ticketTiers.map((tier) => {
                const soldOut = tier.remainingCount === 0;
                const active = selectedTierId === tier._id;
                return (
                  <button
                    key={tier._id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => {
                      setSelectedTierId(tier._id);
                      setQuantity(1);
                    }}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      soldOut
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                        : active
                          ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-600'
                          : 'border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{tier.name}</p>
                        {tier.description && (
                          <p className="mt-0.5 text-xs text-slate-500">{tier.description}</p>
                        )}
                      </div>
                      <span className="shrink-0 font-bold text-indigo-700">
                        {formatINR(tier.price)}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-medium text-slate-500">
                      {soldOut ? 'Sold out' : `${tier.remainingCount} of ${tier.capacity} remaining`}
                    </p>
                  </button>
                );
              })}
            </div>

            {selectedTier && selectedTier.remainingCount > 0 && (
              <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                <span className="text-sm font-medium text-slate-700">Quantity</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-sm text-slate-600">Total</span>
              <span className="text-xl font-extrabold text-slate-900">{formatINR(totalAmount)}</span>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {error}
              </div>
            )}

            {message && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {message}
              </div>
            )}

            <button
              type="button"
              onClick={handleBook}
              disabled={
                bookingLoading ||
                !selectedTier ||
                selectedTier.remainingCount === 0 ||
                event.status !== 'published'
              }
              className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {bookingLoading
                ? 'Processing...'
                : !user
                  ? 'Log in to Book'
                  : totalAmount === 0
                    ? 'Reserve Free Ticket'
                    : `Pay ${formatINR(totalAmount)} with Razorpay`}
            </button>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Secured by Razorpay · Instant QR ticket</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

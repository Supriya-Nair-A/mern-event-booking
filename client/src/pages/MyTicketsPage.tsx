import { Calendar, MapPin, QrCode, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { TicketModal } from '../components/TicketModal';
import { BookingItem, TicketItem } from '../types';
import { formatDateTime, formatINR } from '../utils/format';

export function MyTicketsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [activeTicket, setActiveTicket] = useState<{ ticket: TicketItem; eventTitle: string } | null>(
    null
  );

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<{ data: BookingItem[] }>('/bookings/me');
      setBookings(data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load your bookings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    if (!window.confirm('Cancel this booking and release your reserved tickets?')) return;
    setCancellingId(bookingId);
    setError('');
    try {
      await api.post(`/bookings/${bookingId}/cancel`);
      await loadBookings();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not cancel booking'));
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Tickets</h1>
        <p className="mt-1 text-sm text-slate-500">
          View your bookings, open QR tickets for entry, or manage cancellations.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 font-semibold text-slate-700">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">Browse upcoming events and grab your first ticket.</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((booking) => {
            const ev = booking.eventId;
            const canCancel =
              booking.status === 'confirmed' &&
              new Date(ev.startDate) > new Date() &&
              !booking.tickets.some((t) => t.status === 'used');

            return (
              <div
                key={booking._id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={booking.status} />
                      <span className="text-xs text-slate-500">
                        {booking.tierName} × {booking.quantity} · {formatINR(booking.totalAmount)}
                      </span>
                    </div>
                    <Link
                      to={`/events/${ev._id}`}
                      className="mt-1.5 block text-lg font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {ev.title}
                    </Link>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> {formatDateTime(ev.startDate)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {ev.venue}, {ev.city}
                      </span>
                    </div>
                  </div>

                  {canCancel && (
                    <button
                      onClick={() => handleCancel(booking._id)}
                      disabled={cancellingId === booking._id}
                      className="self-start rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 sm:self-center"
                    >
                      {cancellingId === booking._id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </div>

                {booking.tickets.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
                    {booking.tickets.map((ticket) => (
                      <div
                        key={ticket._id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
                      >
                        <div>
                          <p className="font-mono text-xs font-bold text-slate-800">{ticket.code}</p>
                          <div className="mt-1">
                            <StatusBadge status={ticket.status} />
                          </div>
                        </div>

                        {ticket.status === 'valid' && (
                          <button
                            onClick={() => setActiveTicket({ ticket, eventTitle: ev.title })}
                            className="flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            <QrCode className="h-4 w-4" /> QR
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeTicket && (
        <TicketModal
          ticket={activeTicket.ticket}
          eventTitle={activeTicket.eventTitle}
          onClose={() => setActiveTicket(null)}
        />
      )}
    </div>
  );
}

import { BarChart3, IndianRupee, Plus, QrCode, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { EventDashboardData, EventItem } from '../types';
import { formatINR, formatShortDate } from '../utils/format';

export function OrganizerDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [dashboard, setDashboard] = useState<EventDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<{ data: EventItem[] }>('/events/organizer/mine');
      setEvents(data.data);
      if (data.data.length > 0 && !selectedId) {
        setSelectedId(data.data[0]._id);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load your events'));
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (!selectedId) {
      setDashboard(null);
      return;
    }
    api
      .get<{ data: EventDashboardData }>(`/events/${selectedId}/dashboard`)
      .then(({ data }) => setDashboard(data.data))
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load dashboard stats')));
  }, [selectedId]);

  const handleDelete = async (eventId: string) => {
    if (!window.confirm('Delete this event? Events with confirmed bookings cannot be deleted.')) return;
    setError('');
    try {
      await api.delete(`/events/${eventId}`);
      setSelectedId('');
      await loadEvents();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not delete event'));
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Organizer Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track live ticket sales, revenue, and attendee check-ins.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/check-in"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4" /> Check-In
          </Link>
          <Link
            to="/organizer/events/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Create Event
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 font-semibold text-slate-700">No events yet</p>
          <p className="mt-1 text-sm text-slate-500">Create your first event to start selling tickets.</p>
          <Link
            to="/organizer/events/new"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Create Event
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-1">
            {events.map((ev) => {
              const active = selectedId === ev._id;
              const sold = ev.ticketTiers.reduce((acc, t) => acc + t.soldCount, 0);
              const cap = ev.ticketTiers.reduce((acc, t) => acc + t.capacity, 0);
              return (
                <div
                  key={ev._id}
                  onClick={() => setSelectedId(ev._id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-50/40 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <StatusBadge status={ev.status} />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(ev._id);
                      }}
                      title="Delete event"
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <h3 className="mt-2 font-bold text-slate-900">{ev.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatShortDate(ev.startDate)} · {ev.city}
                  </p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${cap > 0 ? Math.min(100, (sold / cap) * 100) : 0}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {sold} / {cap} tickets sold
                  </p>
                </div>
              );
            })}
          </div>

          <div className="space-y-5 lg:col-span-2">
            {dashboard && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <IndianRupee className="h-4 w-4 text-emerald-600" /> Revenue
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {dashboard.summary.totalRevenue === 0
                        ? '₹0'
                        : formatINR(dashboard.summary.totalRevenue)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <Users className="h-4 w-4 text-indigo-600" /> Tickets Sold
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {dashboard.summary.totalSold}
                      <span className="text-sm font-medium text-slate-400">
                        {' '}
                        / {dashboard.summary.totalCapacity}
                      </span>
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <QrCode className="h-4 w-4 text-violet-600" /> Checked In
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {dashboard.summary.checkedIn}
                      <span className="text-sm font-medium text-slate-400">
                        {' '}
                        / {dashboard.summary.checkedIn + dashboard.summary.validTickets}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <h2 className="font-bold text-slate-900">Ticket Tier Breakdown</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Tier</th>
                          <th className="px-5 py-3">Price</th>
                          <th className="px-5 py-3">Sold / Cap</th>
                          <th className="px-5 py-3">Remaining</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dashboard.event.ticketTiers.map((tier) => (
                          <tr key={tier._id}>
                            <td className="px-5 py-3 font-medium text-slate-900">{tier.name}</td>
                            <td className="px-5 py-3 text-slate-600">{formatINR(tier.price)}</td>
                            <td className="px-5 py-3 text-slate-600">
                              {tier.soldCount} / {tier.capacity}
                            </td>
                            <td className="px-5 py-3 text-slate-600">{tier.remainingCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

import { CheckCircle2, QrCode, XCircle } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '../api/client';
import { EventItem, TicketItem } from '../types';

export function CheckInPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    ticket?: TicketItem;
  } | null>(null);

  useEffect(() => {
    api
      .get<{ data: EventItem[] }>('/events/organizer/mine')
      .then(({ data }) => {
        setEvents(data.data);
      })
      .catch(() => {});
  }, []);

  const handleCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setResult(null);

    try {
      const { data } = await api.post<{ message: string; data: TicketItem }>('/tickets/check-in', {
        code: code.trim().toUpperCase(),
        eventId: selectedEventId || undefined,
      });
      setResult({
        ok: true,
        message: data.message,
        ticket: data.data,
      });
      setCode('');
    } catch (err) {
      setResult({
        ok: false,
        message: getApiErrorMessage(err, 'Check-in failed'),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 py-4">
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
          <QrCode className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Ticket Check-In</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter or paste a ticket code (or scan with a USB/mobile QR reader) to verify and admit an attendee.
        </p>
      </div>

      <form
        onSubmit={handleCheckIn}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Filter by Event <span className="text-slate-400">(optional)</span>
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">Any of my events</option>
            {events.map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Ticket Code</label>
          <input
            type="text"
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="EP-XXXX-XXXX-XXXX"
            className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-base font-semibold tracking-wider uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:bg-indigo-300"
        >
          {loading ? 'Verifying...' : 'Verify & Check In'}
        </button>
      </form>

      {result && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-5 ${
            result.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {result.ok ? (
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
          )}
          <div className="text-sm">
            <p className="font-bold">{result.message}</p>
            {result.ticket && (
              <div className="mt-2 space-y-0.5 text-emerald-800">
                <p>
                  <span className="font-semibold">Code:</span> {result.ticket.code}
                </p>
                <p>
                  <span className="font-semibold">Tier:</span> {result.ticket.tierName}
                </p>
                {typeof result.ticket.userId === 'object' && (
                  <p>
                    <span className="font-semibold">Attendee:</span> {result.ticket.userId.name} (
                    {result.ticket.userId.email})
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

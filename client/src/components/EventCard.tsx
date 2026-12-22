import { Calendar, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EventItem } from '../types';
import { formatINR, formatShortDate } from '../utils/format';

const FALLBACK_BANNER =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1000&q=80';

export function EventCard({ event }: { event: EventItem }) {
  const minPrice = Math.min(...event.ticketTiers.map((t) => t.price));
  const totalRemaining = event.ticketTiers.reduce((acc, t) => acc + t.remainingCount, 0);

  return (
    <Link
      to={`/events/${event._id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-slate-100">
        <img
          src={event.bannerUrl || FALLBACK_BANNER}
          alt={event.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm backdrop-blur">
          {event.category}
        </span>
        {totalRemaining === 0 && (
          <span className="absolute right-3 top-3 rounded-full bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white">
            Sold Out
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-base font-bold text-slate-900 group-hover:text-indigo-600">
          {event.title}
        </h3>

        <div className="mt-2 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>{formatShortDate(event.startDate)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
            <span className="truncate">
              {event.venue}, {event.city}
            </span>
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
          <div>
            <span className="text-xs text-slate-500">From </span>
            <span className="font-bold text-slate-900">{formatINR(minPrice)}</span>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {totalRemaining > 0 ? `${totalRemaining} left` : 'Waitlist'}
          </span>
        </div>
      </div>
    </Link>
  );
}

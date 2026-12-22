import { X } from 'lucide-react';
import { TicketItem } from '../types';
import { StatusBadge } from './StatusBadge';

export function TicketModal({
  ticket,
  eventTitle,
  onClose,
}: {
  ticket: TicketItem;
  eventTitle: string;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="pr-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {ticket.tierName}
          </p>
          <h3 className="mt-1 text-lg font-bold text-slate-900">{eventTitle}</h3>
          <div className="mt-2">
            <StatusBadge status={ticket.status} />
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
          {ticket.qrDataUrl ? (
            <img
              src={ticket.qrDataUrl}
              alt={`QR code for ${ticket.code}`}
              className="h-52 w-52 rounded-lg bg-white p-2 shadow-sm"
            />
          ) : (
            <div className="flex h-40 w-40 items-center justify-center rounded-lg bg-slate-200 text-sm text-slate-500">
              QR unavailable
            </div>
          )}
          <p className="mt-3 font-mono text-sm font-bold tracking-wider text-slate-800">
            {ticket.code}
          </p>
          <p className="mt-1 text-center text-xs text-slate-500">
            Show this QR code at the venue entrance for check-in
          </p>
        </div>
      </div>
    </div>
  );
}

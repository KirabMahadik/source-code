import React, { useState } from 'react';
import { Bus, Check, Copy, Navigation, Ticket } from 'lucide-react';
import { BookingRecord } from '../types/travel';
import { buildTrackingLink, cancelBooking } from '../lib/bookingService';

interface MyTripsViewProps {
  bookings: BookingRecord[];
  userUid: string | null;
  onViewTicket: (booking: BookingRecord) => void;
  onTrackTrip: (bookingId: string) => void;
  onOpenDriver: (bookingId: string) => void;
  onGoToSearch: () => void;
}

export const MyTripsView: React.FC<MyTripsViewProps> = ({
  bookings,
  userUid,
  onViewTicket,
  onTrackTrip,
  onOpenDriver,
  onGoToSearch,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  if (!userUid) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Ticket className="w-8 h-8 text-blue-700 mx-auto mb-3" />
          <h1 className="text-2xl font-semibold text-slate-900">Sign in to view your trips</h1>
          <p className="mt-2 text-sm text-slate-600">
            Access your confirmed tickets, bus numbers, reminder messages, live tracking links, and
            pickup location controls.
          </p>
        </div>
      </section>
    );
  }

  if (bookings.length === 0) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Bus className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h1 className="text-2xl font-semibold text-slate-900">No bookings yet</h1>
          <p className="mt-2 text-sm text-slate-600">
            Search a route, pick your seats, and complete checkout to see your bookings here.
          </p>
          <button
            type="button"
            onClick={onGoToSearch}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
          >
            Search buses
          </button>
        </div>
      </section>
    );
  }

  const handleCopy = async (bookingId: string) => {
    try {
      await navigator.clipboard.writeText(buildTrackingLink(bookingId));
      setCopiedId(bookingId);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    try {
      await cancelBooking(bookingId);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">My trips</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage confirmed reservations, view bus numbers, and open live tracking links.
        </p>
      </div>

      <div className="space-y-4">
        {bookings.map((b) => (
          <article
            key={b.bookingId}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 tabular-nums">
                  <span className="font-mono font-semibold text-slate-900">{b.busNumber}</span>
                  <span aria-hidden="true"> · </span>
                  <span>PNR {b.pnr}</span>
                  <span aria-hidden="true"> · </span>
                  <span
                    className={
                      b.bookingStatus === 'confirmed'
                        ? 'text-emerald-700 font-medium'
                        : b.bookingStatus === 'completed'
                          ? 'text-blue-700 font-medium'
                          : 'text-red-700 font-medium'
                    }
                  >
                    {b.bookingStatus.charAt(0).toUpperCase() + b.bookingStatus.slice(1)}
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-slate-900 mt-1">
                  {b.originCity} to {b.destinationCity}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  {b.travelDate} · {b.departureTime} to {b.arrivalTime} ({b.durationLabel}) · {b.operatorName}
                </p>
              </div>

              <div className="sm:text-right">
                <div className="text-base font-mono font-semibold tabular-nums text-slate-900">
                  ₹{b.totalAmount}
                </div>
                <div className="text-xs font-mono text-slate-600 mt-0.5">
                  Seats: {b.seatNumbers.join(', ')}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pt-4 border-t border-slate-100">
              <span>60m reminder: {b.reminder60Sent ? 'Sent' : 'Scheduled'}</span>
              <span>30m reminder: {b.reminder30Sent ? 'Sent' : 'Scheduled'}</span>
              <span>
                15m pickup pin:{' '}
                <strong className="font-medium text-slate-900">
                  {b.pickupStatus === 'picked_up'
                    ? 'Picked up'
                    : b.pickupStatus === 'shared'
                      ? 'Shared with driver'
                      : 'Pending'}
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onTrackTrip(b.bookingId)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Live track & pickup</span>
              </button>
              <button
                type="button"
                onClick={() => onViewTicket(b)}
                className="px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                View confirmation
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(b.bookingId)}
                className="px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {copiedId === b.bookingId ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === b.bookingId ? 'Copied link' : 'Copy tracking link'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenDriver(b.bookingId)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Driver View
              </button>
              {b.bookingStatus === 'confirmed' && (
                <button
                  type="button"
                  disabled={cancellingId === b.bookingId}
                  onClick={() => void handleCancel(b.bookingId)}
                  className="px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors ml-auto whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {cancellingId === b.bookingId ? 'Cancelling...' : 'Cancel booking'}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, Navigation, Printer, X } from 'lucide-react';
import { BookingRecord } from '../types/travel';
import { buildTrackingLink } from '../lib/bookingService';

interface TicketConfirmationProps {
  booking: BookingRecord;
  onClose: () => void;
  onOpenTracker: (bookingId: string) => void;
}

export const TicketConfirmation: React.FC<TicketConfirmationProps> = ({
  booking,
  onClose,
  onOpenTracker,
}) => {
  const [copiedMsg, setCopiedMsg] = useState(false);
  const trackingLink = buildTrackingLink(booking.bookingId);

  const confirmationMessage = [
    `PK Travels Booking Confirmed`,
    `PNR: ${booking.pnr}`,
    `Bus Number: ${booking.busNumber} (${booking.operatorName})`,
    `Route: ${booking.originCity} to ${booking.destinationCity}`,
    `Date & Departure: ${booking.travelDate} at ${booking.departureTime}`,
    `Seats: ${booking.seatNumbers.join(', ')}`,
    `Boarding: ${booking.boardingPoint}`,
    `Live Tracking Link: ${trackingLink}`,
    `Note: You will receive reminders 60 & 30 min before departure, and a pickup location prompt 15 min prior.`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(confirmationMessage);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2200);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl shadow-xl my-8 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Booking confirmed</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Your confirmation message with bus number{' '}
                <span className="font-mono font-semibold text-slate-900">{booking.busNumber}</span> is ready.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Primary ticket details */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">Bus number</div>
              <div className="text-base font-mono font-semibold text-slate-900 mt-0.5">
                {booking.busNumber}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">PNR number</div>
              <div className="text-base font-mono font-semibold text-slate-900 mt-0.5">{booking.pnr}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Seat numbers</div>
              <div className="text-base font-mono font-semibold text-slate-900 mt-0.5">
                {booking.seatNumbers.join(', ')}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Amount paid</div>
              <div className="text-base font-mono font-semibold tabular-nums text-emerald-700 mt-0.5">
                ₹{booking.totalAmount}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Journey</div>
              <div className="font-medium text-slate-900 mt-0.5">
                {booking.originCity} to {booking.destinationCity}
              </div>
              <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {booking.travelDate} · {booking.departureTime} to {booking.arrivalTime} ({booking.durationLabel})
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Boarding point</div>
              <div className="font-medium text-slate-900 mt-0.5">{booking.boardingPoint}</div>
              <div className="text-xs text-slate-600 mt-0.5">{booking.operatorName} · {booking.busType}</div>
            </div>
          </div>

          {/* Ready-to-share confirmation message */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600">Confirmation message (SMS / WhatsApp ready)</span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
              >
                {copiedMsg ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedMsg ? 'Copied' : 'Copy message'}</span>
              </button>
            </div>
            <pre className="text-xs font-mono leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 whitespace-pre-wrap break-words">
              {confirmationMessage}
            </pre>
          </div>

          {/* Automated reminder schedule preview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="font-semibold text-slate-900">60 min before</div>
              <p className="text-slate-600 mt-1">Departure reminder with bus number and live tracking link.</p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="font-semibold text-slate-900">30 min before</div>
              <p className="text-slate-600 mt-1">Boarding bay alert with live tracking link.</p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="font-semibold text-slate-900">15 min before</div>
              <p className="text-slate-600 mt-1">Asks for your exact starting location to guide the driver.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Print ticket</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTracker(booking.bookingId)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Navigation className="w-4 h-4" />
              <span>Open live tracking & reminders</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

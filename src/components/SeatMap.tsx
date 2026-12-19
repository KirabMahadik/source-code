import React, { useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { getSeatCodes } from '../data/fleet';
import { BusService } from '../types/travel';
import { BOOKING_LIMITS } from '../lib/validation';

interface SeatMapProps {
  service: BusService;
  bookedSeats: string[];
  selectedSeats: string[];
  onToggleSeat: (seatCode: string) => void;
  onClose: () => void;
  onProceed: () => void;
  loadingSeats?: boolean;
}

export const SeatMap: React.FC<SeatMapProps> = ({
  service,
  bookedSeats,
  selectedSeats,
  onToggleSeat,
  onClose,
  onProceed,
  loadingSeats = false,
}) => {
  const [deck, setDeck] = useState<'lower' | 'upper'>('lower');
  const { lower, upper } = getSeatCodes(service.layoutType);
  const activeSeats = deck === 'upper' && upper.length > 0 ? upper : lower;
  const bookedSet = new Set(bookedSeats);
  const selectedSet = new Set(selectedSeats);
  const isSleeper = service.layoutType === 'sleeper_double';
  const totalFare = selectedSeats.length * service.farePerSeat;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl shadow-xl my-8 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 truncate">
              Select seats · {service.operatorName}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
              <span className="font-mono font-medium text-slate-800">{service.busNumber}</span>
              <span aria-hidden="true"> · </span>
              <span>{service.busType}</span>
              <span aria-hidden="true"> · </span>
              <span>
                {service.departureTime} to {service.arrivalTime}
              </span>
              <span aria-hidden="true"> · </span>
              <span>Max {BOOKING_LIMITS.maxSeatsPerOrder} seats</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close seat selector"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Interactive Deck Canvas */}
          <div className="lg:col-span-7 p-6 border-b lg:border-b-0 lg:border-r border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              {isSleeper ? (
                <div className="inline-flex p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setDeck('lower')}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      deck === 'lower' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Lower Deck
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeck('upper')}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      deck === 'upper' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Upper Deck
                  </button>
                </div>
              ) : (
                <span className="text-xs font-medium text-slate-600">Standard 2+2 Coach Layout</span>
              )}

              {/* Accessible legend with icons + explicit text (no hue-only signaling) */}
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded border border-slate-300 bg-white inline-block" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded bg-blue-700 text-white inline-flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded bg-slate-200 border border-slate-300 text-slate-500 inline-flex items-center justify-center">
                    <Lock className="w-2.5 h-2.5" />
                  </span>
                  Booked
                </span>
              </div>
            </div>

            {loadingSeats ? (
              <div className="py-16 text-center text-sm text-slate-500">
                Syncing live seat availability...
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <span className="text-xs text-slate-500">Front of bus</span>
                  <span className="text-xs font-medium text-slate-700 border border-slate-300 bg-white px-2.5 py-1 rounded">
                    Driver cabin
                  </span>
                </div>

                {isSleeper ? (
                  <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                    {activeSeats.map((code) => {
                      const isBooked = bookedSet.has(code);
                      const isSelected = selectedSet.has(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          disabled={isBooked}
                          onClick={() => onToggleSeat(code)}
                          aria-label={`Berth ${code} ${isBooked ? 'booked' : isSelected ? 'selected' : 'available'}`}
                          className={`h-16 rounded-lg border text-xs font-mono font-semibold flex flex-col items-center justify-center gap-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                            isBooked
                              ? 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
                              : isSelected
                                ? 'bg-blue-700 border-blue-700 text-white'
                                : 'bg-white border-slate-300 text-slate-900 hover:border-blue-600 hover:bg-blue-50'
                          }`}
                        >
                          <span>{code}</span>
                          {isBooked ? (
                            <Lock className="w-3 h-3" />
                          ) : isSelected ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <span className="text-[11px] font-sans font-normal text-slate-500">
                              Berth
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2.5 max-w-sm mx-auto">
                    {[1, 2, 3, 4, 5, 6, 7].map((row) => (
                      <div key={row} className="grid grid-cols-5 gap-2 items-center">
                        {[`${row}A`, `${row}B`].map((code) => {
                          const isBooked = bookedSet.has(code);
                          const isSelected = selectedSet.has(code);
                          return (
                            <button
                              key={code}
                              type="button"
                              disabled={isBooked}
                              onClick={() => onToggleSeat(code)}
                              aria-label={`Seat ${code} ${isBooked ? 'booked' : isSelected ? 'selected' : 'available'}`}
                              className={`h-11 rounded-lg border text-xs font-mono font-semibold flex items-center justify-center gap-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                                isBooked
                                  ? 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
                                  : isSelected
                                    ? 'bg-blue-700 border-blue-700 text-white'
                                    : 'bg-white border-slate-300 text-slate-900 hover:border-blue-600 hover:bg-blue-50'
                              }`}
                            >
                              <span>{code}</span>
                              {isBooked && <Lock className="w-3 h-3" />}
                              {isSelected && <Check className="w-3 h-3" />}
                            </button>
                          );
                        })}
                        <div className="text-center text-[11px] text-slate-400">aisle</div>
                        {[`${row}C`, `${row}D`].map((code) => {
                          const isBooked = bookedSet.has(code);
                          const isSelected = selectedSet.has(code);
                          return (
                            <button
                              key={code}
                              type="button"
                              disabled={isBooked}
                              onClick={() => onToggleSeat(code)}
                              aria-label={`Seat ${code} ${isBooked ? 'booked' : isSelected ? 'selected' : 'available'}`}
                              className={`h-11 rounded-lg border text-xs font-mono font-semibold flex items-center justify-center gap-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                                isBooked
                                  ? 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
                                  : isSelected
                                    ? 'bg-blue-700 border-blue-700 text-white'
                                    : 'bg-white border-slate-300 text-slate-900 hover:border-blue-600 hover:bg-blue-50'
                              }`}
                            >
                              <span>{code}</span>
                              {isBooked && <Lock className="w-3 h-3" />}
                              {isSelected && <Check className="w-3 h-3" />}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Selection Summary */}
          <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Your selection</h3>
              <dl className="mt-4 space-y-3 text-sm border-t border-slate-100 pt-4">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Bus number</dt>
                  <dd className="font-mono font-medium text-slate-900">{service.busNumber}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Selected seats</dt>
                  <dd className="font-mono font-medium text-slate-900 text-right">
                    {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None yet'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Fare per seat</dt>
                  <dd className="font-mono tabular-nums text-slate-900">₹{service.farePerSeat}</dd>
                </div>
                <div className="flex justify-between gap-4 pt-3 border-t border-slate-200 text-base font-semibold">
                  <dt className="text-slate-900">Total fare</dt>
                  <dd className="font-mono tabular-nums text-slate-900">₹{totalFare}</dd>
                </div>
              </dl>

              <p className="mt-5 text-xs text-slate-600 leading-relaxed">
                After payment, you will receive a confirmation message with bus number{' '}
                <span className="font-mono font-medium text-slate-800">{service.busNumber}</span>,
                automated 60 and 30-minute reminders with a live tracking link, and a 15-minute
                pickup location prompt for the driver.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectedSeats.length === 0}
                onClick={onProceed}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                Continue to payment
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

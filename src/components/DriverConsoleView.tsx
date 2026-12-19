import React, { useEffect, useState } from 'react';
import { Bus, CheckCircle2, Loader2, MapPin, Navigation, Play, Square } from 'lucide-react';
import { interpolateLatLng } from '../data/fleet';
import { BookingRecord } from '../types/travel';
import {
  completeTrip,
  markPassengerPickedUp,
  updateDriverTelemetry,
} from '../lib/bookingService';
import { bearingDegrees } from '../lib/validation';
import { RouteMap } from './RouteMap';

interface DriverConsoleViewProps {
  bookings: BookingRecord[];
  selectedBookingId: string | null;
  userUid: string | null;
  onSelectBooking: (bookingId: string) => void;
  onOpenPassengerView: (bookingId: string) => void;
  onGoToSearch: () => void;
}

export const DriverConsoleView: React.FC<DriverConsoleViewProps> = ({
  bookings,
  selectedBookingId,
  userUid,
  onSelectBooking,
  onOpenPassengerView,
  onGoToSearch,
}) => {
  const activeBooking =
    bookings.find((b) => b.bookingId === selectedBookingId) || bookings[0] || null;

  const [autoDrive, setAutoDrive] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setAutoDrive(false);
    setStatusNote(activeBooking?.busStatusNote || '');
    setFeedback('');
  }, [activeBooking?.bookingId]);

  // Controlled GPS broadcast loop (every 4 seconds while active — gentle on Firestore quota)
  useEffect(() => {
    if (!autoDrive || !activeBooking || activeBooking.bookingStatus !== 'confirmed') return;
    let currentProgress = activeBooking.busProgress || 0;

    const timer = window.setInterval(() => {
      currentProgress = Math.min(1, currentProgress + 0.08);
      const origin = { lat: activeBooking.originLat, lng: activeBooking.originLng };
      const dest = { lat: activeBooking.destLat, lng: activeBooking.destLng };
      const next = interpolateLatLng(origin, dest, currentProgress);
      const ahead = interpolateLatLng(origin, dest, Math.min(1, currentProgress + 0.02));
      const speed = currentProgress >= 1 ? 0 : 62 + Math.round((currentProgress * 17) % 14);
      const note =
        currentProgress >= 1
          ? `Arrived at ${activeBooking.destinationCity} terminal`
          : currentProgress < 0.15
            ? `En route to pickup: ${activeBooking.pickupLabel.slice(0, 60)}`
            : `Cruising on highway · ${Math.round(currentProgress * 100)}% complete`;

      void updateDriverTelemetry(activeBooking.bookingId, {
        lat: next.lat,
        lng: next.lng,
        speedKmh: speed,
        progress: currentProgress,
        heading: bearingDegrees(next, ahead),
        statusNote: note,
      });

      if (currentProgress >= 1) {
        setAutoDrive(false);
      }
    }, 4000);

    return () => window.clearInterval(timer);
  }, [autoDrive, activeBooking?.bookingId, activeBooking?.bookingStatus]);

  if (!userUid) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Bus className="w-8 h-8 text-blue-700 mx-auto mb-3" />
          <h1 className="text-2xl font-semibold text-slate-900">Sign in to open Driver View</h1>
          <p className="mt-2 text-sm text-slate-600">
            Drivers view live passenger pickup pins shared 15 minutes before departure and broadcast
            real-time bus GPS coordinates to every tracking link.
          </p>
        </div>
      </section>
    );
  }

  if (!activeBooking) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Bus className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h1 className="text-2xl font-semibold text-slate-900">No assigned trips yet</h1>
          <p className="mt-2 text-sm text-slate-600">
            Book a trip first to test both the passenger reminders flow and the driver pickup map in
            the same application.
          </p>
          <button
            type="button"
            onClick={onGoToSearch}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
          >
            Book a test trip
          </button>
        </div>
      </section>
    );
  }

  const origin = { lat: activeBooking.originLat, lng: activeBooking.originLng };
  const dest = { lat: activeBooking.destLat, lng: activeBooking.destLng };
  const pickupCoords = {
    lat: activeBooking.pickupLat || activeBooking.startLat || activeBooking.originLat,
    lng: activeBooking.pickupLng || activeBooking.startLng || activeBooking.originLng,
  };

  const handleAdvanceStep = async (targetProgress: number) => {
    setSaving(true);
    setFeedback('');
    try {
      const next = interpolateLatLng(origin, dest, targetProgress);
      const ahead = interpolateLatLng(origin, dest, Math.min(1, targetProgress + 0.02));
      const note =
        statusNote.trim() ||
        (targetProgress === 0
          ? `Ready at ${activeBooking.boardingPoint}`
          : targetProgress >= 1
            ? `Arrived at ${activeBooking.destinationCity}`
            : `Live GPS updated · ${Math.round(targetProgress * 100)}% of route`);
      await updateDriverTelemetry(activeBooking.bookingId, {
        lat: next.lat,
        lng: next.lng,
        speedKmh: targetProgress >= 1 || targetProgress === 0 ? 0 : 68,
        progress: targetProgress,
        heading: bearingDegrees(next, ahead),
        statusNote: note,
      });
      setFeedback('Bus GPS location broadcasted to live tracking link.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmPickup = async () => {
    setSaving(true);
    setFeedback('');
    try {
      await markPassengerPickedUp(activeBooking, userUid);
      setFeedback(`Marked ${activeBooking.passengerName} as boarded.`);
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteTrip = async () => {
    setSaving(true);
    setAutoDrive(false);
    try {
      await completeTrip(activeBooking.bookingId);
      setFeedback('Trip marked completed.');
    } finally {
      setSaving(false);
    }
  };

  const isConfirmed = activeBooking.bookingStatus === 'confirmed';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Driver pickup console
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            View passenger 15-minute pickup pins on the map and broadcast live GPS updates for bus{' '}
            <span className="font-mono font-semibold text-slate-900">{activeBooking.busNumber}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {bookings.length > 1 && (
            <select
              value={activeBooking.bookingId}
              onChange={(e) => onSelectBooking(e.target.value)}
              aria-label="Select assigned bus trip"
              className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              {bookings.map((b) => (
                <option key={b.bookingId} value={b.bookingId}>
                  {b.busNumber} · {b.passengerName} ({b.travelDate})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onOpenPassengerView(activeBooking.bookingId)}
            className="h-10 px-4 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Passenger Tracker View
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-lg px-4 py-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Shared Live Map */}
        <div className="lg:col-span-7 space-y-5">
          <RouteMap
            origin={origin}
            originLabel={activeBooking.originCity}
            destination={dest}
            destinationLabel={activeBooking.destinationCity}
            busPosition={{ lat: activeBooking.busLat, lng: activeBooking.busLng }}
            busNumber={activeBooking.busNumber}
            pickupPin={pickupCoords}
            pickupLabel={activeBooking.pickupLabel}
            heightClassName="h-[430px]"
          />

          {/* Broadcast controls */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Live GPS broadcast</h2>
                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  Current progress: <span className="font-mono font-semibold">{Math.round((activeBooking.busProgress || 0) * 100)}%</span>
                  <span aria-hidden="true"> · </span>
                  <span>Speed: {Math.round(activeBooking.busSpeedKmh || 0)} km/h</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isConfirmed}
                  onClick={() => setAutoDrive((v) => !v)}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                    autoDrive
                      ? 'bg-red-700 text-white hover:bg-red-800'
                      : 'bg-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  {autoDrive ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{autoDrive ? 'Stop broadcast' : 'Start live trip'}</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="driver-status-note" className="block text-xs font-medium text-slate-600 mb-1.5">
                Status message for passengers
              </label>
              <input
                id="driver-status-note"
                type="text"
                disabled={!isConfirmed}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Approaching Wakad pickup bay in 8 mins"
                className="w-full h-10 px-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {[0, 0.25, 0.5, 0.75, 1].map((step) => (
                <button
                  key={step}
                  type="button"
                  disabled={!isConfirmed || saving}
                  onClick={() => void handleAdvanceStep(step)}
                  className="px-3 py-1.5 text-xs font-mono font-medium bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 text-slate-800 disabled:opacity-50"
                >
                  {Math.round(step * 100)}%
                </button>
              ))}
              {saving && <Loader2 className="w-4 h-4 animate-spin text-slate-400 ml-1" />}
            </div>
          </div>
        </div>

        {/* Passenger Pickup Manifest */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <h2 className="text-base font-semibold text-slate-900">Passenger pickup manifest</h2>
            <span className="text-xs font-mono text-slate-600">{activeBooking.busNumber}</span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-semibold text-slate-900">{activeBooking.passengerName}</div>
                <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  Seats <span className="font-mono font-medium">{activeBooking.seatNumbers.join(', ')}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{activeBooking.passengerPhone}</span>
                </div>
              </div>
              <span
                className={`text-xs font-medium shrink-0 ${
                  activeBooking.pickupStatus === 'picked_up'
                    ? 'text-emerald-700'
                    : activeBooking.pickupStatus === 'shared'
                      ? 'text-blue-700'
                      : 'text-amber-700'
                }`}
              >
                {activeBooking.pickupStatus === 'picked_up'
                  ? 'Boarded'
                  : activeBooking.pickupStatus === 'shared'
                    ? 'Location shared'
                    : 'Awaiting pin'}
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="flex items-start gap-2 text-xs text-slate-700">
                <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">Starting point pickup location</div>
                  <div className="mt-0.5">{activeBooking.pickupLabel || activeBooking.boardingPoint}</div>
                  {activeBooking.pickupLandmark && (
                    <div className="mt-1 text-slate-600">
                      Landmark: <span className="font-medium text-slate-800">{activeBooking.pickupLandmark}</span>
                    </div>
                  )}
                  <div className="mt-1 font-mono text-[11px] text-slate-500">
                    {pickupCoords.lat.toFixed(5)}, {pickupCoords.lng.toFixed(5)}
                  </div>
                </div>
              </div>
            </div>

            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${pickupCoords.lat},${pickupCoords.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-10 px-4 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center justify-center gap-2"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Navigate to passenger pickup pin</span>
            </a>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                disabled={!isConfirmed || saving || activeBooking.pickupStatus === 'picked_up'}
                onClick={() => void handleConfirmPickup()}
                className="w-full h-10 px-4 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors disabled:opacity-50"
              >
                {activeBooking.pickupStatus === 'picked_up'
                  ? 'Passenger boarded'
                  : 'Confirm passenger picked up'}
              </button>

              <button
                type="button"
                disabled={!isConfirmed || saving}
                onClick={() => void handleCompleteTrip()}
                className="w-full h-10 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                Mark trip completed
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

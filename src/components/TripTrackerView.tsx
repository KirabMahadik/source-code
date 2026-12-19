import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bus,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
} from 'lucide-react';
import { BookingRecord, LatLng, TripNotificationRecord } from '../types/travel';
import {
  buildTrackingLink,
  sharePickupLocation,
  subscribeBookingNotifications,
  triggerReminderNotification,
} from '../lib/bookingService';
import { RouteMap, RouteMetrics } from './RouteMap';

interface TripTrackerViewProps {
  bookings: BookingRecord[];
  selectedBookingId: string | null;
  userUid: string | null;
  onSelectBooking: (bookingId: string) => void;
  onOpenDriverView: (bookingId: string) => void;
  onGoToSearch: () => void;
}

export const TripTrackerView: React.FC<TripTrackerViewProps> = ({
  bookings,
  selectedBookingId,
  userUid,
  onSelectBooking,
  onOpenDriverView,
  onGoToSearch,
}) => {
  const activeBooking =
    bookings.find((b) => b.bookingId === selectedBookingId) || bookings[0] || null;

  const [notifications, setNotifications] = useState<TripNotificationRecord[]>([]);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [pickupCoords, setPickupCoords] = useState<LatLng | null>(null);
  const [pickupLabel, setPickupLabel] = useState('');
  const [pickupLandmark, setPickupLandmark] = useState('');
  const [locating, setLocating] = useState(false);
  const [savingPickup, setSavingPickup] = useState(false);
  const [sendingStage, setSendingStage] = useState<'60m' | '30m' | '15m' | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const bookingId = activeBooking?.bookingId || '';

  // Sync pickup form fields when active booking changes
  useEffect(() => {
    if (!activeBooking) return;
    setPickupCoords({
      lat: activeBooking.pickupLat || activeBooking.startLat || activeBooking.originLat,
      lng: activeBooking.pickupLng || activeBooking.startLng || activeBooking.originLng,
    });
    setPickupLabel(activeBooking.pickupLabel || activeBooking.startAddress || activeBooking.boardingPoint);
    setPickupLandmark(activeBooking.pickupLandmark || '');
    setStatusMessage('');
    setErrorMessage('');
  }, [bookingId]);

  // Subscribe to real-time notification feed for active booking
  useEffect(() => {
    if (!userUid || !bookingId) {
      setNotifications([]);
      return;
    }
    const unsub = subscribeBookingNotifications(
      bookingId,
      (items) => setNotifications(items),
      (err) => setErrorMessage(err.message)
    );
    return unsub;
  }, [userUid, bookingId]);

  if (!userUid) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Navigation className="w-8 h-8 text-blue-700 mx-auto mb-3" />
          <h1 className="text-2xl font-semibold text-slate-900">Sign in to open live tracking</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your live bus tracking link, 60/30-minute departure reminders, and 15-minute pickup pin are
            tied securely to your booked account.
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
          <h1 className="text-2xl font-semibold text-slate-900">No active trip to track yet</h1>
          <p className="mt-2 text-sm text-slate-600">
            Book a seat on any route to generate a live bus tracking link, departure reminders, and
            driver pickup sharing.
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

  const trackingLink = buildTrackingLink(activeBooking.bookingId);
  const pct = Math.round((activeBooking.busProgress || 0) * 100);
  const canEditPickup = activeBooking.bookingStatus === 'confirmed';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(trackingLink);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleTriggerReminder = async (stage: '60m' | '30m' | '15m') => {
    setErrorMessage('');
    setStatusMessage('');
    setSendingStage(stage);
    try {
      await triggerReminderNotification(activeBooking, stage, userUid);
      if (stage === '15m') {
        setStatusMessage('15-minute pickup check sent. Please confirm and share your starting point below.');
      } else {
        setStatusMessage(`${stage === '60m' ? '60-minute' : '30-minute'} reminder sent with live tracking link.`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send reminder.');
    } finally {
      setSendingStage(null);
    }
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setErrorMessage('Geolocation is not supported in this browser. Tap the map to drop your pickup pin.');
      return;
    }
    setLocating(true);
    setErrorMessage('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setPickupCoords(coords);
        setPickupLabel(`Current GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setErrorMessage('Location permission denied. You can click directly on the map to set your pickup pin.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSharePickup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickupCoords) return;
    setErrorMessage('');
    setStatusMessage('');
    setSavingPickup(true);
    try {
      await sharePickupLocation(
        activeBooking,
        {
          pickupLabel: pickupLabel.trim() || activeBooking.boardingPoint,
          pickupLandmark: pickupLandmark.trim(),
          coords: pickupCoords,
        },
        userUid
      );
      setStatusMessage(
        'Starting point location shared with the driver. They can now see your pin in Driver View.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to share pickup location.');
    } finally {
      setSavingPickup(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Top Heading + Trip selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Live bus tracking & reminders
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            <span className="font-mono font-semibold text-slate-900">{activeBooking.busNumber}</span>
            <span aria-hidden="true"> · </span>
            <span>
              {activeBooking.originCity} to {activeBooking.destinationCity}
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              PNR <span className="font-mono">{activeBooking.pnr}</span>
            </span>
            <span aria-hidden="true"> · </span>
            <span>Seats {activeBooking.seatNumbers.join(', ')}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {bookings.length > 1 && (
            <select
              value={activeBooking.bookingId}
              onChange={(e) => onSelectBooking(e.target.value)}
              aria-label="Select booked trip"
              className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              {bookings.map((b) => (
                <option key={b.bookingId} value={b.bookingId}>
                  {b.busNumber} · {b.originCity} → {b.destinationCity} ({b.travelDate})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onOpenDriverView(activeBooking.bookingId)}
            className="h-10 px-4 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Open Driver View
          </button>
        </div>
      </div>

      {/* Live Tracking Link Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Shareable bus live tracking link</div>
          <div className="text-sm font-mono text-blue-700 truncate mt-0.5">{trackingLink}</div>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="h-9 px-3.5 text-xs font-semibold text-slate-900 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedLink ? 'Link copied' : 'Copy tracking link'}</span>
        </button>
      </div>

      {statusMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-lg px-4 py-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-900 text-sm rounded-lg px-4 py-3">
          {errorMessage}
        </div>
      )}

      {/* Main Split: Live Map + 15-min Pickup Prompt */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <RouteMap
            origin={{ lat: activeBooking.originLat, lng: activeBooking.originLng }}
            originLabel={activeBooking.originCity}
            destination={{ lat: activeBooking.destLat, lng: activeBooking.destLng }}
            destinationLabel={activeBooking.destinationCity}
            busPosition={{ lat: activeBooking.busLat, lng: activeBooking.busLng }}
            busNumber={activeBooking.busNumber}
            pickupPin={pickupCoords}
            pickupLabel={pickupLabel}
            interactivePickupSelect={canEditPickup}
            onPickupSelect={(coords) => {
              setPickupCoords(coords);
              setPickupLabel(`Pinned location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
            }}
            onRouteComputed={setRouteMetrics}
            heightClassName="h-[420px]"
          />

          {/* Compact telemetry readout */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-xl p-5">
            <div>
              <div className="text-xs text-slate-500">Bus number</div>
              <div className="text-sm font-mono font-semibold text-slate-900 mt-1">
                {activeBooking.busNumber}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Current speed</div>
              <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {Math.round(activeBooking.busSpeedKmh || 0)} km/h
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Route progress</div>
              <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {pct}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Route distance</div>
              <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {routeMetrics?.distanceText || activeBooking.durationLabel}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
              Latest status: <span className="font-medium text-slate-900">{activeBooking.busStatusNote}</span>
              <span className="text-slate-400"> · Click anywhere on the map to adjust your pickup pin.</span>
            </div>
          </div>
        </div>

        {/* Right column: 15-min Pickup Location Share + Reminder Controls */}
        <div className="lg:col-span-5 space-y-6">
          {/* 15-Minute Pickup Location Form */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  15-min pickup location for driver
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Share your exact starting point location so the driver of{' '}
                  <span className="font-mono font-medium text-slate-900">{activeBooking.busNumber}</span>{' '}
                  knows exactly where to pick you up.
                </p>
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
                  ? 'Picked up'
                  : activeBooking.pickupStatus === 'shared'
                    ? 'Shared'
                    : 'Action needed'}
              </span>
            </div>

            <form onSubmit={handleSharePickup} className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="pickup-label" className="text-xs font-medium text-slate-600">
                    Starting point address / stop
                  </label>
                  <button
                    type="button"
                    disabled={!canEditPickup || locating}
                    onClick={handleUseMyGps}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-50"
                  >
                    {locating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LocateFixed className="w-3.5 h-3.5" />
                    )}
                    <span>{locating ? 'Locating...' : 'Use GPS'}</span>
                  </button>
                </div>
                <input
                  id="pickup-label"
                  type="text"
                  required
                  disabled={!canEditPickup}
                  value={pickupLabel}
                  onChange={(e) => setPickupLabel(e.target.value)}
                  className="w-full h-10 px-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="pickup-landmark" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Landmark note for driver
                </label>
                <input
                  id="pickup-landmark"
                  type="text"
                  disabled={!canEditPickup}
                  placeholder="e.g. Opposite metro gate 2, blue jacket"
                  value={pickupLandmark}
                  onChange={(e) => setPickupLandmark(e.target.value)}
                  className="w-full h-10 px-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-50"
                />
              </div>

              {pickupCoords && (
                <div className="text-xs font-mono text-slate-600 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>
                    Pin: {pickupCoords.lat.toFixed(5)}, {pickupCoords.lng.toFixed(5)}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={!canEditPickup || savingPickup || !pickupCoords}
                className="w-full h-10 px-4 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {savingPickup && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {activeBooking.pickupStatus === 'shared'
                    ? 'Update shared pickup location'
                    : 'Share pickup location with driver'}
                </span>
              </button>
            </form>
          </div>

          {/* 60m / 30m / 15m Reminder Schedule & Test Controls */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-slate-900">Automated reminders</h2>
              <Bell className="w-4 h-4 text-slate-400" />
            </div>

            <div className="space-y-2.5">
              {(
                [
                  {
                    stage: '60m' as const,
                    label: '60 minutes before departure',
                    desc: 'Sends bus number & live tracking link.',
                    sent: activeBooking.reminder60Sent,
                  },
                  {
                    stage: '30m' as const,
                    label: '30 minutes before departure',
                    desc: 'Boarding alert & live tracking link.',
                    sent: activeBooking.reminder30Sent,
                  },
                  {
                    stage: '15m' as const,
                    label: '15 minutes before departure',
                    desc: 'Asks passenger for starting pickup location.',
                    sent: activeBooking.reminder15Sent,
                  },
                ] as const
              ).map((item) => (
                <div
                  key={item.stage}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={!canEditPickup || sendingStage !== null}
                    onClick={() => void handleTriggerReminder(item.stage)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                      item.sent
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-white border-slate-300 text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {sendingStage === item.stage ? 'Sending...' : item.sent ? 'Sent · Resend' : 'Preview alert'}
                  </button>
                </div>
              ))}
            </div>

            {/* Real-time notification log */}
            <div className="mt-6 pt-5 border-t border-slate-200">
              <h3 className="text-xs font-semibold text-slate-600 mb-3">Message timeline</h3>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500">No messages logged yet.</p>
              ) : (
                <ul className="space-y-3">
                  {notifications.map((n) => (
                    <li key={n.notifId} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed break-words">{n.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

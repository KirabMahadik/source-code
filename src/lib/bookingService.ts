import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BookingRecord,
  BusService,
  LatLng,
  NotificationKind,
  PaymentMethod,
  TripNotificationRecord,
  UserPrivateProfile,
} from '../types/travel';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  bearingDegrees,
  BOOKING_LIMITS,
  boundNumber,
  cleanDocId,
  normalizeLat,
  normalizeLng,
  trimToMax,
} from './validation';

export function buildTripDateKey(tripId: string, travelDate: string): string {
  return cleanDocId(`${tripId}_${travelDate}`, 96);
}

export function generateBookingId(): string {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 7);
  return cleanDocId(`bk_${stamp}_${rand}`, BOOKING_LIMITS.maxBookingId);
}

export function generatePnr(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `RL-${digits}`;
}

export function generatePaymentRef(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `PAY-${digits}`;
}

export function buildTrackingLink(bookingId: string): string {
  if (typeof window === 'undefined') return `#/track/${bookingId}`;
  return `${window.location.origin}${window.location.pathname}#/track/${bookingId}`;
}

export async function fetchUserPrivateProfile(uid: string): Promise<UserPrivateProfile | null> {
  const path = `users/${uid}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    return snap.exists() ? (snap.data() as UserPrivateProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPrivateProfile(
  uid: string,
  payload: { fullName: string; email: string; phone: string; defaultPickupLabel: string }
): Promise<void> {
  const path = `users/${uid}/private/info`;
  const ref = doc(db, 'users', uid, 'private', 'info');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        fullName: trimToMax(payload.fullName || 'Traveler', BOOKING_LIMITS.maxName),
        phone: trimToMax(payload.phone || '', BOOKING_LIMITS.maxPhone),
        defaultPickupLabel: trimToMax(payload.defaultPickupLabel || '', BOOKING_LIMITS.maxPickupLabel),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: cleanDocId(uid, BOOKING_LIMITS.maxId),
        fullName: trimToMax(payload.fullName || 'Traveler', BOOKING_LIMITS.maxName),
        email: trimToMax(payload.email || 'user@example.com', BOOKING_LIMITS.maxEmail),
        phone: trimToMax(payload.phone || '', BOOKING_LIMITS.maxPhone),
        defaultPickupLabel: trimToMax(payload.defaultPickupLabel || '', BOOKING_LIMITS.maxPickupLabel),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchBookedSeats(tripDateKey: string): Promise<string[]> {
  const safeKey = cleanDocId(tripDateKey, 96);
  const path = `tripAvailability/${safeKey}`;
  try {
    const snap = await getDoc(doc(db, 'tripAvailability', safeKey));
    if (!snap.exists()) return [];
    const data = snap.data();
    return Array.isArray(data.bookedSeats) ? data.bookedSeats.filter((s): s is string => typeof s === 'string') : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface CreateBookingInput {
  userUid: string;
  passengerName: string;
  passengerPhone: string;
  passengerEmail: string;
  originCity: string;
  destinationCity: string;
  originCoords: LatLng;
  destCoords: LatLng;
  startAddress: string;
  startCoords: LatLng;
  travelDate: string;
  service: BusService;
  boardingPoint: string;
  droppingPoint: string;
  seatNumbers: string[];
  paymentMethod: PaymentMethod;
  existingServerSeats: string[];
}

export async function createConfirmedBooking(input: CreateBookingInput): Promise<BookingRecord> {
  const bookingId = generateBookingId();
  const pnr = generatePnr();
  const paymentRef = generatePaymentRef();
  const tripDateKey = buildTripDateKey(input.service.tripId, input.travelDate);
  const totalAmount = boundNumber(input.service.farePerSeat * input.seatNumbers.length, 1, 300000);
  const heading = bearingDegrees(input.originCoords, input.destCoords);
  const departureIso = `${input.travelDate}T${input.service.departureTime}:00`;

  const cleanSeats = input.seatNumbers.slice(0, BOOKING_LIMITS.maxSeatsPerOrder);
  const mergedSeats = Array.from(new Set([...input.existingServerSeats, ...cleanSeats])).slice(
    0,
    BOOKING_LIMITS.maxSeatsPerCoach
  );

  const bookingPayload: BookingRecord = {
    bookingId,
    pnr,
    passengerUid: cleanDocId(input.userUid, BOOKING_LIMITS.maxId),
    // Assign caller as driverUid in demo mode so the owner can also test the in-app Driver Console immediately
    driverUid: cleanDocId(input.userUid, BOOKING_LIMITS.maxId),
    passengerName: trimToMax(input.passengerName, BOOKING_LIMITS.maxName),
    passengerPhone: trimToMax(input.passengerPhone, BOOKING_LIMITS.maxPhone),
    passengerEmail: trimToMax(input.passengerEmail, BOOKING_LIMITS.maxEmail),
    originCity: trimToMax(input.originCity, BOOKING_LIMITS.maxCity),
    destinationCity: trimToMax(input.destinationCity, BOOKING_LIMITS.maxCity),
    originLat: normalizeLat(input.originCoords.lat),
    originLng: normalizeLng(input.originCoords.lng),
    destLat: normalizeLat(input.destCoords.lat),
    destLng: normalizeLng(input.destCoords.lng),
    startAddress: trimToMax(input.startAddress || input.boardingPoint, BOOKING_LIMITS.maxAddress),
    startLat: normalizeLat(input.startCoords.lat),
    startLng: normalizeLng(input.startCoords.lng),
    travelDate: trimToMax(input.travelDate, 20),
    tripId: cleanDocId(input.service.tripId, BOOKING_LIMITS.maxBookingId),
    tripDateKey,
    operatorName: trimToMax(input.service.operatorName, BOOKING_LIMITS.maxName),
    busNumber: trimToMax(input.service.busNumber.toUpperCase(), BOOKING_LIMITS.maxBusNumber),
    busType: trimToMax(input.service.busType, BOOKING_LIMITS.maxBusType),
    departureTime: trimToMax(input.service.departureTime, 16),
    arrivalTime: trimToMax(input.service.arrivalTime, 16),
    departureIso: trimToMax(departureIso, 40),
    durationLabel: trimToMax(input.service.durationLabel, 24),
    boardingPoint: trimToMax(input.boardingPoint, 160),
    droppingPoint: trimToMax(input.droppingPoint, 160),
    seatNumbers: cleanSeats,
    farePerSeat: boundNumber(input.service.farePerSeat, 1, 50000),
    totalAmount,
    paymentMethod: input.paymentMethod,
    paymentStatus: 'paid',
    paymentRef,
    bookingStatus: 'confirmed',
    reminder60Sent: false,
    reminder30Sent: false,
    reminder15Sent: false,
    pickupStatus: 'pending',
    pickupLabel: trimToMax(input.startAddress || input.boardingPoint, BOOKING_LIMITS.maxPickupLabel),
    pickupLandmark: '',
    pickupLat: normalizeLat(input.startCoords.lat),
    pickupLng: normalizeLng(input.startCoords.lng),
    busLat: normalizeLat(input.originCoords.lat),
    busLng: normalizeLng(input.originCoords.lng),
    busSpeedKmh: 0,
    busProgress: 0,
    busHeading: heading,
    busStatusNote: `Parked at ${trimToMax(input.boardingPoint, 90)} bay`,
  };

  const trackingPath = `#/track/${bookingId}`;
  const notifId = cleanDocId(`ntf_confirm_${bookingId}`, BOOKING_LIMITS.maxBookingId);
  const confirmNotif: TripNotificationRecord = {
    notifId,
    kind: 'confirmation',
    title: `Booking confirmed · Bus ${bookingPayload.busNumber}`,
    body: trimToMax(
      `PNR ${pnr}: ${bookingPayload.originCity} to ${bookingPayload.destinationCity} on ${bookingPayload.travelDate} at ${bookingPayload.departureTime}. Bus No: ${bookingPayload.busNumber} (${bookingPayload.operatorName}). Seats: ${cleanSeats.join(', ')}. Boarding: ${bookingPayload.boardingPoint}.`,
      BOOKING_LIMITS.maxNotifBody
    ),
    trackingPath: trimToMax(trackingPath, BOOKING_LIMITS.maxTrackingPath),
    senderUid: bookingPayload.passengerUid,
  };

  const availabilityRef = doc(db, 'tripAvailability', tripDateKey);
  const bookingRef = doc(db, 'bookings', bookingId);
  const notifRef = doc(db, 'bookings', bookingId, 'notifications', notifId);

  try {
    const existingAvail = await getDoc(availabilityRef);
    const batch = writeBatch(db);

    batch.set(bookingRef, {
      ...bookingPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(notifRef, {
      ...confirmNotif,
      createdAt: serverTimestamp(),
    });

    if (existingAvail.exists()) {
      const serverList = Array.isArray(existingAvail.data().bookedSeats)
        ? existingAvail.data().bookedSeats.filter((s: unknown): s is string => typeof s === 'string')
        : [];
      const union = Array.from(new Set([...serverList, ...cleanSeats])).slice(0, BOOKING_LIMITS.maxSeatsPerCoach);
      batch.update(availabilityRef, {
        bookedSeats: union,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(availabilityRef, {
        tripDateKey,
        tripId: bookingPayload.tripId,
        travelDate: bookingPayload.travelDate,
        bookedSeats: mergedSeats,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return bookingPayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }
}

export function subscribeUserBookings(
  uid: string,
  onData: (bookings: BookingRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'bookings';
  const q = query(collection(db, path), where('passengerUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => d.data() as BookingRecord);
      rows.sort((a, b) => (b.departureIso || '').localeCompare(a.departureIso || ''));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeDriverBookings(
  uid: string,
  onData: (bookings: BookingRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'bookings';
  const q = query(collection(db, path), where('driverUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => d.data() as BookingRecord);
      rows.sort((a, b) => (b.departureIso || '').localeCompare(a.departureIso || ''));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeBookingById(
  bookingId: string,
  onData: (booking: BookingRecord | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const safeId = cleanDocId(bookingId, BOOKING_LIMITS.maxBookingId);
  const path = `bookings/${safeId}`;
  return onSnapshot(
    doc(db, 'bookings', safeId),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as BookingRecord) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeBookingNotifications(
  bookingId: string,
  onData: (items: TripNotificationRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const safeId = cleanDocId(bookingId, BOOKING_LIMITS.maxBookingId);
  const path = `bookings/${safeId}/notifications`;
  const q = query(collection(db, 'bookings', safeId, 'notifications'), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as TripNotificationRecord);
      const order: Record<NotificationKind, number> = {
        confirmation: 1,
        reminder_60: 2,
        reminder_30: 3,
        pickup_request_15: 4,
        pickup_shared: 5,
        driver_picked_up: 6,
      };
      items.sort((a, b) => (order[a.kind] || 99) - (order[b.kind] || 99));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function triggerReminderNotification(
  booking: BookingRecord,
  stage: '60m' | '30m' | '15m',
  senderUid: string
): Promise<void> {
  const bookingId = cleanDocId(booking.bookingId, BOOKING_LIMITS.maxBookingId);
  const trackingLink = buildTrackingLink(bookingId);
  const path = `bookings/${bookingId}`;

  let kind: NotificationKind;
  let title: string;
  let body: string;
  let notifSuffix: string;
  const flagPatch: Partial<BookingRecord> = {};

  if (stage === '60m') {
    kind = 'reminder_60';
    notifSuffix = 'rem60';
    title = `60-min reminder · Bus ${booking.busNumber} departs at ${booking.departureTime}`;
    body = `Your ${booking.originCity} to ${booking.destinationCity} trip departs in 60 minutes. Bus No: ${booking.busNumber}. Seats: ${booking.seatNumbers.join(', ')}. Live tracking link: ${trackingLink}`;
    flagPatch.reminder60Sent = true;
  } else if (stage === '30m') {
    kind = 'reminder_30';
    notifSuffix = 'rem30';
    title = `30-min reminder · Head to ${booking.boardingPoint}`;
    body = `Bus ${booking.busNumber} is approaching boarding in 30 minutes. Seats: ${booking.seatNumbers.join(', ')}. Open live tracking to follow the bus: ${trackingLink}`;
    flagPatch.reminder30Sent = true;
  } else {
    kind = 'pickup_request_15';
    notifSuffix = 'rem15';
    title = `15-min pickup check · Share your starting location`;
    body = `Your bus (${booking.busNumber}) arrives in 15 minutes. Please pin and share your exact starting point location in the app so the driver can locate you easily.`;
    flagPatch.reminder15Sent = true;
  }

  const notifId = cleanDocId(`ntf_${notifSuffix}_${bookingId}`, BOOKING_LIMITS.maxBookingId);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', bookingId), {
      ...flagPatch,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'bookings', bookingId, 'notifications', notifId), {
      notifId,
      kind,
      title: trimToMax(title, BOOKING_LIMITS.maxNotifTitle),
      body: trimToMax(body, BOOKING_LIMITS.maxNotifBody),
      trackingPath: trimToMax(`#/track/${bookingId}`, BOOKING_LIMITS.maxTrackingPath),
      senderUid: cleanDocId(senderUid, BOOKING_LIMITS.maxId),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sharePickupLocation(
  booking: BookingRecord,
  payload: { pickupLabel: string; pickupLandmark: string; coords: LatLng },
  senderUid: string
): Promise<void> {
  const bookingId = cleanDocId(booking.bookingId, BOOKING_LIMITS.maxBookingId);
  const path = `bookings/${bookingId}`;
  const notifId = cleanDocId(`ntf_pickup_${bookingId}`, BOOKING_LIMITS.maxBookingId);
  const cleanLabel = trimToMax(payload.pickupLabel, BOOKING_LIMITS.maxPickupLabel);
  const cleanLandmark = trimToMax(payload.pickupLandmark, BOOKING_LIMITS.maxPickupLandmark);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', bookingId), {
      pickupStatus: 'shared',
      pickupLabel: cleanLabel,
      pickupLandmark: cleanLandmark,
      pickupLat: normalizeLat(payload.coords.lat),
      pickupLng: normalizeLng(payload.coords.lng),
      reminder15Sent: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'bookings', bookingId, 'notifications', notifId), {
      notifId,
      kind: 'pickup_shared',
      title: `Pickup location shared with driver · Seats ${booking.seatNumbers.join(', ')}`,
      body: trimToMax(
        `${booking.passengerName} pinned starting location: ${cleanLabel}${cleanLandmark ? ` (${cleanLandmark})` : ''}. Coordinates: ${normalizeLat(payload.coords.lat)}, ${normalizeLng(payload.coords.lng)}.`,
        BOOKING_LIMITS.maxNotifBody
      ),
      trackingPath: trimToMax(`#/track/${bookingId}`, BOOKING_LIMITS.maxTrackingPath),
      senderUid: cleanDocId(senderUid, BOOKING_LIMITS.maxId),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDriverTelemetry(
  bookingId: string,
  telemetry: {
    lat: number;
    lng: number;
    speedKmh: number;
    progress: number;
    heading: number;
    statusNote: string;
  }
): Promise<void> {
  const safeId = cleanDocId(bookingId, BOOKING_LIMITS.maxBookingId);
  const path = `bookings/${safeId}`;
  try {
    await updateDoc(doc(db, 'bookings', safeId), {
      busLat: normalizeLat(telemetry.lat),
      busLng: normalizeLng(telemetry.lng),
      busSpeedKmh: boundNumber(telemetry.speedKmh, 0, 160),
      busProgress: boundNumber(telemetry.progress, 0, 1),
      busHeading: boundNumber(telemetry.heading, 0, 360),
      busStatusNote: trimToMax(telemetry.statusNote, BOOKING_LIMITS.maxStatusNote),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markPassengerPickedUp(booking: BookingRecord, senderUid: string): Promise<void> {
  const bookingId = cleanDocId(booking.bookingId, BOOKING_LIMITS.maxBookingId);
  const path = `bookings/${bookingId}`;
  const notifId = cleanDocId(`ntf_boarded_${bookingId}`, BOOKING_LIMITS.maxBookingId);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', bookingId), {
      pickupStatus: 'picked_up',
      busStatusNote: trimToMax(
        `Boarded ${booking.passengerName} (Seats ${booking.seatNumbers.join(', ')})`,
        BOOKING_LIMITS.maxStatusNote
      ),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'bookings', bookingId, 'notifications', notifId), {
      notifId,
      kind: 'driver_picked_up',
      title: `Passenger boarded · Bus ${booking.busNumber}`,
      body: trimToMax(
        `Driver confirmed pickup for ${booking.passengerName} (${booking.seatNumbers.join(', ')}). Have a safe trip to ${booking.destinationCity}.`,
        BOOKING_LIMITS.maxNotifBody
      ),
      trackingPath: trimToMax(`#/track/${bookingId}`, BOOKING_LIMITS.maxTrackingPath),
      senderUid: cleanDocId(senderUid, BOOKING_LIMITS.maxId),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function completeTrip(bookingId: string): Promise<void> {
  const safeId = cleanDocId(bookingId, BOOKING_LIMITS.maxBookingId);
  try {
    await updateDoc(doc(db, 'bookings', safeId), {
      bookingStatus: 'completed',
      pickupStatus: 'picked_up',
      busStatusNote: 'Arrived at destination terminal',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${safeId}`);
  }
}

export async function cancelBooking(bookingId: string): Promise<void> {
  const safeId = cleanDocId(bookingId, BOOKING_LIMITS.maxBookingId);
  try {
    await updateDoc(doc(db, 'bookings', safeId), {
      bookingStatus: 'cancelled',
      paymentStatus: 'refunded',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${safeId}`);
  }
}

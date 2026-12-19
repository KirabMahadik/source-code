export const BOOKING_LIMITS = {
  maxId: 128,
  maxBookingId: 64,
  maxPnr: 24,
  maxName: 100,
  maxEmail: 160,
  maxPhone: 24,
  maxCity: 100,
  maxAddress: 240,
  maxPickupLabel: 200,
  maxPickupLandmark: 200,
  maxBusNumber: 32,
  maxBusType: 64,
  maxStatusNote: 140,
  maxNotifTitle: 120,
  maxNotifBody: 500,
  maxTrackingPath: 160,
  maxSeatsPerOrder: 6,
  maxSeatsPerCoach: 48,
} as const;

export const BOOKING_PATTERNS = {
  docId: /^[a-zA-Z0-9_-]+$/,
  pnr: /^[A-Z0-9-]+$/,
  plate: /^[A-Z0-9\- ]+$/,
  isoDate: /^[0-9-]+$/,
  paymentCode: /^[A-Z0-9-]+$/,
} as const;

export function trimToMax(input: string, maxLen: number): string {
  return input.trim().slice(0, maxLen);
}

export function cleanDocId(raw: string, maxLen: number = BOOKING_LIMITS.maxBookingId): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : 'record';
}

export function normalizeLat(num: number): number {
  if (!Number.isFinite(num)) return 0;
  return Math.max(-90, Math.min(90, Number(num.toFixed(6))));
}

export function normalizeLng(num: number): number {
  if (!Number.isFinite(num)) return 0;
  return Math.max(-180, Math.min(180, Number(num.toFixed(6))));
}

export function boundNumber(num: number, low: number, high: number): number {
  if (!Number.isFinite(num)) return low;
  return Math.max(low, Math.min(high, Number(num.toFixed(4))));
}

export function isValidPhoneText(phone: string): boolean {
  const text = phone.trim();
  return text.length >= 6 && text.length <= BOOKING_LIMITS.maxPhone;
}

export function isValidEmailText(email: string): boolean {
  const text = email.trim();
  return text.length >= 3 && text.length <= BOOKING_LIMITS.maxEmail && text.includes('@');
}

export function bearingDegrees(
  start: { lat: number; lng: number },
  end: { lat: number; lng: number }
): number {
  const deltaLng = end.lng - start.lng;
  const deltaLat = end.lat - start.lat;
  if (Math.abs(deltaLng) < 1e-7 && Math.abs(deltaLat) < 1e-7) return 0;
  const angle = (Math.atan2(deltaLng, deltaLat) * 180) / Math.PI;
  return boundNumber((angle + 360) % 360, 0, 360);
}

export type AppView = 'search' | 'trips' | 'track' | 'driver';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface CityHub {
  id: string;
  name: string;
  state: string;
  lat: number;
  lng: number;
  boardingPoints: string[];
  droppingPoints: string[];
}

export type BusCategory = 'AC Sleeper' | 'Volvo Multi-Axle' | 'Executive Seater' | 'AC Semi-Sleeper';

export interface BusService {
  tripId: string;
  operatorName: string;
  busNumber: string;
  busType: BusCategory;
  layoutType: 'sleeper_double' | 'seater_2x2';
  originId: string;
  destinationId: string;
  departureTime: string;
  arrivalTime: string;
  durationLabel: string;
  durationMinutes: number;
  farePerSeat: number;
  rating: number;
  totalSeats: number;
  amenities: string[];
  imageUrl: string;
  defaultBookedSeats: string[];
  driverName: string;
  driverPhoneMask: string;
  highwayLabel: string;
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking';
export type PaymentStatus = 'paid' | 'refunded';
export type BookingStatus = 'confirmed' | 'cancelled' | 'completed';
export type PickupStatus = 'pending' | 'shared' | 'picked_up';
export type NotificationKind =
  | 'confirmation'
  | 'reminder_60'
  | 'reminder_30'
  | 'pickup_request_15'
  | 'pickup_shared'
  | 'driver_picked_up';

export interface BookingRecord {
  bookingId: string;
  pnr: string;
  passengerUid: string;
  driverUid: string;
  passengerName: string;
  passengerPhone: string;
  passengerEmail: string;
  originCity: string;
  destinationCity: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  startAddress: string;
  startLat: number;
  startLng: number;
  travelDate: string;
  tripId: string;
  tripDateKey: string;
  operatorName: string;
  busNumber: string;
  busType: string;
  departureTime: string;
  arrivalTime: string;
  departureIso: string;
  durationLabel: string;
  boardingPoint: string;
  droppingPoint: string;
  seatNumbers: string[];
  farePerSeat: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string;
  bookingStatus: BookingStatus;
  reminder60Sent: boolean;
  reminder30Sent: boolean;
  reminder15Sent: boolean;
  pickupStatus: PickupStatus;
  pickupLabel: string;
  pickupLandmark: string;
  pickupLat: number;
  pickupLng: number;
  busLat: number;
  busLng: number;
  busSpeedKmh: number;
  busProgress: number;
  busHeading: number;
  busStatusNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TripNotificationRecord {
  notifId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  trackingPath: string;
  senderUid: string;
  createdAt?: unknown;
}

export interface UserPrivateProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  defaultPickupLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

import { BusService, CityHub, LatLng } from '../types/travel';

export const COACH_IMAGES = {
  hero: '/src/assets/images/hero_luxury_coach_1797655795268.jpg',
  sleeper: '/src/assets/images/coach_sleeper_interior_1797655795285.jpg',
  volvo: '/src/assets/images/coach_volvo_exterior_1797655796443.jpg',
  seater: '/src/assets/images/coach_executive_seater_1797655795880.jpg',
} as const;

export const CITY_HUBS: CityHub[] = [
  {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.076,
    lng: 72.8777,
    boardingPoints: [
      'Dadar East TT Circle',
      'Vashi Plaza Highway Stop',
      'Borivali National Park Gate',
      'Bandra Kalanagar Bus Bay',
    ],
    droppingPoints: ['Dadar East TT Circle', 'Sion Circle', 'Panvel Expressway Toll'],
  },
  {
    id: 'pune',
    name: 'Pune',
    state: 'Maharashtra',
    lat: 18.5204,
    lng: 73.8567,
    boardingPoints: [
      'Swargate Bus Stand Gate 2',
      'Wakad Bridge Pickup Bay',
      'Shivajinagar Express Terminal',
      'Hinjewadi Phase 1 Circle',
    ],
    droppingPoints: ['Wakad Bridge', 'Shivajinagar Terminal', 'Swargate Bus Stand'],
  },
  {
    id: 'goa',
    name: 'Goa (Panaji)',
    state: 'Goa',
    lat: 15.4909,
    lng: 73.8278,
    boardingPoints: ['Panaji KTC Interstate Terminal', 'Mapusa Gandhi Circle', 'Madgaon Railway Bay'],
    droppingPoints: ['Mapusa Circle', 'Porvorim Highway Bay', 'Panaji KTC Terminal'],
  },
  {
    id: 'nashik',
    name: 'Nashik',
    state: 'Maharashtra',
    lat: 19.9975,
    lng: 73.7898,
    boardingPoints: ['Dwarka Circle Express Bay', 'CBS Bus Stand', 'Mumbai Naka Stop'],
    droppingPoints: ['Mumbai Naka', 'Dwarka Circle', 'Nashik Road Bay'],
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9716,
    lng: 77.5946,
    boardingPoints: [
      'Majestic Kempegowda Bay 6',
      'Silk Board Junction Stop',
      'Madiwala Express Counter',
      'Yeshwanthpur Metro Bay',
    ],
    droppingPoints: ['Kengeri Satellite Town', 'Majestic Bay 6', 'Silk Board Junction'],
  },
  {
    id: 'mysuru',
    name: 'Mysuru',
    state: 'Karnataka',
    lat: 12.2958,
    lng: 76.6394,
    boardingPoints: ['Suburban Bus Stand Platform 4', 'Columbia Asia Circle', 'Kuvempunagar Depot'],
    droppingPoints: ['Columbia Asia Circle', 'Suburban Bus Stand', 'Infosys Gate 2'],
  },
  {
    id: 'delhi',
    name: 'New Delhi',
    state: 'Delhi NCR',
    lat: 28.6139,
    lng: 77.209,
    boardingPoints: ['ISBT Kashmere Gate Bay 9', 'Dhaula Kuan Flyover Stop', 'Gurugram IFFCO Chowk'],
    droppingPoints: ['IFFCO Chowk', 'Dhaula Kuan', 'ISBT Kashmere Gate'],
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    state: 'Rajasthan',
    lat: 26.9124,
    lng: 75.7873,
    boardingPoints: ['Sindhi Camp Central Bay', 'Narayan Singh Circle', '200 Feet Bypass'],
    droppingPoints: ['200 Feet Bypass', 'Sindhi Camp Terminal', 'Narayan Singh Circle'],
  },
];

export const POPULAR_CORRIDORS = [
  { fromId: 'mumbai', toId: 'pune', label: 'Mumbai to Pune', avgTime: '3h 30m', fromFare: 480 },
  { fromId: 'pune', toId: 'goa', label: 'Pune to Goa', avgTime: '10h 15m', fromFare: 1290 },
  { fromId: 'bengaluru', toId: 'mysuru', label: 'Bengaluru to Mysuru', avgTime: '2h 45m', fromFare: 420 },
  { fromId: 'delhi', toId: 'jaipur', label: 'New Delhi to Jaipur', avgTime: '5h 20m', fromFare: 690 },
];

export function findCityById(id: string): CityHub | undefined {
  return CITY_HUBS.find((c) => c.id === id);
}

export function findCityByName(name: string): CityHub | undefined {
  const lower = name.trim().toLowerCase();
  if (!lower) return undefined;
  return CITY_HUBS.find(
    (c) => c.name.toLowerCase() === lower || lower.includes(c.name.toLowerCase()) || c.id === lower
  );
}

// Curated fleet catalog — reused across corridors with realistic schedule offsets
const BASE_OPERATORS: Array<{
  suffix: string;
  operatorName: string;
  busNumber: string;
  busType: BusService['busType'];
  layoutType: BusService['layoutType'];
  departureTime: string;
  fareMultiplier: number;
  rating: number;
  amenities: string[];
  imageUrl: string;
  driverName: string;
  driverPhoneMask: string;
  defaultBookedSeats: string[];
}> = [
  {
    suffix: 'rl-exp',
    operatorName: 'PK Travels Royal Multi-Axle',
    busNumber: 'MH-12-TR-4821',
    busType: 'Volvo Multi-Axle',
    layoutType: 'seater_2x2',
    departureTime: '06:30',
    fareMultiplier: 1.0,
    rating: 4.8,
    amenities: ['Live GPS', 'Wi-Fi', 'USB-C Power', 'Water Bottle'],
    imageUrl: COACH_IMAGES.volvo,
    driverName: 'Sandeep Kulkarni',
    driverPhoneMask: '+91 ••••• 4821',
    defaultBookedSeats: ['1A', '1B', '3C', '4D', '6A'],
  },
  {
    suffix: 'rl-slp',
    operatorName: 'PK Travels Cloud AC Sleeper',
    busNumber: 'MH-14-RL-9042',
    busType: 'AC Sleeper',
    layoutType: 'sleeper_double',
    departureTime: '22:15',
    fareMultiplier: 1.45,
    rating: 4.9,
    amenities: ['Private Berth', 'Live GPS', 'Blanket & Pillow', 'Reading Light'],
    imageUrl: COACH_IMAGES.sleeper,
    driverName: 'Mahesh Pawar',
    driverPhoneMask: '+91 ••••• 9042',
    defaultBookedSeats: ['L1', 'L4', 'U2', 'U5', 'L8'],
  },
  {
    suffix: 'rl-exc',
    operatorName: 'Horizon Executive Coach',
    busNumber: 'KA-01-HZ-2319',
    busType: 'Executive Seater',
    layoutType: 'seater_2x2',
    departureTime: '09:45',
    fareMultiplier: 0.92,
    rating: 4.6,
    amenities: ['Reclining Seats', 'Live GPS', 'AC Climate', 'Overhead Bin'],
    imageUrl: COACH_IMAGES.seater,
    driverName: 'Rajesh Nair',
    driverPhoneMask: '+91 ••••• 2319',
    defaultBookedSeats: ['2A', '2B', '5C', '5D'],
  },
  {
    suffix: 'rl-smt',
    operatorName: 'Deccan Express Line',
    busNumber: 'MH-04-DX-7715',
    busType: 'AC Semi-Sleeper',
    layoutType: 'seater_2x2',
    departureTime: '14:20',
    fareMultiplier: 0.85,
    rating: 4.5,
    amenities: ['Calf Support', 'Live GPS', 'Charging Port', 'Snacks'],
    imageUrl: COACH_IMAGES.volvo,
    driverName: 'Vikram Joshi',
    driverPhoneMask: '+91 ••••• 7715',
    defaultBookedSeats: ['1C', '3A', '3B', '7D'],
  },
  {
    suffix: 'rl-ngt',
    operatorName: 'Skyline Overnight Sleeper',
    busNumber: 'GA-03-SK-6108',
    busType: 'AC Sleeper',
    layoutType: 'sleeper_double',
    departureTime: '23:30',
    fareMultiplier: 1.32,
    rating: 4.7,
    amenities: ['Live GPS', 'Fresh Linen', 'Charging Port', 'CCTV'],
    imageUrl: COACH_IMAGES.sleeper,
    driverName: 'Arjun Desai',
    driverPhoneMask: '+91 ••••• 6108',
    defaultBookedSeats: ['L2', 'L3', 'U1', 'U6'],
  },
];

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function addMinutesToClock(clock: string, minutesToAdd: number): string {
  const [hStr, mStr] = clock.split(':');
  const total = Number(hStr) * 60 + Number(mStr) + minutesToAdd;
  const wrapped = ((total % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function buildServicesForRoute(
  origin: LatLng & { id: string; name: string },
  destination: LatLng & { id: string; name: string }
): BusService[] {
  const straightKm = Math.max(45, haversineKm(origin, destination));
  const roadKm = Math.round(straightKm * 1.24);
  const baseDurationMinutes = Math.max(95, Math.round((roadKm / 56) * 60));
  const baseFare = Math.max(380, Math.round((roadKm * 2.95) / 10) * 10);

  return BASE_OPERATORS.map((op, idx) => {
    const durationMinutes = Math.max(85, baseDurationMinutes + (idx % 2 === 0 ? -15 : 20));
    const farePerSeat = Math.max(320, Math.round((baseFare * op.fareMultiplier) / 10) * 10);
    const originSlug = origin.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'org';
    const destSlug = destination.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'dst';

    return {
      tripId: `${originSlug}-${destSlug}-${op.suffix}`,
      operatorName: op.operatorName,
      busNumber: op.busNumber,
      busType: op.busType,
      layoutType: op.layoutType,
      originId: origin.id,
      destinationId: destination.id,
      departureTime: op.departureTime,
      arrivalTime: addMinutesToClock(op.departureTime, durationMinutes),
      durationLabel: formatDuration(durationMinutes),
      durationMinutes,
      farePerSeat,
      rating: op.rating,
      totalSeats: op.layoutType === 'sleeper_double' ? 24 : 28,
      amenities: op.amenities,
      imageUrl: op.imageUrl,
      defaultBookedSeats: op.defaultBookedSeats,
      driverName: op.driverName,
      driverPhoneMask: op.driverPhoneMask,
      highwayLabel: `NH Corridor · ${roadKm} km est.`,
    };
  });
}

export function interpolateLatLng(start: LatLng, end: LatLng, progress: number): LatLng {
  const t = Math.max(0, Math.min(1, progress));
  // Subtle curve offset to mimic realistic highway bend when route polyline is unavailable
  const arc = Math.sin(t * Math.PI) * 0.04;
  return {
    lat: start.lat + (end.lat - start.lat) * t + arc * (end.lng - start.lng >= 0 ? 0.25 : -0.25),
    lng: start.lng + (end.lng - start.lng) * t - arc * (end.lat - start.lat >= 0 ? 0.2 : -0.2),
  };
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSeatCodes(layoutType: BusService['layoutType']): {
  lower: string[];
  upper: string[];
} {
  if (layoutType === 'sleeper_double') {
    const lower: string[] = [];
    const upper: string[] = [];
    for (let i = 1; i <= 12; i += 1) {
      lower.push(`L${i}`);
      upper.push(`U${i}`);
    }
    return { lower, upper };
  }
  const rows = [1, 2, 3, 4, 5, 6, 7];
  const seats: string[] = [];
  rows.forEach((r) => {
    seats.push(`${r}A`, `${r}B`, `${r}C`, `${r}D`);
  });
  return { lower: seats, upper: [] };
}

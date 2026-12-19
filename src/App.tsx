import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  buildServicesForRoute,
  CITY_HUBS,
  findCityById,
  findCityByName,
  getTodayIsoDate,
  haversineKm,
} from './data/fleet';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  buildTripDateKey,
  createConfirmedBooking,
  fetchBookedSeats,
  fetchUserPrivateProfile,
  saveUserPrivateProfile,
  subscribeDriverBookings,
  subscribeUserBookings,
} from './lib/bookingService';
import { AppView, BookingRecord, BusService, LatLng, PaymentMethod } from './types/travel';
import { GoogleMapsWrapper } from './components/GoogleMapsWrapper';
import { Header } from './components/Header';
import { HomeSearchView } from './components/HomeSearchView';
import { SeatMap } from './components/SeatMap';
import { PaymentModal } from './components/PaymentModal';
import { TicketConfirmation } from './components/TicketConfirmation';
import { TripTrackerView } from './components/TripTrackerView';
import { DriverConsoleView } from './components/DriverConsoleView';
import { MyTripsView } from './components/MyTripsView';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BOOKING_LIMITS } from './lib/validation';

function parseHashRoute(): { view: AppView; bookingId: string | null } {
  if (typeof window === 'undefined') return { view: 'search', bookingId: null };
  const hash = window.location.hash || '';
  const trackMatch = hash.match(/^#\/track\/([a-zA-Z0-9_-]+)/);
  if (trackMatch) {
    return { view: 'track', bookingId: trackMatch[1] };
  }
  if (hash === '#/trips') return { view: 'trips', bookingId: null };
  if (hash === '#/driver') return { view: 'driver', bookingId: null };
  return { view: 'search', bookingId: null };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [quotaBannerVisible, setQuotaBannerVisible] = useState(false);
  const [toastError, setToastError] = useState('');

  const [activeView, setActiveView] = useState<AppView>(() => parseHashRoute().view);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    () => parseHashRoute().bookingId
  );

  // Saved user private contact info
  const [savedPhone, setSavedPhone] = useState('');

  // Search state
  const defaultOrigin = CITY_HUBS[0];
  const defaultDest = CITY_HUBS[1];
  const [originId, setOriginId] = useState(defaultOrigin.id);
  const [destId, setDestId] = useState(defaultDest.id);
  const [originText, setOriginText] = useState(defaultOrigin.name);
  const [destText, setDestText] = useState(defaultDest.name);
  const [originCoords, setOriginCoords] = useState<LatLng>({
    lat: defaultOrigin.lat,
    lng: defaultOrigin.lng,
  });
  const [destCoords, setDestCoords] = useState<LatLng>({
    lat: defaultDest.lat,
    lng: defaultDest.lng,
  });
  const [travelDate, setTravelDate] = useState(getTodayIsoDate());
  const [startLocationLabel, setStartLocationLabel] = useState('');
  const [startCoords, setStartCoords] = useState<LatLng | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');
  const resultsRef = useRef<HTMLElement | null>(null);

  // Booking modal workflow state
  const [activeService, setActiveService] = useState<BusService | null>(null);
  const [serverBookedSeats, setServerBookedSeats] = useState<string[]>([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [showPayment, setShowPayment] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  // Live Firestore bookings
  const [passengerBookings, setPassengerBookings] = useState<BookingRecord[]>([]);
  const [driverBookings, setDriverBookings] = useState<BookingRecord[]>([]);

  // Startup Firestore connection check & Google Maps quota banner listener
  useEffect(() => {
    void testConnection();
    const onQuota = () => setQuotaBannerVisible(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Sync URL hash navigation (supports direct #/track/{bookingId} live tracking links)
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setActiveView(parsed.view);
      if (parsed.bookingId) {
        setSelectedBookingId(parsed.bookingId);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Load private contact profile when signed in
  const uid = user?.uid || null;
  useEffect(() => {
    if (!authReady || !uid) {
      setSavedPhone('');
      setPassengerBookings([]);
      setDriverBookings([]);
      return;
    }

    fetchUserPrivateProfile(uid)
      .then((profile) => {
        if (profile?.phone) setSavedPhone(profile.phone);
        if (profile?.defaultPickupLabel && !startLocationLabel) {
          setStartLocationLabel(profile.defaultPickupLabel);
        }
      })
      .catch(() => {
        // ignore missing profile read failure gracefully
      });

    const unsubPassenger = subscribeUserBookings(
      uid,
      (rows) => setPassengerBookings(rows),
      (err) => setToastError(err.message)
    );
    const unsubDriver = subscribeDriverBookings(
      uid,
      (rows) => setDriverBookings(rows),
      (err) => setToastError(err.message)
    );

    return () => {
      unsubPassenger();
      unsubDriver();
    };
  }, [authReady, uid]);

  const services = useMemo(() => {
    return buildServicesForRoute(
      { id: originId, name: originText || 'Start', lat: originCoords.lat, lng: originCoords.lng },
      { id: destId, name: destText || 'Destination', lat: destCoords.lat, lng: destCoords.lng }
    );
  }, [originId, destId, originText, destText, originCoords.lat, originCoords.lng, destCoords.lat, destCoords.lng]);

  const originHub = findCityById(originId) || findCityByName(originText);
  const destHub = findCityById(destId) || findCityByName(destText);

  const boardingOptions = useMemo(() => {
    const base = originHub?.boardingPoints || [`${originText || 'Start'} Central Bus Stand`];
    if (startLocationLabel) {
      return [`Pickup near ${startLocationLabel}`, ...base];
    }
    return base;
  }, [originHub, originText, startLocationLabel]);

  const droppingOptions = useMemo(() => {
    return destHub?.droppingPoints || [`${destText || 'Destination'} Main Terminal`];
  }, [destHub, destText]);

  const navigate = (view: AppView, bookingId?: string | null) => {
    setActiveView(view);
    if (bookingId !== undefined) {
      setSelectedBookingId(bookingId);
    }
    if (view === 'track' && (bookingId || selectedBookingId)) {
      window.location.hash = `#/track/${bookingId || selectedBookingId}`;
    } else if (view === 'trips') {
      window.location.hash = '#/trips';
    } else if (view === 'driver') {
      window.location.hash = '#/driver';
    } else {
      window.location.hash = '#/';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignIn = async (): Promise<User | null> => {
    setToastError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setToastError(msg);
      }
      return null;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveService(null);
    setShowPayment(false);
    setConfirmedBooking(null);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationNotice('Geolocation is unavailable in this browser. Pick your starting city from the list.');
      return;
    }
    setLocatingUser(true);
    setLocationNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: LatLng = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setStartCoords(coords);
        // Match nearest supported city hub so realistic intercity coaches populate immediately
        let nearest = CITY_HUBS[0];
        let bestDist = Infinity;
        CITY_HUBS.forEach((hub) => {
          const d = haversineKm(coords, hub);
          if (d < bestDist) {
            bestDist = d;
            nearest = hub;
          }
        });
        setOriginCoords(coords);
        setOriginId(nearest.id);
        setOriginText(nearest.name);
        setStartLocationLabel(`Current GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
        setLocationNotice(
          `Starting location captured (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}). Showing departures near ${nearest.name}.`
        );
        setLocatingUser(false);
      },
      () => {
        setLocatingUser(false);
        setLocationNotice('Location access denied. Select your starting city from the dropdown.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSelectService = async (service: BusService) => {
    setToastError('');
    setSelectedSeats([]);
    setActiveService(service);
    setServerBookedSeats([]);

    // If user is signed in, load live reserved seats from Firestore
    if (auth.currentUser) {
      setLoadingSeats(true);
      try {
        const key = buildTripDateKey(service.tripId, travelDate);
        const remote = await fetchBookedSeats(key);
        setServerBookedSeats(remote);
      } catch {
        setServerBookedSeats([]);
      } finally {
        setLoadingSeats(false);
      }
    }
  };

  const handleToggleSeat = (seatCode: string) => {
    setSelectedSeats((prev) => {
      if (prev.includes(seatCode)) {
        return prev.filter((s) => s !== seatCode);
      }
      if (prev.length >= BOOKING_LIMITS.maxSeatsPerOrder) {
        return prev;
      }
      return [...prev, seatCode];
    });
  };

  const handleProceedToPayment = async () => {
    if (!user) {
      const signedIn = await handleSignIn();
      if (!signedIn) return;
      if (activeService) {
        try {
          const key = buildTripDateKey(activeService.tripId, travelDate);
          const remote = await fetchBookedSeats(key);
          setServerBookedSeats(remote);
        } catch {
          // ignore
        }
      }
    }
    setShowPayment(true);
  };

  const handleConfirmPayment = async (details: {
    passengerName: string;
    passengerPhone: string;
    passengerEmail: string;
    boardingPoint: string;
    droppingPoint: string;
    paymentMethod: PaymentMethod;
  }) => {
    if (!user || !activeService) {
      throw new Error('Please sign in to complete your booking.');
    }

    const created = await createConfirmedBooking({
      userUid: user.uid,
      passengerName: details.passengerName,
      passengerPhone: details.passengerPhone,
      passengerEmail: details.passengerEmail,
      originCity: originText || defaultOrigin.name,
      destinationCity: destText || defaultDest.name,
      originCoords,
      destCoords,
      startAddress: startLocationLabel || details.boardingPoint,
      startCoords: startCoords || originCoords,
      travelDate,
      service: activeService,
      boardingPoint: details.boardingPoint,
      droppingPoint: details.droppingPoint,
      seatNumbers: selectedSeats,
      paymentMethod: details.paymentMethod,
      existingServerSeats: serverBookedSeats,
    });

    await saveUserPrivateProfile(user.uid, {
      fullName: details.passengerName,
      email: details.passengerEmail,
      phone: details.passengerPhone,
      defaultPickupLabel: startLocationLabel || details.boardingPoint,
    });
    setSavedPhone(details.passengerPhone);

    setShowPayment(false);
    setActiveService(null);
    setSelectedSeats([]);
    setConfirmedBooking(created);
    setSelectedBookingId(created.bookingId);
  };

  const combinedBookedSeats = useMemo(() => {
    if (!activeService) return [];
    return Array.from(new Set([...activeService.defaultBookedSeats, ...serverBookedSeats]));
  }, [activeService, serverBookedSeats]);

  return (
    <GoogleMapsWrapper>
      <div className="min-h-screen flex flex-col bg-[#FF7722] text-slate-900">
        {quotaBannerVisible && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <Header
          activeView={activeView}
          onNavigate={(view) => navigate(view)}
          user={user}
          authLoading={authLoading}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
        />

        {toastError && (
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
            <div className="bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm rounded-lg px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="break-words">{toastError}</span>
              <button
                type="button"
                onClick={() => setToastError('')}
                className="text-xs font-semibold text-red-800 hover:underline whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="flex-1">
          {activeView === 'search' && (
            <HomeSearchView
              originText={originText}
              destText={destText}
              travelDate={travelDate}
              originCoords={originCoords}
              destCoords={destCoords}
              startLocationLabel={startLocationLabel}
              startCoords={startCoords}
              locatingUser={locatingUser}
              locationNotice={locationNotice}
              services={services}
              onOriginTextChange={setOriginText}
              onDestTextChange={setDestText}
              onTravelDateChange={setTravelDate}
              onSelectOrigin={(loc) => {
                setOriginId(loc.cityId);
                setOriginText(loc.label);
                setOriginCoords(loc.coords);
                setStartLocationLabel(loc.label);
                setStartCoords(loc.coords);
              }}
              onSelectDest={(loc) => {
                setDestId(loc.cityId);
                setDestText(loc.label);
                setDestCoords(loc.coords);
              }}
              onSwapLocations={() => {
                setOriginId(destId);
                setDestId(originId);
                setOriginText(destText);
                setDestText(originText);
                setOriginCoords(destCoords);
                setDestCoords(originCoords);
              }}
              onUseCurrentLocation={handleUseCurrentLocation}
              onSelectCorridor={(fromId, toId) => {
                const from = findCityById(fromId);
                const to = findCityById(toId);
                if (!from || !to) return;
                setOriginId(from.id);
                setOriginText(from.name);
                setOriginCoords({ lat: from.lat, lng: from.lng });
                setDestId(to.id);
                setDestText(to.name);
                setDestCoords({ lat: to.lat, lng: to.lng });
                setLocationNotice('');
                resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onSearchSubmit={() => {
                const matchedFrom = findCityByName(originText);
                const matchedTo = findCityByName(destText);
                if (matchedFrom) {
                  setOriginId(matchedFrom.id);
                  setOriginCoords({ lat: matchedFrom.lat, lng: matchedFrom.lng });
                }
                if (matchedTo) {
                  setDestId(matchedTo.id);
                  setDestCoords({ lat: matchedTo.lat, lng: matchedTo.lng });
                }
                resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onSelectService={(service) => void handleSelectService(service)}
              resultsRef={resultsRef}
            />
          )}

          {activeView === 'trips' && (
            <MyTripsView
              bookings={passengerBookings}
              userUid={uid}
              onViewTicket={(b) => setConfirmedBooking(b)}
              onTrackTrip={(id) => navigate('track', id)}
              onOpenDriver={(id) => navigate('driver', id)}
              onGoToSearch={() => navigate('search')}
            />
          )}

          {activeView === 'track' && (
            <TripTrackerView
              bookings={passengerBookings}
              selectedBookingId={selectedBookingId}
              userUid={uid}
              onSelectBooking={(id) => {
                setSelectedBookingId(id);
                window.location.hash = `#/track/${id}`;
              }}
              onOpenDriverView={(id) => navigate('driver', id)}
              onGoToSearch={() => navigate('search')}
            />
          )}

          {activeView === 'driver' && (
            <DriverConsoleView
              bookings={driverBookings}
              selectedBookingId={selectedBookingId}
              userUid={uid}
              onSelectBooking={(id) => setSelectedBookingId(id)}
              onOpenPassengerView={(id) => navigate('track', id)}
              onGoToSearch={() => navigate('search')}
            />
          )}
        </main>

        <PWAInstallBanner />

        {/* Quiet footer */}
        <footer className="bg-white border-t border-slate-200 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} PK Travels. All rights reserved.</span>
            <div className="flex items-center gap-6">
              <button type="button" onClick={() => navigate('search')} className="hover:text-slate-900">
                Search Routes
              </button>
              <button type="button" onClick={() => navigate('trips')} className="hover:text-slate-900">
                My Trips
              </button>
              <button type="button" onClick={() => navigate('track')} className="hover:text-slate-900">
                Live Track
              </button>
              <button type="button" onClick={() => navigate('driver')} className="hover:text-slate-900">
                Driver View
              </button>
            </div>
          </div>
        </footer>

        {/* Seat Selection Modal */}
        {activeService && !showPayment && (
          <SeatMap
            service={activeService}
            bookedSeats={combinedBookedSeats}
            selectedSeats={selectedSeats}
            onToggleSeat={handleToggleSeat}
            loadingSeats={loadingSeats}
            onClose={() => {
              setActiveService(null);
              setSelectedSeats([]);
            }}
            onProceed={() => void handleProceedToPayment()}
          />
        )}

        {/* Payment Checkout Modal */}
        {activeService && showPayment && (
          <PaymentModal
            service={activeService}
            originCity={originText || defaultOrigin.name}
            destinationCity={destText || defaultDest.name}
            travelDate={travelDate}
            selectedSeats={selectedSeats}
            boardingOptions={boardingOptions}
            droppingOptions={droppingOptions}
            defaultName={user?.displayName || ''}
            defaultEmail={user?.email || ''}
            defaultPhone={savedPhone}
            startAddress={startLocationLabel}
            onClose={() => setShowPayment(false)}
            onConfirmPayment={handleConfirmPayment}
          />
        )}

        {/* Ticket Confirmation Modal with Bus Number & Shareable Message */}
        {confirmedBooking && (
          <TicketConfirmation
            booking={confirmedBooking}
            onClose={() => setConfirmedBooking(null)}
            onOpenTracker={(bookingId) => {
              setConfirmedBooking(null);
              navigate('track', bookingId);
            }}
          />
        )}

        <OfflineIndicator />
      </div>
    </GoogleMapsWrapper>
  );
}

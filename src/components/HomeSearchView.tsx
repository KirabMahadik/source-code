import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Calendar, MapPin, Search, Star } from 'lucide-react';
import {
  COACH_IMAGES,
  CITY_HUBS,
  POPULAR_CORRIDORS,
  findCityById,
} from '../data/fleet';
import { BusCategory, BusService, LatLng } from '../types/travel';
import { LocationAutocomplete } from './LocationAutocomplete';
import { RouteMap } from './RouteMap';

interface HomeSearchViewProps {
  originText: string;
  destText: string;
  travelDate: string;
  originCoords: LatLng;
  destCoords: LatLng;
  startLocationLabel: string;
  startCoords: LatLng | null;
  locatingUser: boolean;
  locationNotice: string;
  services: BusService[];
  onOriginTextChange: (val: string) => void;
  onDestTextChange: (val: string) => void;
  onTravelDateChange: (val: string) => void;
  onSelectOrigin: (loc: { label: string; cityId: string; coords: LatLng }) => void;
  onSelectDest: (loc: { label: string; cityId: string; coords: LatLng }) => void;
  onSwapLocations: () => void;
  onUseCurrentLocation: () => void;
  onSelectCorridor: (fromId: string, toId: string) => void;
  onSearchSubmit: () => void;
  onSelectService: (service: BusService) => void;
  resultsRef: React.RefObject<HTMLElement | null>;
}

const FILTER_OPTIONS: Array<'All' | BusCategory> = [
  'All',
  'Volvo Multi-Axle',
  'AC Sleeper',
  'Executive Seater',
  'AC Semi-Sleeper',
];

export const HomeSearchView: React.FC<HomeSearchViewProps> = ({
  originText,
  destText,
  travelDate,
  originCoords,
  destCoords,
  startLocationLabel,
  startCoords,
  locatingUser,
  locationNotice,
  services,
  onOriginTextChange,
  onDestTextChange,
  onTravelDateChange,
  onSelectOrigin,
  onSelectDest,
  onSwapLocations,
  onUseCurrentLocation,
  onSelectCorridor,
  onSearchSubmit,
  onSelectService,
  resultsRef,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | BusCategory>('All');
  const [sortBy, setSortBy] = useState<'departure' | 'price' | 'rating'>('departure');
  const [showMapPreview, setShowMapPreview] = useState(true);
  const [heroImgError, setHeroImgError] = useState(false);

  const filteredServices = useMemo(() => {
    const list =
      categoryFilter === 'All'
        ? services
        : services.filter((s) => s.busType === categoryFilter);
    return [...list].sort((a, b) => {
      if (sortBy === 'price') return a.farePerSeat - b.farePerSeat;
      if (sortBy === 'rating') return b.rating - a.rating;
      return a.departureTime.localeCompare(b.departureTime);
    });
  }, [services, categoryFilter, sortBy]);

  return (
    <div className="space-y-12 pb-16">
      {/* Editorial Hero Split */}
      <section className="pt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 lg:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left: Headline + Search Form */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
                  Intercity travel with live tracking and direct driver pickup
                </h1>
                <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                  Search routes from your starting location, pick your exact seat, receive your bus
                  number and automated 60 and 30-minute reminders, and share your pickup pin 15
                  minutes before boarding.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchSubmit();
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                  <LocationAutocomplete
                    id="search-origin"
                    label="Starting city or address"
                    placeholder="e.g. Mumbai"
                    value={originText}
                    onChangeText={onOriginTextChange}
                    onSelectLocation={onSelectOrigin}
                    allowCurrentLocation
                    onUseCurrentLocation={onUseCurrentLocation}
                    locating={locatingUser}
                  />

                  <button
                    type="button"
                    onClick={onSwapLocations}
                    aria-label="Swap start and destination"
                    className="h-11 w-11 mx-auto sm:mx-0 flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>

                  <LocationAutocomplete
                    id="search-dest"
                    label="Destination"
                    placeholder="e.g. Pune"
                    value={destText}
                    onChangeText={onDestTextChange}
                    onSelectLocation={onSelectDest}
                  />
                </div>

                {locationNotice && (
                  <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{locationNotice}</span>
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label htmlFor="search-date" className="block text-xs font-medium text-slate-600 mb-1.5">
                      Travel date
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="search-date"
                        type="date"
                        value={travelDate}
                        onChange={(e) => onTravelDateChange(e.target.value)}
                        className="w-full h-11 pl-9 pr-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Search className="w-4 h-4" />
                    <span>Search buses</span>
                  </button>
                </div>

                {/* Popular quick corridors */}
                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                  <span className="text-slate-500">Popular:</span>
                  {POPULAR_CORRIDORS.map((c) => (
                    <button
                      key={`${c.fromId}-${c.toId}`}
                      type="button"
                      onClick={() => onSelectCorridor(c.fromId, c.toId)}
                      className="font-medium text-slate-700 hover:text-blue-700 underline-offset-2 hover:underline whitespace-nowrap"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </form>
            </div>

            {/* Right: Hero Coach Photography */}
            <div className="lg:col-span-6 relative rounded-xl overflow-hidden bg-slate-900 min-h-[280px] lg:min-h-0">
              {!heroImgError ? (
                <img
                  src={COACH_IMAGES.hero}
                  alt="Modern intercity luxury touring coach driving along a highway at dusk"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                <p className="text-xs font-medium tracking-wide text-slate-200">
                  Real-time GPS tracking · Automated boarding alerts
                </p>
                <p className="mt-1 text-lg font-semibold text-white">
                  Direct coordination between passenger starting points and bus drivers
                </p>
              </div>
            </div>
          </div>

          {/* 4-Column Journey Steps Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-10 pt-8 border-t border-slate-200 text-sm">
            <div>
              <div className="font-mono text-xs font-medium text-blue-700">01</div>
              <div className="font-semibold text-slate-900 mt-1">Select route & seat</div>
              <p className="text-xs text-slate-600 mt-1">Choose your starting point, coach, and exact berth or seat.</p>
            </div>
            <div>
              <div className="font-mono text-xs font-medium text-blue-700">02</div>
              <div className="font-semibold text-slate-900 mt-1">Instant bus number</div>
              <p className="text-xs text-slate-600 mt-1">Receive your PNR, bus registration number, and ticket message.</p>
            </div>
            <div>
              <div className="font-mono text-xs font-medium text-blue-700">03</div>
              <div className="font-semibold text-slate-900 mt-1">60 & 30-min alerts</div>
              <p className="text-xs text-slate-600 mt-1">Reminders arrive with a direct live bus GPS tracking link.</p>
            </div>
            <div>
              <div className="font-mono text-xs font-medium text-blue-700">04</div>
              <div className="font-semibold text-slate-900 mt-1">15-min pickup pin</div>
              <p className="text-xs text-slate-600 mt-1">Share your exact starting spot so the driver finds you fast.</p>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* Route Map Preview + Available Travels */}
      <section ref={resultsRef} className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Available travels · {originText || 'Mumbai'} to {destText || 'Pune'}
            </h2>
            <p className="text-sm text-slate-600 mt-1 tabular-nums">
              {filteredServices.length} buses scheduled for {travelDate}
              {startLocationLabel ? ` · Starting near ${startLocationLabel}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowMapPreview((v) => !v)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {showMapPreview ? 'Hide route map' : 'Show route map'}
            </button>
            <select
              aria-label="Sort buses"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'departure' | 'price' | 'rating')}
              className="h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="departure">Sort: Earliest departure</option>
              <option value="price">Sort: Lowest fare</option>
              <option value="rating">Sort: Highest rated</option>
            </select>
          </div>
        </div>

        {/* Interactive Coach Type Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit max-w-full">
          {FILTER_OPTIONS.map((opt) => {
            const active = categoryFilter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setCategoryFilter(opt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {showMapPreview && (
          <RouteMap
            origin={originCoords}
            originLabel={originText || 'Start'}
            destination={destCoords}
            destinationLabel={destText || 'Destination'}
            pickupPin={startCoords}
            pickupLabel={startLocationLabel || 'Your starting point'}
            heightClassName="h-64"
          />
        )}

        {/* Travels Selection List */}
        {filteredServices.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-slate-900">No buses match the selected coach type.</p>
            <button
              type="button"
              onClick={() => setCategoryFilter('All')}
              className="mt-3 text-xs font-semibold text-blue-700 hover:underline"
            >
              Show all bus types
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredServices.map((service) => (
              <article
                key={service.tripId}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
                  <div className="md:col-span-3 aspect-[4/3] md:aspect-auto bg-slate-100 overflow-hidden">
                    <img
                      src={service.imageUrl}
                      alt={`${service.operatorName} ${service.busType}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="md:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono font-semibold text-slate-900">{service.busNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{service.busType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          {service.rating.toFixed(1)}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900 mt-1">{service.operatorName}</h3>
                      <p className="text-xs text-slate-600 mt-1">
                        {service.amenities.join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-slate-100 tabular-nums">
                      <div>
                        <div className="text-lg font-mono font-semibold text-slate-900">
                          {service.departureTime}
                        </div>
                        <div className="text-xs text-slate-500">{originText || 'Start'}</div>
                      </div>
                      <div className="text-xs text-slate-500">{service.durationLabel}</div>
                      <div>
                        <div className="text-lg font-mono font-semibold text-slate-900">
                          {service.arrivalTime}
                        </div>
                        <div className="text-xs text-slate-500">{destText || 'Destination'}</div>
                      </div>
                      <div className="text-xs text-slate-500 ml-auto">{service.highwayLabel}</div>
                    </div>
                  </div>

                  <div className="md:col-span-3 p-5 sm:p-6 bg-slate-50 border-t md:border-t-0 md:border-l border-slate-200 flex md:flex-col items-center md:items-end justify-between gap-4">
                    <div className="md:text-right">
                      <div className="text-xs text-slate-500">Per seat</div>
                      <div className="text-2xl font-mono font-bold tabular-nums text-slate-900">
                        ₹{service.farePerSeat}
                      </div>
                      <div className="text-xs text-emerald-700 font-medium mt-0.5 tabular-nums">
                        {service.totalSeats - service.defaultBookedSeats.length} seats open
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectService(service)}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      Select seats
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Supported Cities Reference */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-slate-600">
          {CITY_HUBS.map((city) => {
            const partner = findCityById(city.id === 'mumbai' ? 'pune' : 'mumbai');
            return (
              <div key={city.id} className="space-y-0.5">
                <div className="font-semibold text-slate-900">{city.name}</div>
                <div>{city.boardingPoints[0]}</div>
                {partner && city.id !== partner.id && (
                  <button
                    type="button"
                    onClick={() => onSelectCorridor(city.id, partner.id)}
                    className="text-blue-700 hover:underline font-medium mt-0.5"
                  >
                    View to {partner.name}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

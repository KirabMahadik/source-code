import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { LocateFixed, MapPin, Loader2 } from 'lucide-react';
import { CITY_HUBS } from '../data/fleet';
import { LatLng } from '../types/travel';
import { hasGoogleMapsKey } from './GoogleMapsWrapper';

interface SelectedLocation {
  label: string;
  cityId: string;
  coords: LatLng;
}

interface LocationAutocompleteProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (val: string) => void;
  onSelectLocation: (loc: SelectedLocation) => void;
  allowCurrentLocation?: boolean;
  onUseCurrentLocation?: () => void;
  locating?: boolean;
}

interface SuggestionItem {
  key: string;
  mainText: string;
  secondaryText: string;
  source: 'hub' | 'google';
  hubId?: string;
  coords?: LatLng;
  prediction?: google.maps.places.PlacePrediction;
}

export const LocationAutocomplete: React.FC<LocationAutocompleteProps> = ({
  id,
  label,
  placeholder,
  value,
  onChangeText,
  onSelectLocation,
  allowCurrentLocation = false,
  onUseCurrentLocation,
  locating = false,
}) => {
  const placesLib = useMapsLibrary('places');
  const [open, setOpen] = useState(false);
  const [remoteSuggestions, setRemoteSuggestions] = useState<SuggestionItem[]>([]);
  const [fetching, setFetching] = useState(false);
  const [placesError, setPlacesError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedQueryRef = useRef<string>('');

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const hubMatches = useMemo<SuggestionItem[]>(() => {
    const q = value.trim().toLowerCase();
    const list = q
      ? CITY_HUBS.filter(
          (c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q)
        )
      : CITY_HUBS;
    return list.slice(0, 6).map((hub) => ({
      key: `hub_${hub.id}`,
      mainText: hub.name,
      secondaryText: hub.state,
      source: 'hub',
      hubId: hub.id,
      coords: { lat: hub.lat, lng: hub.lng },
    }));
  }, [value]);

  const trimmedQuery = value.trim();

  // Modern Places API (New) AutocompleteSuggestion with debounce, session token, and latch
  useEffect(() => {
    if (!hasGoogleMapsKey || !placesLib || !open) return;
    if (trimmedQuery.length < 3) {
      setRemoteSuggestions([]);
      return;
    }
    if (placesError || lastFetchedQueryRef.current === trimmedQuery) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!sessionTokenRef.current && placesLib.AutocompleteSessionToken) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
      setFetching(true);
      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmedQuery,
        sessionToken: sessionTokenRef.current || undefined,
        includedRegionCodes: ['in'],
      })
        .then((res) => {
          if (cancelled) return;
          lastFetchedQueryRef.current = trimmedQuery;
          const mapped: SuggestionItem[] = (res.suggestions || [])
            .map((s, idx) => {
              const pred = s.placePrediction;
              if (!pred) return null;
              return {
                key: `g_${pred.placeId || idx}`,
                mainText: pred.mainText?.text || pred.text?.text || trimmedQuery,
                secondaryText: pred.secondaryText?.text || 'India',
                source: 'google' as const,
                prediction: pred,
              };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null)
            .slice(0, 4);
          setRemoteSuggestions(mapped);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          lastFetchedQueryRef.current = trimmedQuery;
          const msg = String(err);
          if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setPlacesError(true);
          setRemoteSuggestions([]);
        })
        .finally(() => {
          if (!cancelled) setFetching(false);
        });
    }, 380);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmedQuery, open, placesLib, placesError]);

  const handleChoose = async (item: SuggestionItem) => {
    setOpen(false);
    if (item.source === 'hub' && item.coords && item.hubId) {
      onChangeText(item.mainText);
      onSelectLocation({
        label: item.mainText,
        cityId: item.hubId,
        coords: item.coords,
      });
      return;
    }

    if (item.source === 'google' && item.prediction) {
      try {
        const place = item.prediction.toPlace();
        await place.fetchFields({
          fields: ['location', 'displayName', 'formattedAddress'],
        });
        sessionTokenRef.current = null;
        if (place.location) {
          const lat = typeof place.location.lat === 'function' ? place.location.lat() : place.location.lat;
          const lng = typeof place.location.lng === 'function' ? place.location.lng() : place.location.lng;
          const display = place.displayName || item.mainText;
          onChangeText(display);
          onSelectLocation({
            label: place.formattedAddress || display,
            cityId: display.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'city',
            coords: { lat: Number(lat), lng: Number(lng) },
          });
        }
      } catch (err) {
        const msg = String(err);
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onChangeText(item.mainText);
      }
    }
  };

  const combined = remoteSuggestions.length > 0 ? [...remoteSuggestions, ...hubMatches.slice(0, 3)] : hubMatches;

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="block text-xs font-medium text-slate-600">
          {label}
        </label>
        {allowCurrentLocation && onUseCurrentLocation && (
          <button
            type="button"
            onClick={onUseCurrentLocation}
            disabled={locating}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" />
            )}
            <span>{locating ? 'Locating...' : 'Use my location'}</span>
          </button>
        )}
      </div>

      <div className="relative">
        <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChangeText(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full h-11 pl-9 pr-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
        />
      </div>

      {open && combined.length > 0 && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg z-30 max-h-64 overflow-y-auto">
          {fetching && (
            <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-100 flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Searching places...</span>
            </div>
          )}
          {combined.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => void handleChoose(item)}
              className="w-full text-left px-3 py-2.5 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0 flex items-start gap-2.5"
            >
              <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 truncate">{item.mainText}</div>
                <div className="text-xs text-slate-500 truncate">{item.secondaryText}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

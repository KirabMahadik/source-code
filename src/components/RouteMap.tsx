import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Bus, Flag, MapPin, Navigation } from 'lucide-react';
import { interpolateLatLng } from '../data/fleet';
import { LatLng } from '../types/travel';
import { hasGoogleMapsKey } from './GoogleMapsWrapper';

export interface RouteMetrics {
  distanceText: string;
  durationText: string;
  path: LatLng[];
}

interface RouteMapProps {
  origin: LatLng;
  originLabel: string;
  destination: LatLng;
  destinationLabel: string;
  busPosition?: LatLng | null;
  busNumber?: string;
  pickupPin?: LatLng | null;
  pickupLabel?: string;
  interactivePickupSelect?: boolean;
  onPickupSelect?: (coords: LatLng) => void;
  onRouteComputed?: (metrics: RouteMetrics) => void;
  heightClassName?: string;
}

function buildFallbackPath(origin: LatLng, destination: LatLng): LatLng[] {
  const pts: LatLng[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i += 1) {
    pts.push(interpolateLatLng(origin, destination, i / steps));
  }
  return pts;
}

const RoutePolylineLayer: React.FC<{
  origin: LatLng;
  destination: LatLng;
  onRouteComputed?: (metrics: RouteMetrics) => void;
}> = ({ origin, destination, onRouteComputed }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const lastFetchedKeyRef = useRef<string>('');
  const onRouteRef = useRef(onRouteComputed);
  onRouteRef.current = onRouteComputed;

  const originKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}`;
  const destKey = `${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;
  const requestKey = `${originKey}|${destKey}`;

  useEffect(() => {
    if (!map) return;

    // Fit map bounds immediately so origin & destination are visible
    const bounds = new google.maps.LatLngBounds();
    bounds.extend({ lat: origin.lat, lng: origin.lng });
    bounds.extend({ lat: destination.lat, lng: destination.lng });
    map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });

    const drawPolyline = (path: LatLng[], dashed = false) => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
      }
      polylineRef.current = new google.maps.Polyline({
        map,
        path,
        strokeColor: '#1d4ed8',
        strokeOpacity: dashed ? 0.65 : 0.9,
        strokeWeight: dashed ? 3 : 4,
        geodesic: true,
      });
    };

    // Always draw smooth fallback route immediately; replace with Routes API path when available
    const fallbackPath = buildFallbackPath(origin, destination);
    drawPolyline(fallbackPath, true);

    if (!routesLib?.Route?.computeRoutes) return;
    if (lastFetchedKeyRef.current === requestKey) return;
    if (inFlightRef.current && inFlightRef.current.key === requestKey) return;

    let cancelled = false;
    const promise = routesLib.Route.computeRoutes({
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: google.maps.TravelMode.DRIVING,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    })
      .then((res) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        const route = res.routes?.[0];
        if (!route) return;

        const pathPoints: LatLng[] = (route.path || []).map((p) => {
          const item = p as { lat: number | (() => number); lng: number | (() => number) };
          return {
            lat: typeof item.lat === 'function' ? item.lat() : Number(item.lat),
            lng: typeof item.lng === 'function' ? item.lng() : Number(item.lng),
          };
        });

        if (pathPoints.length > 1) {
          drawPolyline(pathPoints, false);
        }

        const km = route.distanceMeters ? `${Math.round(route.distanceMeters / 1000)} km` : '';
        const mins = route.durationMillis ? Math.round(route.durationMillis / 60000) : 0;
        const dur =
          mins > 0
            ? mins >= 60
              ? `${Math.floor(mins / 60)}h ${mins % 60}m`
              : `${mins}m`
            : '';

        if (route.viewport) {
          map.fitBounds(route.viewport, { top: 48, right: 48, bottom: 48, left: 48 });
        }

        onRouteRef.current?.({
          distanceText: km,
          durationText: dur,
          path: pathPoints.length > 1 ? pathPoints : fallbackPath,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        const msg = String(err);
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteRef.current?.({
          distanceText: '',
          durationText: '',
          path: fallbackPath,
        });
      });

    inFlightRef.current = { key: requestKey, promise };

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, originKey, destKey, requestKey]);

  useEffect(() => {
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, []);

  return null;
};

export const RouteMap: React.FC<RouteMapProps> = ({
  origin,
  originLabel,
  destination,
  destinationLabel,
  busPosition,
  busNumber,
  pickupPin,
  pickupLabel,
  interactivePickupSelect = false,
  onPickupSelect,
  onRouteComputed,
  heightClassName = 'h-80',
}) => {
  const [mapLoadError, setMapLoadError] = useState(false);
  const center: LatLng = busPosition || {
    lat: (origin.lat + destination.lat) / 2,
    lng: (origin.lng + destination.lng) / 2,
  };

  useEffect(() => {
    const onQuota = () => setMapLoadError(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  if (!hasGoogleMapsKey || mapLoadError) {
    return (
      <div
        className={`${heightClassName} w-full rounded-xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center`}
      >
        <Navigation className="w-7 h-7 text-blue-700 mb-3" />
        <p className="text-sm font-semibold text-slate-900">
          {originLabel} to {destinationLabel}
        </p>
        <p className="mt-1 text-xs text-slate-600 max-w-sm">
          {busPosition
            ? `Bus ${busNumber || ''} GPS: ${busPosition.lat.toFixed(4)}, ${busPosition.lng.toFixed(4)}`
            : 'Interactive map is unavailable right now. Route details and GPS coordinates remain active.'}
        </p>
        {pickupPin && (
          <p className="mt-2 text-xs font-mono text-emerald-700">
            Pickup pin: {pickupPin.lat.toFixed(4)}, {pickupPin.lng.toFixed(4)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={`${heightClassName} w-full rounded-xl overflow-hidden border border-slate-200 relative`}>
      <GoogleMap
        defaultCenter={center}
        defaultZoom={7}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        gestureHandling="greedy"
        disableDefaultUI={false}
        onClick={(e) => {
          if (interactivePickupSelect && onPickupSelect && e.detail.latLng) {
            onPickupSelect({
              lat: Number(e.detail.latLng.lat),
              lng: Number(e.detail.latLng.lng),
            });
          }
        }}
        style={{ width: '100%', height: '100%' }}
      >
        <RoutePolylineLayer
          origin={origin}
          destination={destination}
          onRouteComputed={onRouteComputed}
        />

        {/* Origin marker */}
        <AdvancedMarker position={origin} title={originLabel}>
          <div className="bg-slate-900 text-white px-2 py-1 rounded-md shadow-md text-xs font-medium flex items-center gap-1 whitespace-nowrap">
            <MapPin className="w-3 h-3 shrink-0" />
            <span>{originLabel}</span>
          </div>
        </AdvancedMarker>

        {/* Destination marker */}
        <AdvancedMarker position={destination} title={destinationLabel}>
          <div className="bg-blue-700 text-white px-2 py-1 rounded-md shadow-md text-xs font-medium flex items-center gap-1 whitespace-nowrap">
            <Flag className="w-3 h-3 shrink-0" />
            <span>{destinationLabel}</span>
          </div>
        </AdvancedMarker>

        {/* Passenger starting point / 15-min pickup pin */}
        {pickupPin && (
          <AdvancedMarker position={pickupPin} title={pickupLabel || 'Passenger Pickup'}>
            <div className="bg-emerald-700 text-white px-2.5 py-1 rounded-md shadow-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap border border-white">
              <Navigation className="w-3 h-3 shrink-0" />
              <span>Pickup Pin</span>
            </div>
          </AdvancedMarker>
        )}

        {/* Live Bus position marker */}
        {busPosition && (
          <AdvancedMarker position={busPosition} title={`Bus ${busNumber || ''}`}>
            <div className="bg-amber-600 text-white px-2.5 py-1.5 rounded-lg shadow-xl text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap border-2 border-white">
              <Bus className="w-3.5 h-3.5 shrink-0" />
              <span>{busNumber || 'Live Bus'}</span>
            </div>
          </AdvancedMarker>
        )}
      </GoogleMap>
    </div>
  );
};

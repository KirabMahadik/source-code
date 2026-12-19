import React from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export const hasGoogleMapsKey = MAPS_API_KEY.trim().length > 0;

export const GoogleMapsWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  if (!hasGoogleMapsKey) {
    return <>{children}</>;
  }
  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
      {children}
    </APIProvider>
  );
};

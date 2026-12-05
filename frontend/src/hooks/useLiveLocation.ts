import { useCallback, useEffect, useRef, useState } from 'react';

export interface LiveGeoCoords {
  lat: number;
  lng: number;
  accuracyM: number | null;
  speedMps: number | null;
  heading: number | null;
  updatedAt: number;
}

interface UseLiveLocationOptions {
  autoStart?: boolean;
  onUpdate?: (coords: LiveGeoCoords) => void;
}

export function useLiveLocation(options: UseLiveLocationOptions = {}) {
  const { autoStart = false, onUpdate } = options;
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  const watchIdRef = useRef<number | null>(null);
  const [coords, setCoords] = useState<LiveGeoCoords | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
    setLocating(false);
  }, []);

  const handlePosition = useCallback((pos: GeolocationPosition) => {
    const next: LiveGeoCoords = {
      lat: Number(pos.coords.latitude.toFixed(5)),
      lng: Number(pos.coords.longitude.toFixed(5)),
      accuracyM: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : null,
      speedMps: typeof pos.coords.speed === 'number' ? pos.coords.speed : null,
      heading: typeof pos.coords.heading === 'number' ? pos.coords.heading : null,
      updatedAt: Date.now(),
    };
    setCoords(next);
    setLocating(false);
    setError(null);
    onUpdateRef.current?.(next);
  }, []);

  const handleError = useCallback(
    (err?: GeolocationPositionError) => {
      setLocating(false);
      if (err?.code === 1) {
        setError('Location permission denied. Allow GPS in your browser bar to track live.');
        stopTracking();
      } else {
        setError('Unable to acquire live GPS signal. Try again outdoors or pin manually.');
      }
    },
    [stopTracking],
  );

  const startTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }
    if (watchIdRef.current !== null) return;

    setError(null);
    setLocating(true);
    setIsTracking(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      handlePosition,
      handleError,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
  }, [handleError, handlePosition]);

  const requestSingleFix = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }
    setError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(handlePosition, handleError, {
      enableHighAccuracy: true,
      timeout: 6000,
    });
  }, [handleError, handlePosition]);

  useEffect(() => {
    if (autoStart) {
      startTracking();
    }
    return () => stopTracking();
  }, [autoStart, startTracking, stopTracking]);

  return {
    coords,
    isTracking,
    locating,
    error,
    startTracking,
    stopTracking,
    requestSingleFix,
  };
}

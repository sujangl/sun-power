import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowRight, Compass, LocateFixed, MapPin, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, Input, Select } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { rooftopApi } from '../services/rooftopApi';
import type { PropertyProfile, RoofType } from '../types/rooftop';

export const RooftopAnalysisPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  const [name, setName] = useState('Indiranagar Home Terrace');
  const [address, setAddress] = useState('12th Main Road, Indiranagar');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [latitude, setLatitude] = useState(12.9784);
  const [longitude, setLongitude] = useState(77.6408);
  const [roofLengthM, setRoofLengthM] = useState(12);
  const [roofWidthM, setRoofWidthM] = useState(9);
  const [roofType, setRoofType] = useState<RoofType>('flat_rcc');
  const [parapetHeightM, setParapetHeightM] = useState(0.9);
  const [savedProperty, setSavedProperty] = useState<PropertyProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const {
    coords: liveRooftopGps,
    locating: locatingRooftopGps,
    requestSingleFix: snapRooftopToLiveGps,
  } = useLiveLocation({
    onUpdate: (next) => {
      setLatitude(next.lat);
      setLongitude(next.lng);
      markerRef.current?.setLatLng([next.lat, next.lng]);
      mapRef.current?.setView([next.lat, next.lng], 16, { animate: true });
      setMessage(
        `Rooftop pin updated to live GPS (${next.lat}, ${next.lng}${
          next.accuracyM ? ` • ±${next.accuracyM}m` : ''
        }).`,
      );
    },
  });

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current).setView([latitude, longitude], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
    }).addTo(map);

    const marker = L.circleMarker([latitude, longitude], {
      radius: 9,
      color: '#0D3B2E',
      fillColor: '#A3E635',
      fillOpacity: 0.9,
      weight: 3,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(5));
      const lng = Number(e.latlng.lng.toFixed(5));
      setLatitude(lat);
      setLongitude(lng);
      marker.setLatLng([lat, lng]);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const usableSqFt = Math.round(
    roofLengthM * roofWidthM * (roofType === 'flat_rcc' ? 0.78 : 0.85) * 10.7639,
  );
  const maxEstKw = Number((usableSqFt / 95).toFixed(1));
  const suitabilityScore = Math.max(
    45,
    Math.min(
      98,
      (roofType === 'flat_rcc' ? 92 : roofType === 'sloped_metal' ? 86 : 76) -
        Math.max(0, Math.round((parapetHeightM - 1) * 8)),
    ),
  );

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate(`/3d-design?length=${roofLengthM}&width=${roofWidthM}&roofType=${roofType}`);
      return;
    }
    try {
      const created = await rooftopApi.createProperty({
        name,
        property_type: 'residential',
        address,
        city,
        state: stateName,
        latitude,
        longitude,
        roof_length_m: roofLengthM,
        roof_width_m: roofWidthM,
        roof_type: roofType,
        parapet_height_m: parapetHeightM,
      });
      setSavedProperty(created);
      setMessage(`Saved property "${created.name}" with suitability score ${created.suitability_score}/100.`);
    } catch {
      setMessage('Could not connect to backend right now, but you can still launch the 3D Designer.');
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="border-b border-slate-200/80 pb-6">
          <Badge tone="forest">
            <Compass className="h-3.5 w-3.5" /> Site &amp; Rooftop Profile
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-forest-950">
            Rooftop Suitability &amp; GPS Site Pinning
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Pin your property on the map, enter roof dimensions, and launch directly into the 3D
            panel placement studio.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="lg:col-span-6"
          >
            <Card>
              <h2 className="font-display text-lg font-bold text-forest-950">Property Dimensions</h2>
              <form onSubmit={handleSaveProperty} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Property Name</label>
                  <Input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Street Address</label>
                  <Input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">City</label>
                    <Input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">State</label>
                    <Input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="mt-1.5"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Length (m)</label>
                    <Input
                      type="number"
                      min={4}
                      max={60}
                      value={roofLengthM}
                      onChange={(e) => setRoofLengthM(Number(e.target.value))}
                      className="mt-1.5 font-mono tabular-metric"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Width (m)</label>
                    <Input
                      type="number"
                      min={4}
                      max={60}
                      value={roofWidthM}
                      onChange={(e) => setRoofWidthM(Number(e.target.value))}
                      className="mt-1.5 font-mono tabular-metric"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Parapet (m)</label>
                    <Input
                      type="number"
                      step={0.1}
                      min={0}
                      max={3}
                      value={parapetHeightM}
                      onChange={(e) => setParapetHeightM(Number(e.target.value))}
                      className="mt-1.5 font-mono tabular-metric"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Roof Type</label>
                  <Select
                    value={roofType}
                    onChange={(e) => setRoofType(e.target.value as RoofType)}
                    className="mt-1.5"
                  >
                    <option value="flat_rcc">Flat RCC Terrace</option>
                    <option value="sloped_metal">Sloped Metal Roof</option>
                    <option value="tiled">Tiled Pitched Roof</option>
                  </Select>
                </div>

                {message && (
                  <div className="rounded-xl border border-forest-900/15 bg-forest-50 px-3.5 py-2.5 text-xs font-medium text-forest-900">
                    {message}
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-1">
                  <Button type="submit">{user ? 'Save Property Profile' : 'Continue to 3D Studio'}</Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      navigate(
                        `/3d-design?length=${roofLengthM}&width=${roofWidthM}&roofType=${roofType}`,
                      )
                    }
                  >
                    Open in 3D Designer <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.06 }}
            className="space-y-6 lg:col-span-6"
          >
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-forest-950">
                  <MapPin className="h-4 w-4 text-forest-700" /> Click map or snap via Live GPS
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={snapRooftopToLiveGps}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-forest-900 transition hover:bg-forest-50"
                  >
                    <LocateFixed className="h-3.5 w-3.5 text-[#FFC857]" />
                    {locatingRooftopGps
                      ? 'Detecting GPS...'
                      : liveRooftopGps
                        ? `GPS Locked (±${liveRooftopGps.accuracyM ?? 15}m)`
                        : 'Use My Live GPS'}
                  </button>
                  <span className="font-mono tabular-metric text-slate-500">
                    {latitude}, {longitude}
                  </span>
                </div>
              </div>
              <div ref={mapContainerRef} className="h-72 w-full rounded-xl" />
            </Card>

            <Card className="bg-forest-950 text-white">
              <div className="flex items-center gap-2 text-solar-400">
                <ShieldCheck className="h-4 w-4" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Preliminary Suitability Summary
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-300">Score</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-metric text-solar-400">
                    {savedProperty?.suitability_score ?? suitabilityScore}/100
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-300">Usable Area</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-metric">
                    {savedProperty?.usable_area_sqft ?? usableSqFt} sq.ft
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-300">Est. Max Array</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-metric">{maxEstKw} kW</p>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  HelpCircle,
  History,
  LocateFixed,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  PhoneOff,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Star,
  Upload,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, Input, Select } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { useLiveLocation } from '../hooks/useLiveLocation';
import {
  buildGoogleMapsDirectionsUrl,
  estimateDriveMinutes,
  haversineKm,
} from '../utils/location';
import {
  createRescueWebSocket,
  FALLBACK_CATEGORIES,
  rescueApi,
} from '../services/rescueApi';
import type {
  NearbyRescueAgent,
  RescueCategory,
  RescueRequest,
  VehicleCategory,
} from '../types/rescue';

const PROBLEM_OPTIONS = [
  { label: 'Battery completely drained', slug: 'battery-assistance' },
  { label: 'Vehicle not starting', slug: 'starting-problem' },
  { label: 'Charging problem', slug: 'charging-assistance' },
  { label: 'Tyre puncture', slug: 'tyre-assistance' },
  { label: 'Brake issue', slug: 'emergency-breakdown' },
  { label: 'Motor issue', slug: 'electrical-diagnosis' },
  { label: 'Electrical fault', slug: 'electrical-diagnosis' },
  { label: 'Controller problem', slug: 'electrical-diagnosis' },
  { label: 'Vehicle breakdown', slug: 'emergency-breakdown' },
  { label: 'Accident or physical damage', slug: 'towing-assistance' },
  { label: 'Other issue', slug: 'emergency-breakdown' },
];

const SYMPTOM_CHIPS = [
  'Zero range / BMS cutoff',
  'Dashboard not powering on',
  'Charger gun stuck',
  'Flat tyre',
  'Controller error code',
  'Brake lockup',
  'Smoke or overheating',
  'Battery swelling / impact',
];

const HAZARD_WORDS = ['smoke', 'fire', 'spark', 'swelling', 'overheat', 'accident'];

function buildFallbackNearbyAgents(
  lat: number,
  lng: number,
  vehicleType: VehicleCategory,
  categorySlug: string,
): NearbyRescueAgent[] {
  return [
    {
      id: 'demo-agent-1',
      full_name: 'Karthik Gowda (Demo Unit)',
      headline: 'Mobile EV Battery & HV Specialist',
      experience_years: 6,
      supported_vehicles: [vehicleType],
      specializations: [categorySlug],
      service_city: 'Nearby Zone',
      distance_km: 0.6,
      eta_minutes: 4,
      rating_avg: 4.9,
      review_count: 31,
      verification_status: 'approved',
      is_online: true,
      approx_lat: Number((lat + 0.004).toFixed(5)),
      approx_lng: Number((lng + 0.004).toFixed(5)),
      contact_number: '+91-98450-11007',
      demo_location_label: 'Demo dispatch point (0.6 km away)',
      is_demo: true,
    },
    {
      id: 'demo-agent-2',
      full_name: 'Raghavendra EV Assist (Demo Unit)',
      headline: '2W/4W Tyre, Brake & Controller Rescue',
      experience_years: 5,
      supported_vehicles: [vehicleType],
      specializations: [categorySlug],
      service_city: 'Nearby Zone',
      distance_km: 0.9,
      eta_minutes: 5,
      rating_avg: 4.8,
      review_count: 19,
      verification_status: 'approved',
      is_online: true,
      approx_lat: Number((lat - 0.006).toFixed(5)),
      approx_lng: Number((lng + 0.005).toFixed(5)),
      contact_number: '+91-98450-22014',
      demo_location_label: 'Demo dispatch point (0.9 km away)',
      is_demo: true,
    },
    {
      id: 'demo-agent-3',
      full_name: 'Priya Mobile EV Van (Demo Unit)',
      headline: 'Portable DC Fast Top-Up & Flatbed Triage',
      experience_years: 7,
      supported_vehicles: [vehicleType],
      specializations: [categorySlug],
      service_city: 'Nearby Zone',
      distance_km: 1.2,
      eta_minutes: 6,
      rating_avg: 4.7,
      review_count: 22,
      verification_status: 'approved',
      is_online: true,
      approx_lat: Number((lat + 0.008).toFixed(5)),
      approx_lng: Number((lng - 0.007).toFixed(5)),
      contact_number: '+91-98450-33021',
      demo_location_label: 'Demo dispatch point (1.2 km away)',
      is_demo: true,
    },
    {
      id: 'demo-agent-4',
      full_name: 'Arjun Rapid EV Care (Demo Unit)',
      headline: 'Scooter & Motorcycle On-Spot Diagnostics',
      experience_years: 4,
      supported_vehicles: [vehicleType],
      specializations: [categorySlug],
      service_city: 'Nearby Zone',
      distance_km: 1.3,
      eta_minutes: 7,
      rating_avg: 4.8,
      review_count: 27,
      verification_status: 'approved',
      is_online: true,
      approx_lat: Number((lat - 0.01).toFixed(5)),
      approx_lng: Number((lng - 0.006).toFixed(5)),
      contact_number: '+91-98450-44038',
      demo_location_label: 'Demo dispatch point (1.3 km away)',
      is_demo: true,
    },
    {
      id: 'demo-agent-5',
      full_name: 'Vikram Charge & Tyre Unit (Demo Unit)',
      headline: 'Express Puncture, BMS Reset & 12V Jump',
      experience_years: 5,
      supported_vehicles: [vehicleType],
      specializations: [categorySlug],
      service_city: 'Nearby Zone',
      distance_km: 1.6,
      eta_minutes: 8,
      rating_avg: 4.9,
      review_count: 41,
      verification_status: 'approved',
      is_online: true,
      approx_lat: Number((lat + 0.011).toFixed(5)),
      approx_lng: Number((lng + 0.009).toFixed(5)),
      contact_number: '+91-98450-55042',
      demo_location_label: 'Demo dispatch point (1.6 km away)',
      is_demo: true,
    },
  ];
}

const NearbyAgentCard: React.FC<{
  agent: NearbyRescueAgent;
  customerLat: number;
  customerLng: number;
}> = ({ agent, customerLat, customerLng }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-forest-900/30 hover:shadow-md">
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <span className="font-bold text-forest-950">{agent.full_name}</span>
      <div className="flex items-center gap-1.5">
        {agent.is_demo && <Badge tone="amber">Demo</Badge>}
        <Badge tone="solar">
          <span className="font-mono tabular-metric">
            {agent.distance_km} km • ~{agent.eta_minutes}m
          </span>
        </Badge>
      </div>
    </div>
    <p className="mt-1 text-slate-600">{agent.headline}</p>
    <p className="mt-1 text-slate-500">
      {agent.demo_location_label} (
      <span className="font-mono tabular-metric">
        {agent.approx_lat}, {agent.approx_lng}
      </span>
      ) • Rating <span className="font-mono tabular-metric">{agent.rating_avg.toFixed(1)}</span> ★
    </p>
    <div className="mt-2.5 flex flex-wrap items-center gap-2">
      <a
        href={`tel:${agent.contact_number}`}
        className="inline-flex items-center gap-1 rounded-lg border border-forest-900/20 bg-forest-50 px-2.5 py-1 font-mono font-semibold tabular-metric text-forest-900 transition hover:bg-forest-100"
      >
        <Phone className="h-3 w-3" /> {agent.contact_number}
      </a>
      <a
        href={`https://www.google.com/maps/dir/?api=1&origin=${agent.approx_lat},${agent.approx_lng}&destination=${customerLat},${customerLng}&travelmode=driving`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 rounded-lg bg-forest-900 px-2.5 py-1 font-semibold text-white transition hover:bg-forest-800"
      >
        <Navigation className="h-3 w-3" /> Navigate on Google Maps
      </a>
    </div>
  </div>
);

export const EVRescuePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const sosSectionRef = useRef<HTMLDivElement | null>(null);
  const nearbyAgentsRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const agentMarkerRef = useRef<L.CircleMarker | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const nearbyLayerRef = useRef<L.LayerGroup | null>(null);

  const [categories, setCategories] = useState<RescueCategory[]>(FALLBACK_CATEGORIES);
  const [nearbyAgents, setNearbyAgents] = useState<NearbyRescueAgent[]>([]);
  const [myRequests, setMyRequests] = useState<RescueRequest[]>([]);
  const [activeRequest, setActiveRequest] = useState<RescueRequest | null>(null);

  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  // Step 1: Vehicle
  const [vehicleType, setVehicleType] = useState<VehicleCategory>('Electric Scooter');
  const [vehicleBrand, setVehicleBrand] = useState('Ather');
  const [vehicleModel, setVehicleModel] = useState('450X');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [batteryPct, setBatteryPct] = useState('12');

  // Step 2: Problem
  const [selectedProblem, setSelectedProblem] = useState(PROBLEM_OPTIONS[0].label);
  const [categorySlug, setCategorySlug] = useState(PROBLEM_OPTIONS[0].slug);
  const [symptoms, setSymptoms] = useState<string[]>(['Zero range / BMS cutoff']);
  const [description, setDescription] = useState('');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Step 3: Location
  const [latitude, setLatitude] = useState(12.9784);
  const [longitude, setLongitude] = useState(77.6408);
  const [accuracyM, setAccuracyM] = useState<number | undefined>(undefined);
  const [address, setAddress] = useState('100 Feet Road, Indiranagar, Bengaluru');
  const [landmark, setLandmark] = useState('Near Indiranagar Metro');
  const [locationNotes, setLocationNotes] = useState('');
  const [locationConsent, setLocationConsent] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string>('Pin your location or tap Use GPS.');
  const [searchRadiusKm, setSearchRadiusKm] = useState(15);

  // Live Tracking & Communication
  const [messages, setMessages] = useState<
    Array<{ id: string; sender_role: string; message_text: string; created_at: string }>
  >([]);
  const [chatInput, setChatInput] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    isTracking: liveRescueGpsActive,
    startTracking: startRescueLiveGps,
    stopTracking: stopRescueLiveGps,
  } = useLiveLocation({
    onUpdate: (next) => {
      setLatitude(next.lat);
      setLongitude(next.lng);
      setAccuracyM(next.accuracyM ?? undefined);
      setGpsStatus(
        `Live GPS tracking active${next.accuracyM ? ` (±${next.accuracyM}m)` : ''} • ${new Date(
          next.updatedAt,
        ).toLocaleTimeString()}`,
      );
      mapRef.current?.setView([next.lat, next.lng], 14, { animate: true });
    },
  });

  const selectedCategory = useMemo(
    () => categories.find((c) => c.slug === categorySlug) ?? categories[0],
    [categories, categorySlug],
  );

  const estimatedTotal = useMemo(() => {
    const raw =
      selectedCategory.base_inspection_fee_inr +
      selectedCategory.travel_fee_per_km_inr * 4 +
      selectedCategory.labour_fee_inr +
      selectedCategory.emergency_surcharge_inr;
    return Math.max(selectedCategory.min_charge_inr, raw);
  }, [selectedCategory]);

  const hazardDetected = useMemo(() => {
    const combined = `${selectedProblem} ${symptoms.join(' ')} ${description}`.toLowerCase();
    return HAZARD_WORDS.some((w) => combined.includes(w));
  }, [selectedProblem, symptoms, description]);

  useEffect(() => {
    rescueApi
      .listCategories()
      .then((list) => {
        if (list.length > 0) setCategories(list);
      })
      .catch(() => {});
  }, []);

  const refreshNearbyAgents = async (
    lat = latitude,
    lng = longitude,
    radius = searchRadiusKm,
  ) => {
    try {
      const list = await rescueApi.discoverNearbyAgents({
        lat,
        lng,
        vehicle_type: vehicleType,
        category_slug: categorySlug,
        radius_km: radius,
      });
      const resolved =
        list.length > 0 ? list : buildFallbackNearbyAgents(lat, lng, vehicleType, categorySlug);
      setNearbyAgents(resolved);
      return resolved;
    } catch {
      const fallbackNearby = buildFallbackNearbyAgents(lat, lng, vehicleType, categorySlug);
      setNearbyAgents(fallbackNearby);
      return fallbackNearby;
    }
  };

  const handleFindNearbyClick = () => {
    const locateAndSearch = (targetLat: number, targetLng: number, note: string) => {
      setLatitude(targetLat);
      setLongitude(targetLng);
      setGpsStatus(note);
      mapRef.current?.setView([targetLat, targetLng], 13);
      void refreshNearbyAgents(targetLat, targetLng).then((found) => {
        setFeedback(
          `Found ${found.length} verified service agent(s) near (${targetLat}, ${targetLng}).`,
        );
        nearbyAgentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    };

    if (navigator.geolocation) {
      setGpsStatus('Detecting your current location for nearby service agents...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          setAccuracyM(Math.round(pos.coords.accuracy));
          locateAndSearch(lat, lng, `GPS locked (±${Math.round(pos.coords.accuracy)}m accuracy).`);
        },
        () => {
          locateAndSearch(latitude, longitude, 'Using selected map pin for nearby agent search.');
        },
        { enableHighAccuracy: true, timeout: 4000 },
      );
    } else {
      locateAndSearch(latitude, longitude, 'Using selected map pin for nearby agent search.');
    }
  };

  useEffect(() => {
    void refreshNearbyAgents();
  }, [latitude, longitude, vehicleType, categorySlug, searchRadiusKm]);

  const loadMyRequests = async () => {
    if (!user) return;
    try {
      const list = await rescueApi.listMyRequests();
      setMyRequests(list);
      if (list.length > 0 && !activeRequest) {
        const ongoing = list.find(
          (r) => !['paid', 'cancelled', 'expired'].includes(r.status),
        );
        if (ongoing) {
          setActiveRequest(ongoing);
          setLatitude(ongoing.latitude);
          setLongitude(ongoing.longitude);
          setWizardStep(4);
          void refreshNearbyAgents(ongoing.latitude, ongoing.longitude, ongoing.search_radius_km);
        }
      }
    } catch {}
  };

  useEffect(() => {
    void loadMyRequests();
  }, [user]);

  // Interactive Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    try {
      const map = L.map(mapContainerRef.current).setView([latitude, longitude], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(map);

      const marker = L.circleMarker([latitude, longitude], {
        radius: 9,
        color: '#0D3B2E',
        fillColor: '#A3E635',
        fillOpacity: 0.95,
        weight: 3,
      }).addTo(map);

      map.on('click', (e: L.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(5));
        const lng = Number(e.latlng.lng.toFixed(5));
        setLatitude(lat);
        setLongitude(lng);
        marker.setLatLng([lat, lng]);
        setGpsStatus('Custom pin selected on map.');
      });

      mapRef.current = map;
      markerRef.current = marker;
      nearbyLayerRef.current = L.layerGroup().addTo(map);
    } catch {
      // Safe fallback in jsdom
    }

    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch {}
        mapRef.current = null;
        markerRef.current = null;
        agentMarkerRef.current = null;
        routeLineRef.current = null;
        nearbyLayerRef.current = null;
      }
    };
  }, []);

  // Update customer, nearby agent markers & real assigned agent marker on map
  useEffect(() => {
    try {
      if (markerRef.current) {
        markerRef.current.setLatLng([latitude, longitude]);
      }
      if (nearbyLayerRef.current) {
        nearbyLayerRef.current.clearLayers();
        nearbyAgents.forEach((ag) => {
          const m = L.circleMarker([ag.approx_lat, ag.approx_lng], {
            radius: 7,
            color: '#1d4ed8',
            fillColor: '#60a5fa',
            fillOpacity: 0.9,
            weight: 2,
          });
          m.bindPopup(
            `<strong>${ag.full_name}</strong><br/>${ag.distance_km} km • ${ag.contact_number}`,
          );
          m.addTo(nearbyLayerRef.current!);
        });
      }
      if (mapRef.current && activeRequest?.assigned_agent?.current_lat && activeRequest.assigned_agent.current_lng) {
        const { current_lat, current_lng } = activeRequest.assigned_agent;
        if (!agentMarkerRef.current) {
          agentMarkerRef.current = L.circleMarker([current_lat, current_lng], {
            radius: 9,
            color: '#9f1239',
            fillColor: '#fb7185',
            fillOpacity: 0.95,
            weight: 3,
          })
            .bindPopup(`Assigned Agent: ${activeRequest.assigned_agent.full_name}`)
            .addTo(mapRef.current);
        } else {
          agentMarkerRef.current.setLatLng([current_lat, current_lng]);
        }

        const routePts: L.LatLngExpression[] = [
          [current_lat, current_lng],
          [latitude, longitude],
        ];
        if (!routeLineRef.current) {
          routeLineRef.current = L.polyline(routePts, {
            color: '#FFC857',
            weight: 3,
            dashArray: '6 6',
          }).addTo(mapRef.current);
        } else {
          routeLineRef.current.setLatLngs(routePts);
        }
      } else if (routeLineRef.current && mapRef.current) {
        mapRef.current.removeLayer(routeLineRef.current);
        routeLineRef.current = null;
      }
    } catch {}
  }, [latitude, longitude, nearbyAgents, activeRequest]);

  // WebSocket + real-location sync for active request
  useEffect(() => {
    if (!activeRequest || !user) return;
    rescueApi.listMessages(activeRequest.id).then(setMessages).catch(() => {});

    const ws = createRescueWebSocket(activeRequest.id);
    if (ws) {
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'location_update' || payload.type === 'status_update') {
            void rescueApi.getRequest(activeRequest.id).then(setActiveRequest).catch(() => {});
          }
          if (payload.type === 'chat_message') {
            setMessages((prev) => [
              ...prev,
              {
                id: payload.id,
                sender_role: payload.sender_role,
                message_text: payload.message_text,
                created_at: payload.created_at,
              },
            ]);
          }
        } catch {}
      };
    }

    const timer = window.setInterval(() => {
      void rescueApi.getRequest(activeRequest.id).then(setActiveRequest).catch(() => {});
    }, 8000);

    return () => {
      window.clearInterval(timer);
      ws?.close();
    };
  }, [activeRequest?.id, user]);

  const handleRequestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS unsupported in this browser. Please adjust the pin manually.');
      return;
    }
    setGpsStatus('Requesting device location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setLatitude(lat);
        setLongitude(lng);
        setAccuracyM(Math.round(pos.coords.accuracy));
        mapRef.current?.setView([lat, lng], 14);
        setGpsStatus(`GPS locked (±${Math.round(pos.coords.accuracy)}m accuracy).`);
      },
      () => {
        setGpsStatus(
          'Location permission denied. Click on the map or enter your address manually.',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) {
      setFeedback('Sign in first to upload vehicle photos/videos.');
      return;
    }
    setUploadingMedia(true);
    try {
      const uploaded = await rescueApi.uploadMedia(file);
      setMediaUrls((prev) => [...prev, uploaded.url]);
      setFeedback(`Uploaded ${file.name}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Media upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSubmitSos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    if (!locationConsent) {
      setFeedback('Please check the explicit location-sharing consent box before dispatching.');
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await rescueApi.createRequest({
        category_slug: categorySlug,
        vehicle_type: vehicleType,
        vehicle_brand: vehicleBrand,
        vehicle_model: vehicleModel,
        registration_number: registrationNumber || undefined,
        battery_pct: batteryPct ? Number(batteryPct) : undefined,
        symptoms,
        description: description || `${selectedProblem} on ${vehicleBrand} ${vehicleModel}`,
        media_urls: mediaUrls,
        latitude,
        longitude,
        location_accuracy_m: accuracyM,
        address,
        landmark: landmark || undefined,
        location_notes: locationNotes || undefined,
        location_consent: locationConsent,
        search_radius_km: searchRadiusKm,
      });
      setActiveRequest(created);
      setMyRequests((prev) => [created, ...prev]);
      setWizardStep(4);
      void refreshNearbyAgents(created.latitude, created.longitude, created.search_radius_km);
      setFeedback(
        created.dispatched_agents_count
          ? `Dispatched SOS to ${created.dispatched_agents_count} verified nearby agent(s).`
          : 'Request created. No agent matched the initial radius—you can expand the search radius below.',
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to create SOS request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayInvoice = async () => {
    if (!activeRequest?.invoice) return;
    try {
      const order = await rescueApi.createPaymentOrder(activeRequest.invoice.id);
      await rescueApi.verifyPayment({
        order_id: order.order_id,
        payment_id: order.sandbox_payment_id,
        signature: order.sandbox_signature,
      });
      const updated = await rescueApi.getRequest(activeRequest.id);
      setActiveRequest(updated);
      setFeedback(`Payment verified! Receipt ${updated.invoice?.receipt_number} ready.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Payment verification failed.');
    }
  };

  const handleDownloadReceipt = () => {
    if (!activeRequest?.invoice) return;
    const receiptText = [
      `SolarConnect EV Rescue Digital Receipt`,
      `Receipt #: ${activeRequest.invoice.receipt_number}`,
      `Request ID: ${activeRequest.id}`,
      `Vehicle: ${activeRequest.vehicle_brand} ${activeRequest.vehicle_model}`,
      `Inspection Fee: ₹${activeRequest.invoice.inspection_fee_inr}`,
      `Travel Fee: ₹${activeRequest.invoice.travel_fee_inr}`,
      `Labour Fee: ₹${activeRequest.invoice.labour_fee_inr}`,
      `Parts Fee: ₹${activeRequest.invoice.parts_fee_inr}`,
      `Emergency Surcharge: ₹${activeRequest.invoice.emergency_surcharge_inr}`,
      `Total Paid: ₹${activeRequest.invoice.gross_total_inr}`,
      `Work Summary: ${activeRequest.invoice.work_summary}`,
    ].join('\n');
    const blob = new Blob([receiptText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeRequest.invoice.receipt_number}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />

      {/* Emergency SOS Hero */}
      <section className="border-b border-forest-900/10 bg-gradient-to-br from-forest-950 via-forest-900 to-forest-800 py-14 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <Badge tone="solar">
              <Siren className="h-3.5 w-3.5" /> On-Demand EV Roadside Assistance
            </Badge>
            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              Need Help With Your EV?
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-200 sm:text-lg">
              Get nearby EV assistance wherever you are. Our verified service partners will come to
              your location.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button
                size="lg"
                variant="secondary"
                onClick={() => {
                  setWizardStep(1);
                  sosSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <Siren className="h-5 w-5" /> REQUEST EMERGENCY HELP
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                onClick={handleFindNearbyClick}
              >
                <Search className="h-4 w-4" /> Find Nearby Service Agents
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="text-solar-300 hover:bg-white/10 hover:text-white"
                onClick={() => setShowHowItWorks((p) => !p)}
              >
                <HelpCircle className="h-4 w-4" /> How It Works
              </Button>
            </div>
          </div>

          <Card className="w-full max-w-md border-white/15 bg-white/10 text-white backdrop-blur">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-solar-300">
                Live Dispatch Coverage
              </span>
              <Badge tone="solar">{nearbyAgents.length} Verified Online</Badge>
            </div>
            <p className="mt-2 text-sm text-slate-200">
              Supports Electric Scooters, Electric Bikes, Electric Cars &amp; Light EVs with
              transparent fee previews and real-time GPS tracking.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                className="border-white/25 bg-white/5 text-white hover:bg-white/15"
                onClick={() => navigate('/ev-charging')}
              >
                Looking for an EV Charger?
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-solar-300 hover:bg-white/10"
                onClick={() => navigate('/dashboard/rescue-agent')}
              >
                Technician Portal →
              </Button>
            </div>
          </Card>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <AnimatePresence>
          {showHowItWorks && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="mb-8 border-forest-900/20 bg-forest-50/50">
                <h2 className="font-display text-lg font-bold text-forest-950">
                  How EV Rescue Works
                </h2>
                <div className="mt-4 grid gap-4 text-xs text-slate-700 sm:grid-cols-4">
                  <div>
                    <p className="font-bold text-forest-900">1. Share Vehicle &amp; Issue</p>
                    <p className="mt-1">Select EV category, symptoms, and optional photos.</p>
                  </div>
                  <div>
                    <p className="font-bold text-forest-900">2. Consent &amp; Pin Location</p>
                    <p className="mt-1">Exact GPS is shared only with your assigned verified agent.</p>
                  </div>
                  <div>
                    <p className="font-bold text-forest-900">3. Live Tracking &amp; Quote</p>
                    <p className="mt-1">Track real technician GPS and approve any extra parts upfront.</p>
                  </div>
                  <div>
                    <p className="font-bold text-forest-900">4. Verify &amp; Pay</p>
                    <p className="mt-1">Confirm repair, pay securely, and download your digital receipt.</p>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {feedback && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-forest-900/15 bg-forest-50 px-4 py-3 text-sm font-medium text-forest-950">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
            </span>
            <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Main SOS Wizard + Live Map Grid */}
        <div ref={sosSectionRef} className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-forest-950">
                    Emergency Assistance Request
                  </h2>
                  <p className="text-xs text-slate-500">Step {wizardStep} of 4</p>
                </div>
                <div className="flex gap-1.5">
                  {([1, 2, 3, 4] as const).map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => setWizardStep(step)}
                      className={`h-8 w-8 rounded-full font-mono text-xs font-bold tabular-metric transition-all ${
                        wizardStep === step
                          ? 'bg-[#FFC857] text-[#0B0D11] shadow-sm'
                          : step < wizardStep
                            ? 'border border-[#FFC857]/40 bg-forest-50 text-forest-900'
                            : 'bg-forest-50 text-forest-900 hover:bg-forest-100'
                      }`}
                    >
                      {step}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmitSos} className="mt-5 space-y-5">
                {wizardStep === 1 && (
                  <div className="space-y-4">
                    <h3 className="font-display text-base font-bold text-forest-950">
                      Step 1: Vehicle Information
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Vehicle Type
                        </label>
                        <Select
                          value={vehicleType}
                          onChange={(e) => setVehicleType(e.target.value as VehicleCategory)}
                          className="mt-1.5"
                        >
                          <option value="Electric Scooter">Electric Scooter</option>
                          <option value="Electric Bike">Electric Bike</option>
                          <option value="Electric Car">Electric Car</option>
                          <option value="Other">Other EV</option>
                        </Select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Brand</label>
                        <Input
                          type="text"
                          required
                          value={vehicleBrand}
                          onChange={(e) => setVehicleBrand(e.target.value)}
                          className="mt-1.5"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Model</label>
                        <Input
                          type="text"
                          required
                          value={vehicleModel}
                          onChange={(e) => setVehicleModel(e.target.value)}
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Reg. No (optional)
                        </label>
                        <Input
                          type="text"
                          value={registrationNumber}
                          onChange={(e) => setRegistrationNumber(e.target.value)}
                          placeholder="KA-01-EV-1234"
                          className="mt-1.5 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Battery % (opt)
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={batteryPct}
                          onChange={(e) => setBatteryPct(e.target.value)}
                          className="mt-1.5 font-mono tabular-metric"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button type="button" onClick={() => setWizardStep(2)}>
                        Next: Problem Details →
                      </Button>
                    </div>
                  </div>
                )}

                {wizardStep === 2 && (
                  <div className="space-y-4">
                    <h3 className="font-display text-base font-bold text-forest-950">
                      Step 2: Problem Category &amp; Media
                    </h3>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Select Issue
                      </label>
                      <Select
                        value={selectedProblem}
                        onChange={(e) => {
                          const found = PROBLEM_OPTIONS.find((p) => p.label === e.target.value);
                          setSelectedProblem(e.target.value);
                          if (found) setCategorySlug(found.slug);
                        }}
                        className="mt-1.5"
                      >
                        {PROBLEM_OPTIONS.map((p) => (
                          <option key={p.label} value={p.label}>
                            {p.label}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-700">Symptoms (multi-select)</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {SYMPTOM_CHIPS.map((chip) => {
                          const active = symptoms.includes(chip);
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() =>
                                setSymptoms((prev) =>
                                  active ? prev.filter((s) => s !== chip) : [...prev, chip],
                                )
                              }
                              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-all active:scale-[0.98] ${
                                active
                                  ? 'border-forest-900 bg-forest-900 text-white shadow-sm'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-forest-900/35'
                              }`}
                            >
                              {chip}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {hazardDetected && (
                      <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900">
                        <p className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="h-4 w-4" /> High-Voltage / Thermal Safety Alert
                        </p>
                        <p className="mt-1">
                          If you observe fire, smoke, sparks, or battery swelling, move at least 30
                          meters away immediately and call local emergency fire/ambulance services
                          (112). Do not attempt roadside battery opening.
                        </p>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Describe What Happened
                      </label>
                      <textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Any dashboard error codes, noises, or sudden shutoff details..."
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-forest-900 focus:ring-2 focus:ring-forest-900/15"
                      />
                    </div>

                    <div>
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-forest-900/20 bg-forest-50 px-3 py-2 text-xs font-semibold text-forest-900">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingMedia ? 'Uploading...' : 'Attach Photo / Video'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                          onChange={handleUploadFile}
                          className="hidden"
                        />
                      </label>
                      {mediaUrls.length > 0 && (
                        <span className="ml-3 text-xs text-slate-600">
                          {mediaUrls.length} file(s) attached
                        </span>
                      )}
                    </div>

                    <div className="flex justify-between">
                      <Button type="button" variant="outline" onClick={() => setWizardStep(1)}>
                        ← Back
                      </Button>
                      <Button type="button" onClick={() => setWizardStep(3)}>
                        Next: Share Location →
                      </Button>
                    </div>
                  </div>
                )}

                {wizardStep === 3 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-forest-950">
                        Step 3: Location &amp; Consent
                      </h3>
                      <Button type="button" size="sm" variant="secondary" onClick={handleRequestGps}>
                        <LocateFixed className="h-3.5 w-3.5" /> Use Current GPS
                      </Button>
                    </div>
                    <p className="text-xs text-slate-500">{gpsStatus}</p>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Street / Area Address
                        </label>
                        <Input
                          type="text"
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Nearby Landmark
                        </label>
                        <Input
                          type="text"
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                          className="mt-1.5"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Location Notes
                        </label>
                        <Input
                          type="text"
                          value={locationNotes}
                          onChange={(e) => setLocationNotes(e.target.value)}
                          placeholder="e.g., Parked beside service lane"
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Search Radius (
                          <span className="font-mono tabular-metric">{searchRadiusKm} km</span>)
                        </label>
                        <input
                          type="range"
                          min={5}
                          max={50}
                          step={5}
                          value={searchRadiusKm}
                          onChange={(e) => setSearchRadiusKm(Number(e.target.value))}
                          className="mt-2.5 w-full accent-forest-900"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl bg-forest-50 p-4 text-xs">
                      <div className="flex justify-between font-bold text-forest-950">
                        <span>Estimated Rescue Fee ({selectedCategory.title})</span>
                        <span className="font-mono tabular-metric">₹{estimatedTotal}</span>
                      </div>
                      <p className="mt-1 text-slate-600">
                        Includes{' '}
                        <span className="font-mono tabular-metric">
                          ₹{selectedCategory.base_inspection_fee_inr}
                        </span>{' '}
                        inspection + ~4km travel +{' '}
                        <span className="font-mono tabular-metric">
                          ₹{selectedCategory.labour_fee_inr}
                        </span>{' '}
                        labour +{' '}
                        <span className="font-mono tabular-metric">
                          ₹{selectedCategory.emergency_surcharge_inr}
                        </span>{' '}
                        priority dispatch. Extra parts always require your approval.
                      </p>
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={locationConsent}
                        onChange={(e) => setLocationConsent(e.target.checked)}
                        className="mt-0.5 accent-forest-900"
                      />
                      <span>
                        I explicitly consent to share my precise GPS coordinates only with the
                        verified EV Rescue technician assigned to my active assistance request.
                      </span>
                    </label>

                    <div className="flex justify-between">
                      <Button type="button" variant="outline" onClick={() => setWizardStep(2)}>
                        ← Back
                      </Button>
                      <Button type="submit" size="lg" disabled={submitting}>
                        {submitting
                          ? 'Dispatching...'
                          : user
                            ? 'Confirm & Find Nearby Agent'
                            : 'Sign in to Dispatch SOS'}
                      </Button>
                    </div>
                  </div>
                )}

                {wizardStep === 4 && (
                  <div className="space-y-4">
                    <h3 className="font-display text-base font-bold text-forest-950">
                      Step 4: Live Assistance &amp; Tracking
                    </h3>

                    {!activeRequest ? (
                      <p className="text-sm text-slate-600">
                        Submit steps 1–3 to dispatch your SOS request to nearby verified technicians.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-forest-950 p-4 text-white">
                          <div>
                            <p className="text-xs uppercase text-solar-300">
                              {activeRequest.vehicle_brand} {activeRequest.vehicle_model}
                            </p>
                            <p className="font-display text-lg font-bold capitalize">
                              Status: {activeRequest.status.replace(/_/g, ' ')}
                            </p>
                          </div>
                          <Badge tone="solar">Est. ₹{activeRequest.estimated_fee_inr}</Badge>
                        </div>

                        {activeRequest.status === 'searching' && (
                          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="flex items-center gap-2 font-bold">
                                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-600" />
                                Searching verified online agents within {activeRequest.search_radius_km} km...
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={async () => {
                                    const upd = await rescueApi.expandRadius(activeRequest.id, 40);
                                    setActiveRequest(upd);
                                    setSearchRadiusKm(40);
                                    void refreshNearbyAgents(upd.latitude, upd.longitude, 40);
                                  }}
                                >
                                  Expand Search to 40 km
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    const upd = await rescueApi.cancelRequest(activeRequest.id);
                                    setActiveRequest(upd);
                                  }}
                                >
                                  Cancel Request
                                </Button>
                              </div>
                            </div>

                            {nearbyAgents.length > 0 && (
                              <div className="space-y-2 border-t border-amber-200/80 pt-3">
                                <p className="font-semibold text-forest-950">
                                  Nearby Service Agents Available Near Your Pin ({nearbyAgents.length})
                                </p>
                                <div className="space-y-2">
                                  {nearbyAgents.map((ag) => (
                                    <NearbyAgentCard
                                      key={ag.id}
                                      agent={ag}
                                      customerLat={activeRequest.latitude}
                                      customerLng={activeRequest.longitude}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {activeRequest.assigned_agent && (
                          <div className="rounded-xl border border-forest-900/15 bg-forest-50/60 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-display text-base font-bold text-forest-950">
                                    {activeRequest.assigned_agent.full_name}
                                  </span>
                                  <Badge tone="forest">
                                    <ShieldCheck className="h-3 w-3" /> Verified
                                  </Badge>
                                  <Badge tone="solar">
                                    {activeRequest.assigned_agent.rating_avg.toFixed(1)} ★
                                  </Badge>
                                </div>
                                <p className="mt-1 text-xs text-slate-600">
                                  {activeRequest.assigned_agent.headline}
                                </p>
                              </div>
                              {(() => {
                                const ag = activeRequest.assigned_agent!;
                                const liveDist =
                                  ag.current_lat && ag.current_lng
                                    ? haversineKm(ag.current_lat, ag.current_lng, latitude, longitude)
                                    : ag.distance_km;
                                const liveEta =
                                  liveDist !== null && liveDist !== undefined
                                    ? estimateDriveMinutes(liveDist)
                                    : ag.eta_minutes;
                                if (liveEta === null || liveEta === undefined) return null;
                                return (
                                  <div className="text-right">
                                    <p className="font-mono text-lg font-extrabold tabular-metric text-forest-950">
                                      ~{liveEta} min
                                    </p>
                                    <p className="font-mono text-xs tabular-metric text-slate-500">
                                      {liveDist} km live away
                                    </p>
                                  </div>
                                );
                              })()}
                            </div>
                            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                              <PhoneOff className="h-3 w-3" />
                              {activeRequest.assigned_agent.location_updated_at
                                ? `Last real GPS update: ${new Date(
                                    activeRequest.assigned_agent.location_updated_at,
                                  ).toLocaleTimeString()}`
                                : 'Awaiting agent GPS ping • Use masked chat or dispatch line.'}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {activeRequest.assigned_agent.contact_number && (
                                <a
                                  href={`tel:${activeRequest.assigned_agent.contact_number}`}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-forest-900/20 bg-white px-3 py-1.5 text-xs font-semibold text-forest-900 hover:bg-forest-50"
                                >
                                  <Phone className="h-3.5 w-3.5" />{' '}
                                  {activeRequest.assigned_agent.contact_number}
                                </a>
                              )}
                              <a
                                href={buildGoogleMapsDirectionsUrl(
                                  activeRequest.latitude,
                                  activeRequest.longitude,
                                  activeRequest.assigned_agent.current_lat &&
                                    activeRequest.assigned_agent.current_lng
                                    ? {
                                        lat: activeRequest.assigned_agent.current_lat,
                                        lng: activeRequest.assigned_agent.current_lng,
                                      }
                                    : null,
                                )}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
                              >
                                <Navigation className="h-3.5 w-3.5" /> Google Maps (Agent → You)
                              </a>
                            </div>
                          </div>
                        )}

                        {/* Diagnosis Quotes Approval */}
                        {activeRequest.quotes.map((q) => (
                          <div key={q.id} className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-amber-950">
                                Additional Repair Quote (+₹{q.total_additional_inr})
                              </span>
                              <Badge tone="amber">{q.status}</Badge>
                            </div>
                            <p className="mt-1 text-slate-700">{q.diagnosis_notes}</p>
                            {q.status === 'pending' && (
                              <div className="mt-3 flex gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={async () => {
                                    await rescueApi.decideQuote(q.id, 'approved');
                                    const upd = await rescueApi.getRequest(activeRequest.id);
                                    setActiveRequest(upd);
                                  }}
                                >
                                  Approve Quote
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    await rescueApi.decideQuote(q.id, 'rejected');
                                    const upd = await rescueApi.getRequest(activeRequest.id);
                                    setActiveRequest(upd);
                                  }}
                                >
                                  Decline
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}

                        {/* Invoice, Completion & Payment */}
                        {activeRequest.invoice && (
                          <div className="rounded-xl border border-forest-900/20 bg-white p-4 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-display text-sm font-bold text-forest-950">
                                Final Service Invoice ({activeRequest.invoice.receipt_number})
                              </span>
                              <Badge tone={activeRequest.invoice.payment_status === 'paid' ? 'solar' : 'amber'}>
                                {activeRequest.invoice.payment_status}
                              </Badge>
                            </div>
                            <p className="mt-1 text-slate-600">{activeRequest.invoice.work_summary}</p>
                            <p className="mt-2 font-display text-lg font-extrabold text-forest-950">
                              Total Due: ₹{activeRequest.invoice.gross_total_inr}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {activeRequest.status === 'completed' && (
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={async () => {
                                    await rescueApi.confirmCompletion(activeRequest.id);
                                    const upd = await rescueApi.getRequest(activeRequest.id);
                                    setActiveRequest(upd);
                                  }}
                                >
                                  Confirm Service Completion
                                </Button>
                              )}
                              {activeRequest.status === 'confirmed' &&
                                activeRequest.invoice.payment_status !== 'paid' && (
                                  <Button type="button" size="sm" variant="secondary" onClick={handlePayInvoice}>
                                    <CreditCard className="h-3.5 w-3.5" /> Pay ₹
                                    {activeRequest.invoice.gross_total_inr}
                                  </Button>
                                )}
                              {activeRequest.invoice.payment_status === 'paid' && (
                                <Button type="button" size="sm" variant="outline" onClick={handleDownloadReceipt}>
                                  <Download className="h-3.5 w-3.5" /> Download Receipt
                                </Button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Rating Form */}
                        {['completed', 'confirmed', 'paid'].includes(activeRequest.status) &&
                          !activeRequest.review && (
                            <div className="rounded-xl border border-slate-200 p-4 text-xs">
                              <p className="font-bold text-forest-950">Rate Your Technician</p>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <select
                                  value={reviewRating}
                                  onChange={(e) => setReviewRating(Number(e.target.value))}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                >
                                  {[5, 4, 3, 2, 1].map((r) => (
                                    <option key={r} value={r}>
                                      {r} Stars
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={reviewComment}
                                  onChange={(e) => setReviewComment(e.target.value)}
                                  placeholder="Share service feedback..."
                                  className="min-w-[180px] flex-1 rounded-lg border border-slate-200 px-3 py-1.5"
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={async () => {
                                    await rescueApi.submitReview({
                                      request_id: activeRequest.id,
                                      rating: reviewRating,
                                      comment: reviewComment || undefined,
                                    });
                                    const upd = await rescueApi.getRequest(activeRequest.id);
                                    setActiveRequest(upd);
                                  }}
                                >
                                  <Star className="h-3.5 w-3.5" /> Submit
                                </Button>
                              </div>
                            </div>
                          )}

                        {/* Masked In-App Chat */}
                        {activeRequest.assigned_agent && (
                          <div className="rounded-xl border border-slate-200 p-4">
                            <p className="flex items-center gap-1.5 text-xs font-bold text-forest-950">
                              <MessageSquare className="h-3.5 w-3.5" /> Protected In-App Chat
                            </p>
                            <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto text-xs">
                              {messages.map((m) => (
                                <div
                                  key={m.id}
                                  className={`rounded-lg px-3 py-1.5 ${
                                    m.sender_role === 'customer'
                                      ? 'bg-forest-900 text-white'
                                      : 'bg-forest-50 text-forest-950'
                                  }`}
                                >
                                  <span className="font-semibold capitalize">{m.sender_role}: </span>
                                  {m.message_text}
                                </div>
                              ))}
                            </div>
                            <div className="mt-2 flex gap-2">
                              <input
                                type="text"
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                placeholder="Send message to technician..."
                                className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                              />
                              <Button
                                type="button"
                                size="sm"
                                onClick={async () => {
                                  if (!chatInput.trim()) return;
                                  const msg = await rescueApi.sendMessage(activeRequest.id, chatInput);
                                  setMessages((prev) => [...prev, msg]);
                                  setChatInput('');
                                }}
                              >
                                <Send className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </form>
            </Card>
          </div>

          {/* Right Column: Interactive Map & Nearby Agents */}
          <div className="space-y-6 lg:col-span-5">
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-forest-950">
                  <MapPin className="h-4 w-4 text-forest-700" /> Interactive SOS &amp; Tracking Map
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      liveRescueGpsActive ? stopRescueLiveGps() : startRescueLiveGps()
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition ${
                      liveRescueGpsActive
                        ? 'border-[#FFC857] bg-[#FFC857]/15 text-[#FFC857]'
                        : 'border-slate-200 text-forest-900 hover:bg-forest-50'
                    }`}
                  >
                    <LocateFixed className="h-3 w-3" />
                    {liveRescueGpsActive ? 'Live GPS On' : 'Track My GPS'}
                  </button>
                  <span className="font-mono tabular-metric text-slate-500">
                    {latitude}, {longitude}
                  </span>
                </div>
              </div>
              <div ref={mapContainerRef} className="h-80 w-full rounded-xl bg-forest-50" />
            </Card>

            <div ref={nearbyAgentsRef}>
              <Card>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-forest-950">
                    Nearby Verified Rescue Agents ({nearbyAgents.length})
                  </h3>
                  <Button size="sm" variant="outline" onClick={handleFindNearbyClick}>
                    <LocateFixed className="h-3.5 w-3.5" /> Refresh Near Me
                  </Button>
                </div>
                {nearbyAgents.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    No online verified agents currently within {searchRadiusKm} km for {vehicleType}.
                    Try increasing the search radius.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {nearbyAgents.map((ag) => (
                      <NearbyAgentCard
                        key={ag.id}
                        agent={ag}
                        customerLat={latitude}
                        customerLng={longitude}
                      />
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>

        {/* 7 Service Categories Reference */}
        <section className="mt-12">
          <h2 className="font-display text-2xl font-extrabold text-forest-950">
            Supported EV Roadside Assistance Services
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Card
                key={cat.slug}
                className="flex flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-forest-900/25 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-forest-950">
                      <Wrench className="mr-1.5 inline h-4 w-4 text-forest-700" />
                      {cat.title}
                    </h3>
                    <Badge tone="forest">
                      <span className="font-mono tabular-metric">From ₹{cat.min_charge_inr}</span>
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">{cat.description}</p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    <strong>Procedure:</strong> {cat.expected_procedure}
                  </p>
                </div>
                <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-900">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {cat.safety_notes}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Previous Assistance History */}
        {user && myRequests.length > 0 && (
          <Card className="mt-10">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-forest-800" />
              <h2 className="font-display text-lg font-bold text-forest-950">
                Previous EV Rescue Assistance
              </h2>
            </div>
            <div className="mt-3 divide-y divide-slate-100">
              {myRequests.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setActiveRequest(r);
                    setWizardStep(4);
                    sosSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="flex w-full items-center justify-between py-3 text-left text-sm hover:bg-forest-50/40"
                >
                  <span>
                    <strong>
                      {r.vehicle_brand} {r.vehicle_model}
                    </strong>{' '}
                    ({r.category_slug})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">₹{r.estimated_fee_inr}</span>
                    <Badge tone="forest">{r.status}</Badge>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}
      </div>

      <Footer />
    </div>
  );
};

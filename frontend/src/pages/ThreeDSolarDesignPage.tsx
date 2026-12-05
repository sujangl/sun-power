import React, { Component, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Box,
  Calculator,
  Camera,
  CopyCheck,
  Download,
  Film,
  ImagePlus,
  Layers,
  MousePointerClick,
  Play,
  RotateCw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, Input, Select, StatCard } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { resolveBackendMediaUrl } from '../services/apiClient';
import { rooftopApi } from '../services/rooftopApi';
import {
  SolarRoofScene,
  type CameraPreset,
  type PlacementMode,
  type ViewMode,
} from '../three/SolarRoofScene';
import type { PlacedPanel, RoofType, RooftopSiteMediaItem, SolarDesign } from '../types/rooftop';
import {
  autoFillOptimalPanels,
  canPlacePanel,
  estimateShadingLossPct,
} from '../utils/roofPlacement';

interface SnapshotSlot {
  label: string;
  panelCount: number;
  systemKw: number;
  annualYieldKwh: number;
  shadingLossPct: number;
}

class SceneErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export const ThreeDSolarDesignPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [title, setTitle] = useState('My Terrace Solar Array');
  const [roofLengthM, setRoofLengthM] = useState(Number(searchParams.get('length')) || 12);
  const [roofWidthM, setRoofWidthM] = useState(Number(searchParams.get('width')) || 9);
  const [roofType, setRoofType] = useState<RoofType>(
    (searchParams.get('roofType') as RoofType) || 'flat_rcc',
  );
  const [panelWattageWp, setPanelWattageWp] = useState(540);
  const [tiltDeg, setTiltDeg] = useState(15);
  const [azimuthDeg, setAzimuthDeg] = useState(180);
  const [sunHour, setSunHour] = useState(12.5);
  const [obstructionX, setObstructionX] = useState(-3.2);
  const [obstructionZ, setObstructionZ] = useState(-2.2);
  const [obstructionHeightM, setObstructionHeightM] = useState(2.2);

  const [panels, setPanels] = useState<PlacedPanel[]>(() =>
    autoFillOptimalPanels(12, 9, -3.2, -2.2, 2.2),
  );
  const [placementMode, setPlacementMode] = useState<PlacementMode>('place');
  const [viewMode, setViewMode] = useState<ViewMode>('roof');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [savedDesigns, setSavedDesigns] = useState<SolarDesign[]>([]);
  const [saving, setSaving] = useState(false);

  const [slotA, setSlotA] = useState<SnapshotSlot | null>(null);
  const [slotB, setSlotB] = useState<SnapshotSlot | null>(null);

  // Rooftop Site Photo & Walkthrough Video state
  const [siteMedia, setSiteMedia] = useState<RooftopSiteMediaItem[]>(() => {
    try {
      const raw = localStorage.getItem('sc_3d_site_media');
      return raw ? (JSON.parse(raw) as RooftopSiteMediaItem[]) : [];
    } catch {
      return [];
    }
  });
  const [mediaTag, setMediaTag] =
    useState<RooftopSiteMediaItem['tag']>('Main Terrace');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<RooftopSiteMediaItem | null>(null);
  const [pinnedPhotoId, setPinnedPhotoId] = useState<string | null>(null);

  const shadingLossPct = useMemo(
    () =>
      estimateShadingLossPct(
        panels,
        obstructionX,
        obstructionZ,
        obstructionHeightM,
        sunHour,
      ),
    [panels, obstructionX, obstructionZ, obstructionHeightM, sunHour],
  );

  const systemKw = useMemo(
    () => Number(((panels.length * panelWattageWp) / 1000).toFixed(2)),
    [panels.length, panelWattageWp],
  );

  const annualYieldKwh = useMemo(() => {
    const tiltFactor = Math.max(0.84, 1 - Math.abs(tiltDeg - 15) * 0.004);
    const shadeFactor = Math.max(0.3, 1 - shadingLossPct / 100);
    return Math.round(systemKw * 4.35 * 365 * tiltFactor * shadeFactor);
  }, [systemKw, tiltDeg, shadingLossPct]);

  useEffect(() => {
    if (!user) return;
    rooftopApi
      .listDesigns()
      .then(setSavedDesigns)
      .catch(() => {
        // Ignore if backend offline
      });
  }, [user]);

  useEffect(() => {
    try {
      const persisted = siteMedia.filter((m) => m.storage === 'server');
      localStorage.setItem('sc_3d_site_media', JSON.stringify(persisted));
    } catch {
      // Ignore storage quota errors
    }
  }, [siteMedia]);

  const handleMediaFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const allowedTypes = new Set([
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
    ]);
    const maxBytes = 25 * 1024 * 1024;
    setUploadingMedia(true);

    const added: RooftopSiteMediaItem[] = [];
    for (const file of files) {
      if (!allowedTypes.has(file.type)) {
        setFeedback(`Unsupported file "${file.name}". Use JPG, PNG, WEBP, MP4, or WEBM.`);
        continue;
      }
      if (file.size > maxBytes) {
        setFeedback(`"${file.name}" exceeds the 25 MB upload limit.`);
        continue;
      }

      const inferredKind: 'photo' | 'video' = file.type.startsWith('video/') ? 'video' : 'photo';
      const inferredTag: RooftopSiteMediaItem['tag'] =
        inferredKind === 'video' ? 'Walkthrough Video' : mediaTag;

      if (user) {
        try {
          const uploaded = await rooftopApi.uploadMedia(file);
          added.push({
            id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            url: resolveBackendMediaUrl(uploaded.url),
            media_type: uploaded.media_type,
            tag: inferredTag,
            size_kb: Math.max(1, Math.round(file.size / 1024)),
            storage: 'server',
          });
          continue;
        } catch {
          // Fall back to instant browser object URL if backend is unreachable
        }
      }

      const localUrl = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '';
      added.push({
        id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        url: localUrl,
        media_type: inferredKind,
        tag: inferredTag,
        size_kb: Math.max(1, Math.round(file.size / 1024)),
        storage: 'local',
      });
    }

    if (added.length > 0) {
      setSiteMedia((prev) => [...added, ...prev]);
      setFeedback(
        `Attached ${added.length} rooftop ${added.length === 1 ? 'media file' : 'media files'} to this 3D studio session.`,
      );
    }
    setUploadingMedia(false);
  };

  const handleRemoveMedia = (id: string) => {
    setSiteMedia((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target && target.storage === 'local' && target.url.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((m) => m.id !== id);
    });
    if (pinnedPhotoId === id) setPinnedPhotoId(null);
    if (previewMedia?.id === id) setPreviewMedia(null);
  };

  const handleAddPanel = (x: number, z: number) => {
    const check = canPlacePanel(
      { x, z, rotated: false },
      panels,
      roofLengthM,
      roofWidthM,
      obstructionX,
      obstructionZ,
      obstructionHeightM,
    );
    if (!check.valid) {
      setFeedback(check.reason || 'Cannot place panel here.');
      return;
    }
    setFeedback(null);
    setPanels((prev) => [...prev, { id: `panel-${Date.now()}-${prev.length}`, x, z, rotated: false }]);
  };

  const handleRotatePanel = (id: string) => {
    const target = panels.find((p) => p.id === id);
    if (!target) return;
    const rotated = !target.rotated;
    const check = canPlacePanel(
      { x: target.x, z: target.z, rotated },
      panels,
      roofLengthM,
      roofWidthM,
      obstructionX,
      obstructionZ,
      obstructionHeightM,
      id,
    );
    if (!check.valid) {
      setFeedback(check.reason || 'Cannot rotate panel due to collision.');
      return;
    }
    setFeedback(null);
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, rotated } : p)));
  };

  const handleRemovePanel = (id: string) => {
    setFeedback(null);
    setPanels((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAutoFill = () => {
    const filled = autoFillOptimalPanels(
      roofLengthM,
      roofWidthM,
      obstructionX,
      obstructionZ,
      obstructionHeightM,
    );
    setPanels(filled);
    setFeedback(`Auto-placed ${filled.length} panels within safe parapet setbacks.`);
  };

  const handleSaveDesign = async () => {
    if (!user) {
      setFeedback('Sign in to persist 3D rooftop designs to your account.');
      return;
    }
    setSaving(true);
    try {
      const saved = await rooftopApi.createDesign({
        title,
        roof_length_m: roofLengthM,
        roof_width_m: roofWidthM,
        roof_type: roofType,
        panel_wattage_wp: panelWattageWp,
        tilt_deg: tiltDeg,
        azimuth_deg: azimuthDeg,
        sun_hour: sunHour,
        obstruction_x: obstructionX,
        obstruction_z: obstructionZ,
        obstruction_height_m: obstructionHeightM,
        panels,
        shading_loss_pct: shadingLossPct,
      });
      setSavedDesigns((prev) => [saved, ...prev]);
      setFeedback(`Saved "${saved.title}" (${saved.system_kw} kW) to your account.`);
    } catch {
      setFeedback('Could not reach backend API right now to save design.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      title,
      roof_length_m: roofLengthM,
      roof_width_m: roofWidthM,
      roof_type: roofType,
      panel_wattage_wp: panelWattageWp,
      tilt_deg: tiltDeg,
      azimuth_deg: azimuthDeg,
      panel_count: panels.length,
      system_kw: systemKw,
      annual_yield_kwh: annualYieldKwh,
      shading_loss_pct: shadingLossPct,
      panels,
      site_media: siteMedia.map(({ name, media_type, tag, size_kb, storage }) => ({
        name,
        media_type,
        tag,
        size_kb,
        storage,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, '-')}-3d-design.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const roofAreaSqFt = Math.round(roofLengthM * roofWidthM * 10.7639);

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-6">
          <div>
            <Badge tone="solar">
              <Box className="h-3.5 w-3.5" /> Interactive 3D Rooftop Studio
            </Badge>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-forest-950">
              Solar Rooftop 3D Visualization &amp; Panel Placement
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Click on the 3D roof to place panels, simulate real-time obstruction shadows across
              the day, and inspect inverter &amp; DC conduit routing.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => navigate(`/calculator?area=${roofAreaSqFt}`)}
            >
              <Calculator className="h-4 w-4" /> Send to ROI Calculator
            </Button>
            <Button variant="outline" onClick={handleExportJson}>
              <Download className="h-4 w-4" /> Export Spec
            </Button>
          </div>
        </div>

        {/* Live Telemetry Cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Placed Panels"
            value={`${panels.length}`}
            numericValue={panels.length}
            hint={`${panelWattageWp} Wp modules`}
            iconTone="neutral"
            icon={<Layers className="h-5 w-5" />}
          />
          <StatCard
            label="Array Capacity"
            value={`${systemKw} kW`}
            numericValue={systemKw}
            decimals={2}
            suffix=" kW"
            hint={`${roofLengthM}m × ${roofWidthM}m roof (${roofAreaSqFt} sq.ft)`}
            iconTone="gold"
            icon={<Zap className="h-5 w-5" />}
          />
          <StatCard
            label="Est. Annual Yield"
            value={`${annualYieldKwh.toLocaleString()} kWh`}
            numericValue={annualYieldKwh}
            suffix=" kWh"
            hint={`Tilt ${tiltDeg}° • Azimuth ${azimuthDeg}°`}
            iconTone="gold"
            icon={<Sun className="h-5 w-5" />}
          />
          <StatCard
            label="Obstruction Shading"
            value={`${shadingLossPct}%`}
            numericValue={shadingLossPct}
            decimals={1}
            suffix="%"
            hint={`Sun position ${sunHour.toFixed(1)}:00 hrs`}
            iconTone={shadingLossPct > 15 ? 'red' : 'neutral'}
            icon={<Sparkles className="h-5 w-5" />}
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* 3D Canvas Viewport */}
          <div className="space-y-4 lg:col-span-8">
            <Card className="p-4">
              {/* Top Toolbar */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant={placementMode === 'place' ? 'primary' : 'outline'}
                    onClick={() => setPlacementMode('place')}
                  >
                    <MousePointerClick className="h-3.5 w-3.5" /> Place Panel
                  </Button>
                  <Button
                    size="sm"
                    variant={placementMode === 'rotate' ? 'primary' : 'outline'}
                    onClick={() => setPlacementMode('rotate')}
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
                  </Button>
                  <Button
                    size="sm"
                    variant={placementMode === 'remove' ? 'danger' : 'outline'}
                    onClick={() => setPlacementMode('remove')}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove Panel
                  </Button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant={viewMode === 'roof' ? 'secondary' : 'outline'}
                    onClick={() => setViewMode('roof')}
                  >
                    Roof View
                  </Button>
                  <Button
                    size="sm"
                    variant={viewMode === 'installation' ? 'secondary' : 'outline'}
                    onClick={() => setViewMode('installation')}
                  >
                    Installation View
                  </Button>
                </div>
              </div>

              {/* Camera Presets & Feedback */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5 text-slate-500" />
                  <span className="font-semibold text-slate-600">Camera:</span>
                  {(['isometric', 'top', 'side'] as CameraPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCameraPreset(preset)}
                      className={`rounded-lg px-2.5 py-1 font-semibold capitalize transition-all ${
                        cameraPreset === preset
                          ? 'bg-forest-900 text-white shadow-sm'
                          : 'bg-forest-50 text-forest-900 hover:bg-forest-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {feedback && <span className="font-medium text-forest-800">{feedback}</span>}
              </div>

              <SceneErrorBoundary
                fallback={
                  <div className="flex h-[520px] flex-col items-center justify-center rounded-2xl border border-forest-900/15 bg-forest-50 p-6 text-center">
                    <Box className="h-10 w-10 text-forest-800" />
                    <p className="mt-3 font-display text-base font-bold text-forest-950">
                      3D WebGL Preview Unavailable in This Environment
                    </p>
                    <p className="mt-1 max-w-md text-xs text-slate-600">
                      Placed {panels.length} solar panels ({systemKw} kW) on a {roofLengthM}m ×{' '}
                      {roofWidthM}m {roofType} terrace. Open in a WebGL-enabled browser for full 3D
                      orbit and click placement.
                    </p>
                  </div>
                }
              >
                <SolarRoofScene
                  roofLengthM={roofLengthM}
                  roofWidthM={roofWidthM}
                  roofType={roofType}
                  tiltDeg={tiltDeg}
                  azimuthDeg={azimuthDeg}
                  sunHour={sunHour}
                  obstructionX={obstructionX}
                  obstructionZ={obstructionZ}
                  obstructionHeightM={obstructionHeightM}
                  panels={panels}
                  placementMode={placementMode}
                  viewMode={viewMode}
                  cameraPreset={cameraPreset}
                  onAddPanel={handleAddPanel}
                  onRotatePanel={handleRotatePanel}
                  onRemovePanel={handleRemovePanel}
                />
              </SceneErrorBoundary>

              {(() => {
                const pinned = siteMedia.find(
                  (m) => m.id === pinnedPhotoId && m.media_type === 'photo',
                );
                if (!pinned) return null;
                return (
                  <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[#FFC857]/35 bg-forest-50/70 p-3 text-xs">
                    {pinned.url && (
                      <img
                        src={pinned.url}
                        alt={pinned.name}
                        className="h-20 w-28 rounded-lg object-cover border border-slate-200"
                      />
                    )}
                    <div className="min-w-[180px] flex-1">
                      <Badge tone="solar">Pinned 3D Reference Photo</Badge>
                      <p className="mt-1 font-semibold text-forest-950">{pinned.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {pinned.tag} • Compare roof parapets &amp; water tank offset alongside 3D model
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setPreviewMedia(pinned)}>
                        Zoom Photo
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPinnedPhotoId(null)}>
                        Unpin
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </Card>

            {/* A/B Comparison Strip */}
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CopyCheck className="h-4 w-4 text-forest-800" />
                  <h2 className="font-display text-base font-bold text-forest-950">
                    A/B Layout Comparison
                  </h2>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setSlotA({
                        label: `${panels.length} panels (${tiltDeg}° tilt)`,
                        panelCount: panels.length,
                        systemKw,
                        annualYieldKwh,
                        shadingLossPct,
                      })
                    }
                  >
                    Snapshot Slot A
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setSlotB({
                        label: `${panels.length} panels (${tiltDeg}° tilt)`,
                        panelCount: panels.length,
                        systemKw,
                        annualYieldKwh,
                        shadingLossPct,
                      })
                    }
                  >
                    Snapshot Slot B
                  </Button>
                </div>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {[
                  { name: 'Layout A', slot: slotA },
                  { name: 'Layout B', slot: slotB },
                ].map(({ name, slot }) => (
                  <div
                    key={name}
                    className="rounded-xl border border-slate-200 bg-forest-50/40 p-3.5 text-xs"
                  >
                    <p className="font-bold text-forest-950">{name}</p>
                    {slot ? (
                      <div className="mt-1.5 space-y-1 text-slate-700">
                        <p>
                          Capacity:{' '}
                          <strong className="font-mono tabular-metric">{slot.systemKw} kW</strong> (
                          <span className="font-mono tabular-metric">{slot.panelCount}</span> panels)
                        </p>
                        <p>
                          Annual Yield:{' '}
                          <strong className="font-mono tabular-metric">
                            {slot.annualYieldKwh.toLocaleString()} kWh
                          </strong>{' '}
                          • Shading Loss:{' '}
                          <strong className="font-mono tabular-metric">
                            {slot.shadingLossPct}%
                          </strong>
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1 text-slate-500">Click Snapshot above to compare layouts.</p>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            {/* Rooftop Site Photo & Video Reference Studio */}
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ImagePlus className="h-4 w-4 text-[#FFC857]" />
                  <div>
                    <h2 className="font-display text-base font-bold text-forest-950">
                      Rooftop Photos &amp; Walkthrough Videos
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Upload actual terrace photos or walkthrough clips (JPG, PNG, WEBP, MP4, WEBM)
                      to reference obstructions &amp; dimensions while modeling in 3D.
                    </p>
                  </div>
                </div>
                <Select
                  aria-label="Media Reference Category"
                  value={mediaTag}
                  onChange={(e) =>
                    setMediaTag(e.target.value as RooftopSiteMediaItem['tag'])
                  }
                  className="w-48 text-xs"
                >
                  <option value="Main Terrace">Main Terrace</option>
                  <option value="Obstruction / Shade">Obstruction / Shade</option>
                  <option value="Inverter & Meter">Inverter &amp; Meter</option>
                  <option value="Walkthrough Video">Walkthrough Video</option>
                </Select>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  void handleMediaFiles(e.dataTransfer.files);
                }}
                className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition ${
                  dragActive
                    ? 'border-[#FFC857] bg-[#FFC857]/10'
                    : 'border-slate-200 bg-forest-50/35 hover:border-[#FFC857]/50'
                }`}
              >
                <div className="flex items-center gap-2 text-[#FFC857]">
                  <Upload className="h-5 w-5" />
                  <Video className="h-5 w-5" />
                </div>
                <p className="mt-2 text-xs font-semibold text-forest-950">
                  Drag &amp; drop rooftop photos or site videos here
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Up to 25 MB per file •{' '}
                  {user
                    ? 'Saved securely to your SolarConnect workspace'
                    : 'Instant studio preview (sign in to persist across devices)'}
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FFC857] px-3.5 py-2 text-xs font-bold text-[#0B0D11] transition hover:brightness-95">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploadingMedia ? 'Uploading Media...' : 'Upload Photos / Videos'}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    onChange={(e) => {
                      if (e.target.files) {
                        void handleMediaFiles(e.target.files);
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {siteMedia.length > 0 && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {siteMedia.map((item) => (
                    <div
                      key={item.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white text-xs shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewMedia(item)}
                        className="group relative flex h-32 w-full items-center justify-center overflow-hidden bg-slate-900"
                      >
                        {item.media_type === 'video' ? (
                          <>
                            {item.url ? (
                              <video
                                src={item.url}
                                muted
                                playsInline
                                className="h-full w-full object-cover opacity-80"
                              />
                            ) : (
                              <Film className="h-8 w-8 text-slate-400" />
                            )}
                            <span className="absolute flex h-9 w-9 items-center justify-center rounded-full bg-[#FFC857] text-[#0B0D11] shadow-md transition group-hover:scale-105">
                              <Play className="ml-0.5 h-4 w-4" />
                            </span>
                          </>
                        ) : item.url ? (
                          <img
                            src={item.url}
                            alt={item.name}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <Camera className="h-8 w-8 text-slate-400" />
                        )}
                        <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                          {item.media_type}
                        </span>
                      </button>
                      <div className="p-2.5">
                        <p className="truncate font-semibold text-forest-950" title={item.name}>
                          {item.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] tabular-metric text-slate-500">
                          {item.tag} • {item.size_kb} KB
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-1.5">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewMedia(item)}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-forest-900 hover:bg-forest-50"
                            >
                              Inspect
                            </button>
                            {item.media_type === 'photo' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPinnedPhotoId((cur) => (cur === item.id ? null : item.id))
                                }
                                className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                                  pinnedPhotoId === item.id
                                    ? 'bg-[#FFC857] text-[#0B0D11]'
                                    : 'border border-slate-200 text-slate-600 hover:bg-forest-50'
                                }`}
                              >
                                {pinnedPhotoId === item.id ? 'Pinned' : 'Pin to 3D'}
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() => handleRemoveMedia(item.id)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Right Controls Inspector */}
          <div className="space-y-5 lg:col-span-4">
            <Card>
              <h2 className="font-display text-lg font-bold text-forest-950">Roof &amp; Array Controls</h2>

              <div className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Design Name</label>
                  <Input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1.5"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Length (<span className="font-mono tabular-metric">{roofLengthM}m</span>)
                    </label>
                    <input
                      type="range"
                      min={6}
                      max={22}
                      step={1}
                      value={roofLengthM}
                      onChange={(e) => setRoofLengthM(Number(e.target.value))}
                      className="mt-1 w-full accent-forest-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Width (<span className="font-mono tabular-metric">{roofWidthM}m</span>)
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={18}
                      step={1}
                      value={roofWidthM}
                      onChange={(e) => setRoofWidthM(Number(e.target.value))}
                      className="mt-1 w-full accent-forest-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Roof Type</label>
                    <Select
                      value={roofType}
                      onChange={(e) => setRoofType(e.target.value as RoofType)}
                      className="mt-1.5 text-xs"
                    >
                      <option value="flat_rcc">Flat RCC Terrace</option>
                      <option value="sloped_metal">Sloped Metal</option>
                      <option value="tiled">Tiled Roof</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Panel Wp</label>
                    <Select
                      value={panelWattageWp}
                      onChange={(e) => setPanelWattageWp(Number(e.target.value))}
                      className="mt-1.5 text-xs font-mono tabular-metric"
                    >
                      <option value={540}>540 Wp</option>
                      <option value={550}>550 Wp</option>
                      <option value={450}>450 Wp</option>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Tilt (<span className="font-mono tabular-metric">{tiltDeg}°</span>)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={35}
                      step={1}
                      value={tiltDeg}
                      onChange={(e) => setTiltDeg(Number(e.target.value))}
                      className="mt-1 w-full accent-forest-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Azimuth (<span className="font-mono tabular-metric">{azimuthDeg}°</span>)
                    </label>
                    <input
                      type="range"
                      min={90}
                      max={270}
                      step={5}
                      value={azimuthDeg}
                      onChange={(e) => setAzimuthDeg(Number(e.target.value))}
                      className="mt-1 w-full accent-forest-900"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Sun Time of Day</span>
                    <span className="font-mono tabular-metric">{sunHour.toFixed(1)}:00 hrs</span>
                  </div>
                  <input
                    type="range"
                    min={6.5}
                    max={17.5}
                    step={0.5}
                    value={sunHour}
                    onChange={(e) => setSunHour(Number(e.target.value))}
                    className="mt-1 w-full accent-amber-500"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Tank X ({obstructionX}m)
                    </label>
                    <input
                      type="range"
                      min={-roofLengthM / 2 + 1.5}
                      max={roofLengthM / 2 - 1.5}
                      step={0.4}
                      value={obstructionX}
                      onChange={(e) => setObstructionX(Number(e.target.value))}
                      className="mt-1 w-full accent-forest-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Tank Z ({obstructionZ}m)
                    </label>
                    <input
                      type="range"
                      min={-roofWidthM / 2 + 1.5}
                      max={roofWidthM / 2 - 1.5}
                      step={0.4}
                      value={obstructionZ}
                      onChange={(e) => setObstructionZ(Number(e.target.value))}
                      className="mt-1 w-full accent-forest-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Height ({obstructionHeightM}m)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.2}
                      value={obstructionHeightM}
                      onChange={(e) => setObstructionHeightM(Number(e.target.value))}
                      className="mt-1 w-full accent-forest-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={handleAutoFill}>
                    Auto-Fill Grid
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPanels([]);
                      setFeedback('Cleared all panels.');
                    }}
                  >
                    Clear Roof
                  </Button>
                </div>

                <Button className="w-full" onClick={handleSaveDesign} disabled={saving}>
                  <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save 3D Layout'}
                </Button>
              </div>
            </Card>

            {savedDesigns.length > 0 && (
              <Card>
                <h3 className="font-display text-sm font-bold text-forest-950">Saved Roof Layouts</h3>
                <div className="mt-3 divide-y divide-slate-100">
                  {savedDesigns.slice(0, 5).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setTitle(d.title);
                        setRoofLengthM(d.roof_length_m);
                        setRoofWidthM(d.roof_width_m);
                        setRoofType(d.roof_type);
                        setPanelWattageWp(d.panel_wattage_wp);
                        setTiltDeg(d.tilt_deg);
                        setAzimuthDeg(d.azimuth_deg);
                        setSunHour(d.sun_hour);
                        setObstructionX(d.obstruction_x);
                        setObstructionZ(d.obstruction_z);
                        setObstructionHeightM(d.obstruction_height_m);
                        setPanels(d.panels);
                      }}
                      className="flex w-full items-center justify-between py-2 text-left text-xs hover:bg-forest-50/60"
                    >
                      <span className="font-semibold text-forest-900">{d.title}</span>
                      <span className="text-slate-500">
                        {d.system_kw} kW ({d.panel_count}p)
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Site Media Preview Lightbox */}
      <AnimatePresence>
      {previewMedia && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-3xl shadow-elevated">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <Badge tone="solar">{previewMedia.tag}</Badge>
                <h2 className="mt-1.5 font-display text-lg font-bold text-forest-950">
                  {previewMedia.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close media preview"
                onClick={() => setPreviewMedia(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-forest-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 overflow-hidden rounded-xl bg-black">
              {previewMedia.media_type === 'video' ? (
                <video
                  src={previewMedia.url}
                  controls
                  playsInline
                  autoPlay
                  className="max-h-[65vh] w-full object-contain"
                />
              ) : (
                <img
                  src={previewMedia.url}
                  alt={previewMedia.name}
                  className="max-h-[65vh] w-full object-contain"
                />
              )}
            </div>
          </Card>
        </motion.div>
      )}
      </AnimatePresence>

      <Footer />
    </div>
  );
};

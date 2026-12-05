import React, { Component, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Calculator,
  Camera,
  CopyCheck,
  Download,
  Layers,
  MousePointerClick,
  RotateCw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, Input, Select, StatCard } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { rooftopApi } from '../services/rooftopApi';
import {
  SolarRoofScene,
  type CameraPreset,
  type PlacementMode,
  type ViewMode,
} from '../three/SolarRoofScene';
import type { PlacedPanel, RoofType, SolarDesign } from '../types/rooftop';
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

      <Footer />
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent } from '@react-three/fiber';
import { Grid, Line, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { PlacedPanel, RoofType } from '../types/rooftop';
import {
  canPlacePanel,
  computeSunVector,
  OBSTRUCTION_HALF_SIZE_M,
  PANEL_HEIGHT_M,
  PANEL_WIDTH_M,
} from '../utils/roofPlacement';

export type PlacementMode = 'place' | 'rotate' | 'remove';
export type ViewMode = 'roof' | 'installation';
export type CameraPreset = 'isometric' | 'top' | 'side';

interface SolarRoofSceneProps {
  roofLengthM: number;
  roofWidthM: number;
  roofType: RoofType;
  tiltDeg: number;
  azimuthDeg: number;
  sunHour: number;
  obstructionX: number;
  obstructionZ: number;
  obstructionHeightM: number;
  panels: PlacedPanel[];
  placementMode: PlacementMode;
  viewMode: ViewMode;
  cameraPreset: CameraPreset;
  onAddPanel: (x: number, z: number) => void;
  onRotatePanel: (id: string) => void;
  onRemovePanel: (id: string) => void;
}

const HOUSE_HEIGHT = 3.2;

const SolarPanelMesh: React.FC<{
  panel: PlacedPanel;
  roofY: number;
  tiltDeg: number;
  azimuthDeg: number;
  placementMode: PlacementMode;
  onRotate: (id: string) => void;
  onRemove: (id: string) => void;
}> = ({ panel, roofY, tiltDeg, azimuthDeg, placementMode, onRotate, onRemove }) => {
  const [hovered, setHovered] = useState(false);
  const tiltRad = (tiltDeg * Math.PI) / 180;
  const yawRad = ((azimuthDeg - 180) * Math.PI) / 180 + (panel.rotated ? Math.PI / 2 : 0);
  const elevationOffset = (Math.sin(tiltRad) * PANEL_HEIGHT_M) / 2 + 0.14;

  return (
    <group
      position={[panel.x, roofY + elevationOffset, panel.z]}
      rotation={[0, yawRad, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (placementMode === 'remove') onRemove(panel.id);
        if (placementMode === 'rotate') onRotate(panel.id);
      }}
    >
      {/* Aluminum mounting struts */}
      <mesh position={[-0.36, -elevationOffset / 2, 0]} castShadow>
        <boxGeometry args={[0.06, elevationOffset, 0.06]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0.36, -elevationOffset / 2, 0]} castShadow>
        <boxGeometry args={[0.06, elevationOffset, 0.06]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Tilted PV module */}
      <group rotation={[tiltRad, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[PANEL_WIDTH_M, 0.05, PANEL_HEIGHT_M]} />
          <meshStandardMaterial
            color={hovered && placementMode === 'remove' ? '#e11d48' : '#cbd5e1'}
            metalness={0.7}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.028, 0]} castShadow>
          <boxGeometry args={[PANEL_WIDTH_M - 0.06, 0.012, PANEL_HEIGHT_M - 0.06]} />
          <meshStandardMaterial
            color={hovered ? '#1e40af' : '#0f2942'}
            metalness={0.45}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  );
};

const SceneContents: React.FC<SolarRoofSceneProps> = (props) => {
  const {
    roofLengthM,
    roofWidthM,
    roofType,
    tiltDeg,
    azimuthDeg,
    sunHour,
    obstructionX,
    obstructionZ,
    obstructionHeightM,
    panels,
    placementMode,
    viewMode,
    cameraPreset,
    onAddPanel,
    onRotatePanel,
    onRemovePanel,
  } = props;

  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [hoverPoint, setHoverPoint] = useState<[number, number] | null>(null);

  const roofY = HOUSE_HEIGHT + 0.15;
  const sunPos = useMemo(() => computeSunVector(sunHour), [sunHour]);

  const ghostValid = useMemo(() => {
    if (!hoverPoint || placementMode !== 'place') return false;
    return canPlacePanel(
      { x: hoverPoint[0], z: hoverPoint[1], rotated: false },
      panels,
      roofLengthM,
      roofWidthM,
      obstructionX,
      obstructionZ,
      obstructionHeightM,
    ).valid;
  }, [
    hoverPoint,
    placementMode,
    panels,
    roofLengthM,
    roofWidthM,
    obstructionX,
    obstructionZ,
    obstructionHeightM,
  ]);

  // Apply camera presets smoothly when preset changes
  React.useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const cam = ctrl.object as THREE.PerspectiveCamera;
    if (cameraPreset === 'top') {
      cam.position.set(0.01, Math.max(roofLengthM, roofWidthM) * 1.45, 0.01);
    } else if (cameraPreset === 'side') {
      cam.position.set(roofLengthM * 1.15, 5.2, 0);
    } else {
      cam.position.set(roofLengthM * 0.95, 11.5, roofWidthM * 1.25);
    }
    ctrl.target.set(0, HOUSE_HEIGHT * 0.8, 0);
    ctrl.update();
  }, [cameraPreset, roofLengthM, roofWidthM]);

  const handleRoofPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (placementMode !== 'place') {
      setHoverPoint(null);
      return;
    }
    e.stopPropagation();
    const x = Number((Math.round(e.point.x * 4) / 4).toFixed(2));
    const z = Number((Math.round(e.point.z * 4) / 4).toFixed(2));
    setHoverPoint([x, z]);
  };

  const handleRoofClick = (e: ThreeEvent<MouseEvent>) => {
    if (placementMode !== 'place') return;
    e.stopPropagation();
    const x = Number((Math.round(e.point.x * 4) / 4).toFixed(2));
    const z = Number((Math.round(e.point.z * 4) / 4).toFixed(2));
    onAddPanel(x, z);
  };

  const inverterX = roofLengthM / 2 + 0.14;

  return (
    <>
      <color attach="background" args={['#eef6f2']} />
      <ambientLight intensity={0.55} />
      <directionalLight
        position={sunPos}
        intensity={1.65}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />

      {/* Sun Sphere Indicator */}
      <mesh position={sunPos}>
        <sphereGeometry args={[0.75, 24, 24]} />
        <meshBasicMaterial color="#facc15" />
      </mesh>

      {/* Ground Yard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[52, 52]} />
        <meshStandardMaterial color="#d9ebe1" roughness={0.95} />
      </mesh>
      <Grid
        position={[0, 0.005, 0]}
        args={[40, 40]}
        cellColor="#b7d4c6"
        sectionColor="#8bb7a3"
        fadeDistance={36}
      />

      {/* Main House Volume */}
      <mesh position={[0, HOUSE_HEIGHT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[roofLengthM, HOUSE_HEIGHT, roofWidthM]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.85} />
      </mesh>

      {/* Architectural Front Windows & Door */}
      <mesh position={[-roofLengthM * 0.25, 1.55, roofWidthM / 2 + 0.03]}>
        <boxGeometry args={[1.6, 1.15, 0.05]} />
        <meshStandardMaterial color="#0f4336" metalness={0.3} roughness={0.2} />
      </mesh>
      <mesh position={[roofLengthM * 0.25, 1.55, roofWidthM / 2 + 0.03]}>
        <boxGeometry args={[1.6, 1.15, 0.05]} />
        <meshStandardMaterial color="#0f4336" metalness={0.3} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.1, roofWidthM / 2 + 0.04]}>
        <boxGeometry args={[1.15, 2.2, 0.06]} />
        <meshStandardMaterial color="#145142" />
      </mesh>

      {/* Roof Slab (clickable for panel placement) */}
      <mesh
        position={[0, HOUSE_HEIGHT + 0.07, 0]}
        receiveShadow
        onPointerMove={handleRoofPointerMove}
        onPointerOut={() => setHoverPoint(null)}
        onClick={handleRoofClick}
      >
        <boxGeometry args={[roofLengthM + 0.2, 0.14, roofWidthM + 0.2]} />
        <meshStandardMaterial
          color={
            roofType === 'flat_rcc'
              ? '#e2e8f0'
              : roofType === 'sloped_metal'
                ? '#94a3b8'
                : '#b45309'
          }
          roughness={0.8}
        />
      </mesh>

      {/* Parapet Walls for Flat RCC Roof */}
      {roofType === 'flat_rcc' && (
        <group position={[0, roofY + 0.22, 0]}>
          <mesh position={[0, 0, -roofWidthM / 2]} castShadow receiveShadow>
            <boxGeometry args={[roofLengthM + 0.2, 0.45, 0.16]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
          <mesh position={[0, 0, roofWidthM / 2]} castShadow receiveShadow>
            <boxGeometry args={[roofLengthM + 0.2, 0.45, 0.16]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
          <mesh position={[-roofLengthM / 2, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.45, roofWidthM + 0.2]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
          <mesh position={[roofLengthM / 2, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.45, roofWidthM + 0.2]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
        </group>
      )}

      {/* Roof Water Tank / Obstruction */}
      {obstructionHeightM > 0.2 && (
        <group position={[obstructionX, roofY + obstructionHeightM / 2, obstructionZ]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry
              args={[OBSTRUCTION_HALF_SIZE_M, OBSTRUCTION_HALF_SIZE_M, obstructionHeightM, 20]}
            />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          <mesh position={[0, obstructionHeightM / 2 + 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.6, 0.78, 0.12, 20]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
      )}

      {/* Ghost Preview Panel while Placing */}
      {placementMode === 'place' && hoverPoint && (
        <mesh position={[hoverPoint[0], roofY + 0.18, hoverPoint[1]]}>
          <boxGeometry args={[PANEL_WIDTH_M, 0.05, PANEL_HEIGHT_M]} />
          <meshBasicMaterial
            color={ghostValid ? '#84cc16' : '#f43f5e'}
            transparent
            opacity={0.55}
          />
        </mesh>
      )}

      {/* Placed Solar Panels */}
      {panels.map((panel) => (
        <SolarPanelMesh
          key={panel.id}
          panel={panel}
          roofY={roofY}
          tiltDeg={tiltDeg}
          azimuthDeg={azimuthDeg}
          placementMode={placementMode}
          onRotate={onRotatePanel}
          onRemove={onRemovePanel}
        />
      ))}

      {/* Electrical Installation View: String Inverter, ACDB/DCDB & DC Conduit */}
      {viewMode === 'installation' && (
        <group>
          {/* String Inverter */}
          <mesh position={[inverterX, 1.85, 0.6]} castShadow>
            <boxGeometry args={[0.22, 0.72, 0.52]} />
            <meshStandardMaterial color="#0d3b2e" metalness={0.3} roughness={0.4} />
          </mesh>
          {/* Status LED */}
          <mesh position={[inverterX + 0.12, 2.05, 0.6]}>
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshBasicMaterial color="#a3e635" />
          </mesh>
          {/* DCDB & ACDB Boxes */}
          <mesh position={[inverterX, 1.85, -0.25]} castShadow>
            <boxGeometry args={[0.16, 0.38, 0.34]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          <mesh position={[inverterX, 1.2, -0.25]} castShadow>
            <boxGeometry args={[0.16, 0.36, 0.34]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
          {/* DC Conduit Path from Roof Array to Inverter */}
          <Line
            points={[
              [0, roofY + 0.12, 0],
              [inverterX + 0.05, roofY + 0.12, 0.6],
              [inverterX + 0.05, 2.2, 0.6],
            ]}
            color="#84cc16"
            lineWidth={3}
          />
        </group>
      )}

      <OrbitControls ref={controlsRef} maxPolarAngle={Math.PI / 2.05} minDistance={5} maxDistance={40} />
    </>
  );
};

export const SolarRoofScene: React.FC<SolarRoofSceneProps> = (props) => (
  <div className="h-[520px] w-full overflow-hidden rounded-2xl border border-forest-900/15 bg-forest-50">
    <Canvas shadows camera={{ position: [11, 11.5, 12], fov: 45 }}>
      <SceneContents {...props} />
    </Canvas>
  </div>
);

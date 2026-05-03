import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  RoundedBox,
  Sparkles,
  AccumulativeShadows,
  RandomizedLight,
  MeshTransmissionMaterial,
} from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import { easing } from "maath";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Board, Player } from "@/game/engine";
import type { Status } from "@/game/useGame";

const X_COLOR = new THREE.Color("#8b93ff");
const O_COLOR = new THREE.Color("#73ffb8");
const X_EMISSIVE = new THREE.Color("#4f46e5");
const O_EMISSIVE = new THREE.Color("#1fd396");
const PLINTH_COLOR = new THREE.Color("#08081c");
const CELL_COLOR = new THREE.Color("#0f1136");
const RIM_IDLE = new THREE.Color("#3946a8");

const CELL_SIZE = 1.1;
const CELL_GAP = 0.14;
const STEP = CELL_SIZE + CELL_GAP;
const CELL_HEIGHT = 0.22;

function cellPosition(idx: number): [number, number, number] {
  const col = idx % 3;
  const row = Math.floor(idx / 3);
  return [(col - 1) * STEP, 0, (row - 1) * STEP];
}

// easeOutBack — overshoot landing
function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
function easeOutCubic(t: number): number { return 1 - Math.pow(1 - t, 3); }

function PieceX() {
  return (
    <group>
      <RoundedBox args={[0.82, 0.16, 0.16]} radius={0.06} smoothness={6} rotation={[0, 0, Math.PI / 4]} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={X_COLOR}
          emissive={X_EMISSIVE}
          emissiveIntensity={1.4}
          metalness={0.55}
          roughness={0.18}
          clearcoat={1}
          clearcoatRoughness={0.1}
          toneMapped={false}
        />
      </RoundedBox>
      <RoundedBox args={[0.82, 0.16, 0.16]} radius={0.06} smoothness={6} rotation={[0, 0, -Math.PI / 4]} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={X_COLOR}
          emissive={X_EMISSIVE}
          emissiveIntensity={1.4}
          metalness={0.55}
          roughness={0.18}
          clearcoat={1}
          clearcoatRoughness={0.1}
          toneMapped={false}
        />
      </RoundedBox>
    </group>
  );
}

function PieceO() {
  return (
    <mesh castShadow receiveShadow rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.36, 0.11, 32, 96]} />
      <meshPhysicalMaterial
        color={O_COLOR}
        emissive={O_EMISSIVE}
        emissiveIntensity={1.4}
        metalness={0.6}
        roughness={0.15}
        clearcoat={1}
        clearcoatRoughness={0.08}
        toneMapped={false}
      />
    </mesh>
  );
}

function Shockwave({ trigger }: { trigger: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const start = useRef<number | null>(null);
  useEffect(() => { start.current = null; }, [trigger]);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (!trigger) { ref.current.visible = false; return; }
    if (start.current === null) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    const dur = 0.85;
    if (t > dur) { ref.current.visible = false; return; }
    ref.current.visible = true;
    const k = t / dur;
    const s = 0.25 + easeOutCubic(k) * 1.6;
    ref.current.scale.set(s, s, s);
    (ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, CELL_HEIGHT / 2 + 0.005, 0]} visible={false}>
      <ringGeometry args={[0.32, 0.42, 64]} />
      <meshBasicMaterial color="#aab7ff" transparent opacity={0} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

interface CellProps {
  idx: number;
  value: Player | null;
  isWinning: boolean;
  canPlay: boolean;
  onPlay: () => void;
}

function Cell({ idx, value, isWinning, canPlay, onPlay }: CellProps) {
  const pos = useMemo(() => cellPosition(idx), [idx]);
  const groupRef = useRef<THREE.Group>(null);
  const pieceRef = useRef<THREE.Group>(null);
  const rimRef = useRef<THREE.Mesh>(null);
  const cellMeshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const placedAt = useRef<number | null>(null);
  const [shockTrigger, setShockTrigger] = useState(0);

  useEffect(() => {
    if (value && placedAt.current === null) {
      placedAt.current = performance.now();
      setShockTrigger(prev => prev + 1);
    }
    if (!value) placedAt.current = null;
  }, [value]);

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;

    // Hover lift
    const wantLift = hovered && canPlay && !value ? 0.09 : 0;
    easing.damp(g.position, "y", wantLift, 0.15, delta);

    // Winning cell pulse
    const targetScale = isWinning ? 1 + Math.sin(state.clock.elapsedTime * 6) * 0.04 : 1;
    easing.damp3(g.scale, [targetScale, targetScale, targetScale], 0.12, delta);

    // Drop-in animation
    if (value && pieceRef.current && placedAt.current !== null) {
      const elapsed = (performance.now() - placedAt.current) / 1000;
      const dur = 0.75;
      const k = Math.min(1, elapsed / dur);
      const eased = easeOutBack(k);
      // fall from 2.6 -> resting 0.32 above board
      const rest = 0.32;
      const fallY = (1 - eased) * 2.6 + rest;
      pieceRef.current.position.y = fallY;
      // X spins around Y, O tilts and spins
      if (value === "X") {
        pieceRef.current.rotation.y = (1 - k) * Math.PI * 1.5;
        pieceRef.current.rotation.x = (1 - k) * 0.3;
      } else {
        pieceRef.current.rotation.y = (1 - k) * Math.PI * 2;
        pieceRef.current.rotation.z = (1 - k) * 0.5;
      }
      const s = 0.6 + easeOutCubic(k) * 0.4;
      pieceRef.current.scale.setScalar(s);

      // After landing, gentle hover float
      if (k >= 1) {
        const t = state.clock.elapsedTime;
        pieceRef.current.position.y = rest + Math.sin(t * 1.5 + idx) * 0.025;
        if (value === "O") pieceRef.current.rotation.y += delta * 0.4;
      }
    }

    // Cell rim glow lerp
    if (rimRef.current) {
      const mat = rimRef.current.material as THREE.MeshBasicMaterial;
      const targetOpacity = isWinning ? 1 : value ? 0.85 : (hovered && canPlay) ? 0.7 : 0.18;
      mat.opacity += (targetOpacity - mat.opacity) * Math.min(1, delta * 8);
    }

    // Cell emissive intensity lerp
    if (cellMeshRef.current) {
      const mat = cellMeshRef.current.material as THREE.MeshPhysicalMaterial;
      const target = isWinning ? 0.9 : (hovered && canPlay && !value) ? 0.45 : 0.08;
      mat.emissiveIntensity += (target - mat.emissiveIntensity) * Math.min(1, delta * 6);
      const targetColor = isWinning
        ? (value === "X" ? X_EMISSIVE : O_EMISSIVE)
        : RIM_IDLE;
      (mat.emissive as THREE.Color).lerp(targetColor, Math.min(1, delta * 6));
    }
  });

  const rimColor = value === "X" ? X_COLOR : value === "O" ? O_COLOR : RIM_IDLE;

  return (
    <group ref={groupRef} position={pos}>
      <RoundedBox
        ref={cellMeshRef as any}
        args={[CELL_SIZE, CELL_HEIGHT, CELL_SIZE]}
        radius={0.08}
        smoothness={6}
        castShadow
        receiveShadow
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = canPlay && !value ? "pointer" : "default"; }}
        onPointerOut={(e) => { e.stopPropagation(); setHovered(false); document.body.style.cursor = "default"; }}
        onClick={(e) => { e.stopPropagation(); if (canPlay && !value) onPlay(); }}
      >
        <meshPhysicalMaterial
          color={CELL_COLOR}
          emissive={RIM_IDLE}
          emissiveIntensity={0.08}
          metalness={0.7}
          roughness={0.3}
          clearcoat={0.9}
          clearcoatRoughness={0.15}
        />
      </RoundedBox>

      {/* Rim ring on top of cell */}
      <mesh ref={rimRef} position={[0, CELL_HEIGHT / 2 + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[CELL_SIZE * 0.42, CELL_SIZE * 0.47, 64]} />
        <meshBasicMaterial color={rimColor} transparent opacity={0.18} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>

      {value && (
        <group ref={pieceRef} position={[0, 0.32, 0]}>
          {value === "X" ? <PieceX /> : <PieceO />}
        </group>
      )}

      <Shockwave trigger={value ? shockTrigger : 0} />
    </group>
  );
}

function WinBeam({ status }: { status: Status }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const start = useRef<number | null>(null);

  useEffect(() => { start.current = null; }, [status]);

  const data = useMemo(() => {
    if (status.kind !== "win") return null;
    const [a, , c] = status.line;
    const pa = cellPosition(a);
    const pc = cellPosition(c);
    const start = new THREE.Vector3(pa[0], 0.42, pa[2]);
    const end = new THREE.Vector3(pc[0], 0.42, pc[2]);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const length = start.distanceTo(end) + 0.5;
    const dir = end.clone().sub(start).normalize();
    const angle = Math.atan2(dir.x, dir.z);
    const color = status.winner === "X" ? X_COLOR : O_COLOR;
    return { mid, length, angle, color };
  }, [status]);

  useFrame(({ clock }) => {
    if (!data || !meshRef.current || !haloRef.current) return;
    if (start.current === null) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    const grow = Math.min(1, t / 0.45);
    const eased = easeOutCubic(grow);
    meshRef.current.scale.set(1, eased, 1);
    haloRef.current.scale.set(1, eased, 1);
    const pulse = 1 + Math.sin(clock.elapsedTime * 8) * 0.1;
    (haloRef.current.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.15 * pulse;
  });

  if (!data) return null;
  return (
    <group position={data.mid} rotation={[0, data.angle, 0]}>
      <mesh ref={meshRef} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, data.length, 24]} />
        <meshBasicMaterial color={data.color} toneMapped={false} />
      </mesh>
      <mesh ref={haloRef} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.22, 0.22, data.length, 24]} />
        <meshBasicMaterial color={data.color} transparent opacity={0.25} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Particles({ status }: { status: Status }) {
  const ref = useRef<THREE.Points>(null);
  const start = useRef<number | null>(null);

  const data = useMemo(() => {
    if (status.kind !== "win") return null;
    const perCell = 90;
    const count = perCell * 3;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    status.line.forEach((cellIdx, ci) => {
      const [x, , z] = cellPosition(cellIdx);
      for (let j = 0; j < perCell; j++) {
        const k = (ci * perCell + j) * 3;
        positions[k] = x;
        positions[k + 1] = 0.45;
        positions[k + 2] = z;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.55;
        const speed = 1.8 + Math.random() * 2.6;
        velocities[k] = Math.cos(theta) * Math.sin(phi) * speed;
        velocities[k + 1] = Math.cos(phi) * speed * 1.4 + 1.2;
        velocities[k + 2] = Math.sin(theta) * Math.sin(phi) * speed;
      }
    });
    return { positions: positions.slice(), basePositions: positions, velocities, count };
  }, [status]);

  useEffect(() => { start.current = null; }, [status]);

  useFrame(({ clock }) => {
    if (!ref.current || !data) return;
    if (start.current === null) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    const dur = 1.8;
    const geom = ref.current.geometry as THREE.BufferGeometry;
    const posAttr = geom.getAttribute("position") as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < data.count; i++) {
      const k = i * 3;
      arr[k] = data.basePositions[k] + data.velocities[k] * t;
      arr[k + 1] = data.basePositions[k + 1] + data.velocities[k + 1] * t - 0.5 * 6 * t * t;
      arr[k + 2] = data.basePositions[k + 2] + data.velocities[k + 2] * t;
    }
    posAttr.needsUpdate = true;
    const mat = ref.current.material as THREE.PointsMaterial;
    mat.opacity = Math.max(0, 1 - t / dur);
    ref.current.visible = t < dur;
  });

  if (!data || status.kind !== "win") return null;
  const color = status.winner === "X" ? X_COLOR : O_COLOR;
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={data.count} array={data.positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.07} sizeAttenuation transparent opacity={1} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

function CameraRig({ status, lastMoveTs }: { status: Status; lastMoveTs: number }) {
  const { camera, pointer } = useThree();
  const idleAngle = useRef(0);
  const winAngle = useRef(0);
  const dolly = useRef(0);
  const target = useRef(new THREE.Vector3(0, 0, 0));
  const desired = useRef(new THREE.Vector3());

  useFrame((_, delta) => {
    const now = performance.now();
    const sinceMove = (now - lastMoveTs) / 1000;
    const dollyTarget = sinceMove < 0.6 ? 1 : 0;
    dolly.current += (dollyTarget - dolly.current) * Math.min(1, delta * 4);

    if (status.kind === "win") {
      winAngle.current += delta * 0.7;
      const r = 5.0;
      desired.current.set(Math.sin(winAngle.current) * r, 2.6, Math.cos(winAngle.current) * r);
    } else if (status.kind === "draw") {
      idleAngle.current += delta * 0.05;
      const r = 5.6;
      desired.current.set(Math.sin(idleAngle.current) * r, 4.4, Math.cos(idleAngle.current) * r);
      // slight shake
      desired.current.x += (Math.random() - 0.5) * 0.04;
      desired.current.y += (Math.random() - 0.5) * 0.04;
    } else {
      idleAngle.current += delta * 0.08;
      const baseR = 5.6 - dolly.current * 0.7;
      const baseY = 4.4 - dolly.current * 0.4;
      // mouse parallax
      const px = pointer.x * 0.4;
      const py = pointer.y * 0.25;
      desired.current.set(Math.sin(idleAngle.current + px) * baseR, baseY - py, Math.cos(idleAngle.current + px) * baseR);
    }

    easing.damp3(camera.position, [desired.current.x, desired.current.y, desired.current.z], 0.35, delta);
    camera.lookAt(target.current);
  });
  return null;
}

function Plinth({ status }: { status: Status }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }, delta) => {
    if (!ref.current) return;
    if (status.kind === "win") {
      const p = 1 + Math.sin(clock.elapsedTime * 4) * 0.015;
      easing.damp3(ref.current.scale, [p, 1, p], 0.1, delta);
    } else if (status.kind === "draw") {
      ref.current.position.x = Math.sin(clock.elapsedTime * 32) * 0.025;
    } else {
      easing.damp3(ref.current.scale, [1, 1, 1], 0.15, delta);
      easing.damp(ref.current.position, "x", 0, 0.15, delta);
    }
  });

  const size = STEP * 3 + 0.5;
  return (
    <group ref={ref}>
      {/* Main plinth */}
      <RoundedBox args={[size, 0.28, size]} radius={0.08} smoothness={6} position={[0, -0.25, 0]} receiveShadow castShadow>
        <meshPhysicalMaterial color={PLINTH_COLOR} metalness={0.85} roughness={0.35} clearcoat={1} clearcoatRoughness={0.2} />
      </RoundedBox>
      {/* Inset glow trench */}
      <mesh position={[0, -0.108, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[size * 0.49, size * 0.51, 4]} />
        <meshBasicMaterial color="#5b6cff" toneMapped={false} transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

function Floor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 0]} receiveShadow>
      <planeGeometry args={[40, 40]} />
      <meshStandardMaterial color="#04041a" metalness={0.9} roughness={0.55} />
    </mesh>
  );
}

interface SceneProps {
  board: Board;
  status: Status;
  turn: Player;
  canPlay: (idx: number) => boolean;
  onPlay: (idx: number) => void;
  lastMoveTs: number;
}

export default function Scene({ board, status, canPlay, onPlay, lastMoveTs }: SceneProps) {
  const winSet = useMemo(() => new Set(status.kind === "win" ? status.line : []), [status]);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 4.4, 5.6], fov: 42 }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <color attach="background" args={["#04041a"]} />
      <fog attach="fog" args={["#04041a", 9, 22]} />

      <ambientLight intensity={0.25} />
      <directionalLight
        position={[5, 7, 4]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <pointLight position={[-3.5, 2, -3]} intensity={28} color={"#4f46e5"} distance={12} decay={2} />
      <pointLight position={[3.5, 2, 3]} intensity={24} color={"#73ffb8"} distance={12} decay={2} />

      {/* Studio lightformers via Environment */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 1, 1]} color="#9aa5ff" />
        <Lightformer intensity={1.5} position={[-5, 1, 1]} scale={[3, 4, 1]} color="#4f46e5" />
        <Lightformer intensity={1.5} position={[5, 1, 1]} scale={[3, 4, 1]} color="#1fd396" />
        <Lightformer intensity={0.8} position={[0, -3, 5]} scale={[10, 4, 1]} color="#1a1f6b" />
      </Environment>

      <CameraRig status={status} lastMoveTs={lastMoveTs} />

      <group>
        <Plinth status={status} />
        {board.map((v, idx) => (
          <Cell
            key={idx}
            idx={idx}
            value={v}
            isWinning={winSet.has(idx)}
            canPlay={canPlay(idx)}
            onPlay={() => onPlay(idx)}
          />
        ))}
        <WinBeam status={status} />
        <Particles status={status} />
      </group>

      {/* Ambient atmospheric sparkles */}
      <Sparkles count={60} scale={[10, 4, 10]} size={2} speed={0.3} opacity={0.5} color="#7c83ff" />

      <Floor />
      <ContactShadows position={[0, -0.39, 0]} opacity={0.6} scale={12} blur={2.6} far={5} resolution={1024} />

      <EffectComposer multisampling={0}>
        <Bloom intensity={1.1} luminanceThreshold={0.25} luminanceSmoothing={0.85} mipmapBlur />
        <Vignette eskil={false} offset={0.18} darkness={0.9} />
      </EffectComposer>
    </Canvas>
  );
}

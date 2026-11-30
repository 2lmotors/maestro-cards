import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { OrbitControls, Sparkles, Stars, Text } from '@react-three/drei';
import * as THREE from 'three';
import { type MaestroCard } from '../data/cards';
import { type FieldCard } from '../engine/gameRules';
import { HoloCard3D } from './HoloCard3D';
import { CosmicPhenomena3D } from './CosmicPhenomena3D';

function CameraRig({ mode }: { mode: 'arena' | 'inspect' }) {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const isMobile = size.width < 768;
    // Sur smartphone (portrait ou écran étroit), reculer la caméra pour que l'arène et les cartes en main soient 100% visibles
    const zoomFactor = aspect < 1.1 ? Math.min(2.15, 1.52 / Math.max(0.46, aspect)) : 1.0;

    if (mode === 'arena') {
      const posY = 5.2 * (aspect < 1.1 ? 1.0 + (zoomFactor - 1) * 0.72 : 1.0);
      const posZ = 7.6 * zoomFactor;
      const lookY = aspect < 1.1 ? 0.35 : 0;
      camera.position.set(0, posY, posZ);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, lookY, 0);
      if ('fov' in camera) {
        (camera as THREE.PerspectiveCamera).fov = isMobile ? (aspect < 0.75 ? 55 : 52) : 50;
      }
      camera.updateProjectionMatrix();
    } else {
      const inspectZ = 7.2 * (aspect < 1.0 ? Math.min(1.85, 1.35 / Math.max(0.48, aspect)) : 1.0);
      camera.position.set(0, 1.0, inspectZ);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 1.0, 1.8);
      camera.updateProjectionMatrix();
    }
  }, [mode, camera, size.width, size.height]);

  return null;
}

export interface ArenaBurst {
  id: number;
  color: string;
  position: [number, number, number];
}

export interface AbsorptionVfx {
  id: number;
  from: [number, number, number];
  to: [number, number, number];
  color: string;
}

interface CosmicArena3DProps {
  mode: 'arena' | 'inspect';
  phase:
    | 'coin_toss'
    | 'initial_draw'
    | 'setup'
    | 'draw'
    | 'play'
    | 'attack'
    | 'ai'
    | 'round_over'
    | 'gameover';
  playerHand: MaestroCard[];
  playerField: FieldCard[];
  aiField: FieldCard[];
  playerWonCards: MaestroCard[];
  aiWonCards: MaestroCard[];
  playerSorcerer: MaestroCard;
  aiSorcerer: MaestroCard;
  playerName: string;
  selectedHandIndex: number | null;
  selectedAttackerIndex: number | null;
  inspectedCard: MaestroCard;
  flashColor: string | null;
  bursts: ArenaBurst[];
  absorption: AbsorptionVfx | null;
  onDrawFromCenterDeck: () => void;
  onPlayCard: (index: number) => void;
  onSelectAttacker: (index: number) => void;
  onTargetAiCard: (index: number) => void;
  onOpenWonPile: () => void;
}

const ZONE_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ZONE_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uBaseColor;
  uniform vec3 uDustColor;
  uniform float uDirection;
  uniform float uIntensity;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 uv = vUv;

    // Bordure lumineuse brillante de l'arène
    float borderX = smoothstep(0.0, 0.035, uv.x) * smoothstep(1.0, 0.965, uv.x);
    float borderY = smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.92, uv.y);
    float edgeGlow = 1.0 - (borderX * borderY);

    // Défilement de poussière galactique (nuages + particules fines)
    vec2 flowUv1 = vec2(uv.x * 5.5 + uTime * 0.22 * uDirection, uv.y * 3.0 + sin(uTime * 0.4 + uv.x * 3.0) * 0.15);
    vec2 flowUv2 = vec2(uv.x * 11.0 - uTime * 0.35 * uDirection, uv.y * 6.0 + uTime * 0.12);
    float nebula = noise(flowUv1) * 0.65 + noise(flowUv2) * 0.35;

    // Étoiles / grains de poussière défilants
    vec2 starGrid = floor(vec2(uv.x * 65.0 + uTime * 3.2 * uDirection, uv.y * 28.0));
    vec2 starLocal = fract(vec2(uv.x * 65.0 + uTime * 3.2 * uDirection, uv.y * 28.0)) - 0.5;
    float starMask = step(0.955, hash(starGrid));
    float starDot = smoothstep(0.28, 0.0, length(starLocal)) * starMask;

    vec3 col = uBaseColor * (0.28 + edgeGlow * 0.95) * uIntensity;
    col += uDustColor * pow(nebula, 1.4) * 1.15;
    col += mix(uDustColor, vec3(1.0), 0.45) * starDot * 1.5;

    float alpha = clamp(0.32 + edgeGlow * 0.62 + nebula * 0.28 + starDot * 0.6, 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

function ScrollingArenaZone({
  position,
  baseColor,
  dustColor,
  direction,
  intensity,
}: {
  position: [number, number, number];
  baseColor: string;
  dustColor: string;
  direction: number;
  intensity: number;
}) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(baseColor) },
      uDustColor: { value: new THREE.Color(dustColor) },
      uDirection: { value: direction },
      uIntensity: { value: intensity },
    }),
    [baseColor, dustColor, direction, intensity]
  );

  useFrame((state) => {
    uniforms.uTime.value = state.clock.getElapsedTime();
    uniforms.uIntensity.value = intensity;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={position}>
      <planeGeometry args={[7.2, 2.0]} />
      <shaderMaterial
        vertexShader={ZONE_VERTEX_SHADER}
        fragmentShader={ZONE_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

function GalaxyBackdrop() {
  const galaxyTex = useLoader(THREE.TextureLoader, '/cards/voie lactée.jpg');

  return (
    <mesh
      position={[-0.25, -0.54, -1.7]}
      rotation={[-Math.PI / 2, 0, 0.08]}
      renderOrder={1}
      receiveShadow
    >
      <planeGeometry args={[28, 22]} />
      <meshBasicMaterial map={galaxyTex} transparent opacity={0.84} depthWrite={false} />
    </mesh>
  );
}

function ArenaRings({
  flashColor,
  phase,
}: {
  flashColor: string | null;
  phase: CosmicArena3DProps['phase'];
}) {
  const outerRing = useRef<THREE.Mesh>(null);
  const innerRing = useRef<THREE.Mesh>(null);
  const pulseLight = useRef<THREE.PointLight>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (outerRing.current) {
      outerRing.current.rotation.z = t * 0.08;
    }
    if (innerRing.current) {
      innerRing.current.rotation.z = -t * 0.14;
    }
    if (pulseLight.current) {
      pulseLight.current.intensity = THREE.MathUtils.lerp(
        pulseLight.current.intensity,
        flashColor ? 22 : 3.5,
        0.1
      );
      if (flashColor) {
        pulseLight.current.color.lerp(new THREE.Color(flashColor), 0.25);
      } else {
        pulseLight.current.color.lerp(new THREE.Color('#8b5cf6'), 0.05);
      }
    }
  });

  return (
    <group position={[0, -0.5, 0]}>
      <pointLight ref={pulseLight} position={[0, 3.5, 0]} distance={24} decay={1.4} />

      {/* Voile sombre très léger pour faire ressortir les arènes au-dessus de la carte de fond */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[5.4, 64]} />
        <meshStandardMaterial
          color="#060314"
          metalness={0.6}
          roughness={0.4}
          transparent
          opacity={0.22}
        />
      </mesh>

      {/* Anneau magique externe */}
      <mesh ref={outerRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[5.55, 5.75, 96]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.6} side={THREE.DoubleSide} />
      </mesh>

      {/* Anneau cosmique interne */}
      <mesh ref={innerRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[2.5, 2.62, 64]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>

      {/* Ligne médiane de duel */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -0.25]}>
        <planeGeometry args={[9.2, 0.06]} />
        <meshBasicMaterial color="#c084fc" transparent opacity={0.75} />
      </mesh>

      {/* ZONE TERRAIN ROUGE (IA) avec poussière galactique BLEUE défilante */}
      <ScrollingArenaZone
        position={[0, 0.04, -1.75]}
        baseColor="#ff2e63"
        dustColor="#38bdf8"
        direction={-1}
        intensity={phase === 'attack' ? 1.5 : 1.15}
      />
      <Text
        position={[0, 0.08, -2.95]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.24}
        color="#ff6b8b"
        anchorX="center"
      >
        TERRAIN IA (ROUGE)
      </Text>

      {/* ZONE TERRAIN BLEU (JOUEUR) avec poussière galactique ROUGE défilante */}
      <ScrollingArenaZone
        position={[0, 0.04, 1.05]}
        baseColor="#00d4ff"
        dustColor="#ff3b6b"
        direction={1}
        intensity={phase === 'attack' ? 1.55 : 1.2}
      />
      <Text
        position={[0, 0.08, -0.05]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.24}
        color="#38bdf8"
        anchorX="center"
      >
        VOTRE TERRAIN (BLEU)
      </Text>
    </group>
  );
}

function ParticleBurst({
  color,
  position,
}: {
  color: string;
  position: [number, number, number];
}) {
  const ref = useRef<THREE.Points>(null);

  const particles = useMemo(() => {
    const count = 110;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.6 + Math.random() * 4.4;
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.abs(Math.cos(phi)) * speed + 0.9;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }
    return { positions, velocities, count };
  }, []);

  useFrame((_, delta) => {
    if (!ref.current) return;
    const posAttr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < particles.count; i++) {
      posAttr.setXYZ(
        i,
        posAttr.getX(i) + particles.velocities[i * 3] * delta,
        posAttr.getY(i) + particles.velocities[i * 3 + 1] * delta,
        posAttr.getZ(i) + particles.velocities[i * 3 + 2] * delta
      );
    }
    posAttr.needsUpdate = true;
    const mat = ref.current.material as THREE.PointsMaterial;
    mat.opacity = Math.max(0, mat.opacity - delta * 0.85);
  });

  return (
    <points ref={ref} position={position}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[particles.positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color={color}
        size={0.18}
        transparent
        opacity={1}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

function AbsorptionStream({ vfx }: { vfx: AbsorptionVfx }) {
  const ref = useRef<THREE.Points>(null);
  const progressRef = useRef(0);
  const count = 80;

  const { positions, offsets } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const off = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      off[i * 3] = (Math.random() - 0.5) * 0.9;
      off[i * 3 + 1] = (Math.random() - 0.5) * 0.9;
      off[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
    }
    return { positions: pos, offsets: off };
  }, []);

  useFrame((_, delta) => {
    if (!ref.current) return;
    progressRef.current = Math.min(1, progressRef.current + delta * 1.45);
    const t = progressRef.current;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const localT = Math.min(1, Math.max(0, t * 1.3 - (i / count) * 0.3));
      const ease = localT * localT;
      const spread = 1 - ease;
      const x = THREE.MathUtils.lerp(vfx.from[0] + offsets[i * 3] * spread, vfx.to[0], ease);
      const y = THREE.MathUtils.lerp(vfx.from[1] + offsets[i * 3 + 1] * spread, vfx.to[1], ease) + Math.sin(localT * Math.PI) * 0.6;
      const z = THREE.MathUtils.lerp(vfx.from[2] + offsets[i * 3 + 2] * spread, vfx.to[2], ease);
      attr.setXYZ(i, x, y, z);
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color={vfx.color}
        size={0.22}
        transparent
        opacity={0.95}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

function CenterShufflingDeck({
  sampleCard,
  drawnCount,
  onClick,
}: {
  sampleCard: MaestroCard;
  drawnCount: number;
  onClick: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const startTimeRef = useRef<number | null>(null);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    if (startTimeRef.current === null) startTimeRef.current = t;
    const elapsed = t - startTimeRef.current;

    // Animation de mélange pendant les premières secondes puis oscillation douce
    groupRef.current.children.forEach((child, idx) => {
      if (idx >= 5) return;
      if (elapsed < 1.6) {
        const phase = elapsed * 9 + idx * 1.3;
        child.position.x = Math.sin(phase) * (0.55 - elapsed * 0.25);
        child.position.y = idx * 0.04 + Math.abs(Math.cos(phase)) * 0.22;
        child.rotation.z = Math.sin(phase) * 0.25;
      } else {
        child.position.x = THREE.MathUtils.lerp(child.position.x, idx * 0.03, 0.12);
        child.position.y = THREE.MathUtils.lerp(child.position.y, idx * 0.045, 0.12);
        child.rotation.z = THREE.MathUtils.lerp(child.rotation.z, idx * 0.02, 0.12);
      }
    });
  });

  return (
    <group position={[0, 0.45, -0.25]}>
      <group ref={groupRef}>
        {[0, 1, 2, 3, 4].map((idx) => (
          <HoloCard3D
            key={`center-deck-${idx}`}
            card={sampleCard}
            position={[idx * 0.03, idx * 0.045, -idx * 0.02]}
            rotation={[-1.05, 0, 0]}
            scale={0.88}
            faceDown={true}
            interactive={true}
            onClick={onClick}
          />
        ))}
      </group>
      <Text
        position={[0, 1.35, 0.1]}
        fontSize={0.24}
        color="#fde047"
        outlineWidth={0.015}
        outlineColor="#05030d"
        anchorX="center"
      >
        {`PAQUET CENTRAL • PIOCHEZ (${drawnCount}/5)`}
      </Text>
    </group>
  );
}

function ArenaSceneContent({
  phase,
  playerHand,
  playerField,
  aiField,
  playerWonCards,
  aiWonCards,
  playerSorcerer,
  aiSorcerer,
  playerName,
  selectedHandIndex,
  selectedAttackerIndex,
  flashColor,
  bursts,
  absorption,
  onDrawFromCenterDeck,
  onPlayCard,
  onSelectAttacker,
  onTargetAiCard,
  onOpenWonPile,
}: Omit<CosmicArena3DProps, 'mode' | 'inspectedCard'>) {
  const { size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const isMobile = size.width < 768 || aspect < 0.95;

  const sideX = isMobile ? Math.max(2.5, 1.7 + aspect * 1.6) : 4.45;
  const pFieldSpacing = isMobile ? Math.max(1.22, 1.08 + aspect * 0.42) : 1.52;
  const pFieldScale = isMobile ? Math.max(0.68, 0.6 + aspect * 0.22) : 0.82;
  const pHandSpacing = isMobile ? Math.max(1.18, 1.02 + aspect * 0.44) : 1.52;
  const pHandScale = isMobile ? Math.max(0.64, 0.56 + aspect * 0.22) : 0.78;
  const aiSpacing = isMobile ? Math.max(1.35, 1.18 + aspect * 0.52) : 1.78;
  const aiScale = isMobile ? Math.max(0.82, 0.74 + aspect * 0.26) : 1.04;

  return (
    <group>
      <ArenaRings flashColor={flashColor} phase={phase} />

      {/* Sorcier Chef IA (Haut gauche) */}
      <HoloCard3D
        card={aiSorcerer}
        position={[-sideX, 0.65, -1.75]}
        rotation={[-0.45, 0, 0]}
        scale={isMobile ? 0.72 : 0.88}
        interactive={false}
      />

      {/* Avatar Sorcier du Joueur + Pseudo centré en bas à l'intérieur de la carte */}
      <group position={[-sideX, 0.55, 1.05]} rotation={[-0.65, 0, 0]} scale={isMobile ? 0.66 : 0.78}>
        <HoloCard3D
          card={playerSorcerer}
          position={[0, 0, 0]}
          rotation={[0, 0, 0]}
          scale={1}
          interactive={false}
        />
        <Text
          position={[0, -0.78, 0.04]}
          fontSize={0.125}
          maxWidth={1.1}
          textAlign="center"
          lineHeight={1.15}
          color="#fde047"
          outlineWidth={0.012}
          outlineColor="#05030d"
          anchorX="center"
          anchorY="middle"
        >
          {playerName}
        </Text>
      </group>

      {/* Paquet central au milieu des arènes au début du jeu (disparaît après les 5 pioches) */}
      {phase === 'initial_draw' && (
        <CenterShufflingDeck
          sampleCard={playerSorcerer}
          drawnCount={playerHand.length}
          onClick={onDrawFromCenterDeck}
        />
      )}

      {/* Tas des cartes gagnées par le Joueur (côté gauche, cliquable pour voir en éventail) */}
      {playerWonCards.length > 0 && (
        <group position={[-sideX, 0.28, 3.05]}>
          {playerWonCards.slice(-4).map((card, idx) => (
            <HoloCard3D
              key={`pwon-${card.id}-${idx}`}
              card={card}
              position={[idx * 0.06, idx * 0.05, -idx * 0.04]}
              rotation={[-1.15, 0, 0.08 * idx]}
              scale={isMobile ? 0.52 : 0.62}
              faceDown={true}
              interactive={true}
              onClick={onOpenWonPile}
            />
          ))}
          <Text position={[0, 0.95, 0]} fontSize={0.2} color="#34d399" anchorX="center">
            {`GAGNÉES : ${playerWonCards.length} (Cliquer)`}
          </Text>
        </group>
      )}

      {/* Tas des cartes gagnées par l'IA (côté gauche haut) */}
      {aiWonCards.length > 0 && (
        <group position={[-sideX, 0.28, -3.2]}>
          {aiWonCards.slice(-4).map((card, idx) => (
            <HoloCard3D
              key={`awon-${card.id}-${idx}`}
              card={card}
              position={[idx * 0.06, idx * 0.05, -idx * 0.04]}
              rotation={[-1.15, 0, 0.08 * idx]}
              scale={isMobile ? 0.52 : 0.62}
              faceDown={true}
              interactive={false}
            />
          ))}
          <Text position={[0, 0.95, 0]} fontSize={0.2} color="#fb7185" anchorX="center">
            {`IA GAGNÉES : ${aiWonCards.length}`}
          </Text>
        </group>
      )}

      {/* Terrain IA (Zone Rouge) — face cachée jusqu'à sélection d'attaque */}
      {aiField.map((card, i) => {
        const x = (i - (aiField.length - 1) / 2) * aiSpacing;
        const isRevealed = Boolean(card.revealed);
        return (
          <group key={card.id}>
            <HoloCard3D
              card={card}
              position={[x, 0.68, -1.75]}
              rotation={[-0.36, 0, 0]}
              scale={aiScale}
              faceDown={!isRevealed}
              onClick={() => onTargetAiCard(i)}
            />
            {isRevealed && (
              <Text
                position={[x, 1.95, -1.75]}
                fontSize={0.24}
                color="#fb7185"
                anchorX="center"
              >
                {`${card.currentPoints} PTS${card.shielded ? ' 🛡️' : ''}`}
              </Text>
            )}
          </group>
        );
      })}

      {/* Terrain Joueur (Zone Bleue) — nettement séparé de la main */}
      {playerField.map((card, i) => {
        const x = (i - (playerField.length - 1) / 2) * pFieldSpacing;
        const isSelectableAttacker = phase === 'attack';
        return (
          <group key={card.id}>
            <HoloCard3D
              card={card}
              position={[x, 0.62, 1.05]}
              rotation={[-0.78, 0, 0]}
              scale={pFieldScale}
              selected={
                selectedAttackerIndex === i ||
                (isSelectableAttacker && selectedAttackerIndex === null)
              }
              onClick={() => onSelectAttacker(i)}
            />
            <Text
              position={[x, 1.65, 1.05]}
              fontSize={0.22}
              color="#38bdf8"
              anchorX="center"
            >
              {`${card.currentPoints} PTS${card.shielded ? ' 🛡️' : ''}`}
            </Text>
          </group>
        );
      })}

      {/* Main du Joueur (cartes bien espacées sans dédoublement) */}
      {playerHand.map((card, i) => {
        const offset = i - (playerHand.length - 1) / 2;
        const x = offset * pHandSpacing;
        const z = (isMobile ? 4.15 : 4.35) + Math.abs(offset) * 0.08;
        const rotZ = -offset * 0.04;
        return (
          <HoloCard3D
            key={card.id}
            card={card}
            position={[x, 0.65, z]}
            rotation={[-0.55, 0, rotZ]}
            scale={pHandScale}
            selected={selectedHandIndex === i}
            onClick={() => onPlayCard(i)}
          />
        );
      })}

      {/* Explosions de particules cosmiques */}
      {bursts.map((burst) => (
        <ParticleBurst key={burst.id} color={burst.color} position={burst.position} />
      ))}

      {/* Vortex d'absorption quand une carte en avale une autre */}
      {absorption && <AbsorptionStream key={absorption.id} vfx={absorption} />}
    </group>
  );
}

export function CosmicArena3D({
  mode,
  phase,
  playerHand,
  playerField,
  aiField,
  playerWonCards,
  aiWonCards,
  playerSorcerer,
  aiSorcerer,
  playerName,
  selectedHandIndex,
  selectedAttackerIndex,
  inspectedCard,
  flashColor,
  bursts,
  absorption,
  onDrawFromCenterDeck,
  onPlayCard,
  onSelectAttacker,
  onTargetAiCard,
  onOpenWonPile,
}: CosmicArena3DProps) {
  return (
    <div className="arena-canvas-wrap">
      <Canvas camera={{ position: [0, 5.2, 7.6], fov: 50 }} shadows>
        <CameraRig mode={mode} />
        <color attach="background" args={['#04020b']} />
        <fog attach="fog" args={['#04020b', 16, 40]} />

        <ambientLight intensity={0.95} />
        <directionalLight position={[5, 10, 6]} intensity={1.5} color="#fef08a" />
        <directionalLight position={[-6, 8, -4]} intensity={1.2} color="#818cf8" />

        <GalaxyBackdrop />
        <CosmicPhenomena3D />
        <Stars radius={45} depth={30} count={4000} factor={4.5} saturation={0.85} fade speed={0.9} />
        <Sparkles count={150} scale={[18, 7, 18]} size={3.5} speed={0.45} color="#fcd34d" />

        {mode === 'inspect' ? (
          <group position={[0, 1.0, 1.8]}>
            <HoloCard3D card={inspectedCard} scale={2.2} position={[0, 0, 0]} />
            <Text
              position={[0, -2.55, 0]}
              fontSize={0.3}
              color="#fde047"
              anchorX="center"
              anchorY="middle"
            >
              {`${inspectedCard.name} • ${inspectedCard.points} PTS`}
            </Text>
            <OrbitControls
              target={[0, 1.0, 1.8]}
              enableZoom={true}
              enablePan={false}
              maxDistance={10}
              minDistance={3.2}
            />
          </group>
        ) : (
          <ArenaSceneContent
            phase={phase}
            playerHand={playerHand}
            playerField={playerField}
            aiField={aiField}
            playerWonCards={playerWonCards}
            aiWonCards={aiWonCards}
            playerSorcerer={playerSorcerer}
            aiSorcerer={aiSorcerer}
            playerName={playerName}
            selectedHandIndex={selectedHandIndex}
            selectedAttackerIndex={selectedAttackerIndex}
            flashColor={flashColor}
            bursts={bursts}
            absorption={absorption}
            onDrawFromCenterDeck={onDrawFromCenterDeck}
            onPlayCard={onPlayCard}
            onSelectAttacker={onSelectAttacker}
            onTargetAiCard={onTargetAiCard}
            onOpenWonPile={onOpenWonPile}
          />
        )}
      </Canvas>
    </div>
  );
}

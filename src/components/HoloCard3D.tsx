import { useMemo, useRef, useState } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { CARD_BACK_IMAGE, type MaestroCard } from '../data/cards';
import { soundEngine } from '../audio/soundEngine';

interface HoloCard3DProps {
  card: MaestroCard;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  faceDown?: boolean;
  selected?: boolean;
  interactive?: boolean;
  onClick?: () => void;
}

const HOLO_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPosition.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const HOLO_FRAGMENT_SHADER = `
  uniform sampler2D uTexture;
  uniform float uTime;
  uniform float uHoloIntensity;
  uniform vec3 uAccentColor;
  uniform vec2 uPointer;
  uniform float uHovered;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  vec3 rainbow(float t) {
    vec3 a = vec3(0.5, 0.5, 0.5);
    vec3 b = vec3(0.5, 0.5, 0.5);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.0, 0.33, 0.67);
    return a + b * cos(6.28318 * (c * t + d));
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec4 tex = texture2D(uTexture, vUv);
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 2.5);

    // Effet prisme holographique réactif à l'angle et au temps
    float angleShift = (vUv.x * 1.4 + vUv.y * 0.9) + (uPointer.x * 0.6 + uPointer.y * 0.4) + uTime * 0.25;
    vec3 holo = rainbow(angleShift);

    // Balayage lumineux diagonal doux (sans scintillement)
    float sweep = smoothstep(0.0, 0.25, 0.25 - abs(fract(vUv.x * 0.7 + vUv.y * 0.5 - uTime * 0.22) - 0.5));

    float intensity = uHoloIntensity * (0.26 + uHovered * 0.32);
    vec3 color = tex.rgb;
    color += holo * intensity * (0.32 + fresnel * 0.85);
    color += vec3(1.0, 0.96, 0.85) * sweep * intensity * 0.45;
    color += uAccentColor * fresnel * (0.45 + uHovered * 0.5);

    gl_FragColor = vec4(color, tex.a);
  }
`;

export function HoloCard3D({
  card,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  faceDown = false,
  selected = false,
  interactive = true,
  onClick,
}: HoloCard3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const pointerRef = useRef(new THREE.Vector2(0, 0));

  const frontTexture = useLoader(THREE.TextureLoader, card.image);
  const rawBackTexture = useLoader(THREE.TextureLoader, CARD_BACK_IMAGE);

  // Recadre le dos officiel pour supprimer toute marge blanche extérieure
  const backTexture = useMemo(() => {
    const tex = rawBackTexture.clone();
    tex.repeat.set(0.86, 0.80);
    tex.offset.set(0.07, 0.10);
    tex.needsUpdate = true;
    return tex;
  }, [rawBackTexture]);

  const uniforms = useMemo(
    () => ({
      uTexture: { value: frontTexture },
      uTime: { value: 0 },
      uHoloIntensity: { value: card.holoIntensity },
      uAccentColor: { value: new THREE.Color(card.accentColor) },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uHovered: { value: 0 },
    }),
    [frontTexture, card.holoIntensity, card.accentColor]
  );

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    uniforms.uTime.value = t;
    uniforms.uPointer.value.lerp(pointerRef.current, 0.12);
    uniforms.uHovered.value = THREE.MathUtils.lerp(
      uniforms.uHovered.value,
      hovered || selected ? 1 : 0,
      0.12
    );

    if (!groupRef.current) return;

    const targetY =
      position[1] +
      (hovered ? 0.28 : 0) +
      (selected ? 0.38 : 0) +
      Math.sin(t * 2.1 + position[0]) * 0.035;

    groupRef.current.position.x = THREE.MathUtils.lerp(
      groupRef.current.position.x,
      position[0],
      0.14
    );
    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      targetY,
      0.14
    );
    groupRef.current.position.z = THREE.MathUtils.lerp(
      groupRef.current.position.z,
      position[2],
      0.14
    );

    const targetRotX =
      rotation[0] + (hovered ? pointerRef.current.y * 0.35 : 0);
    const targetRotY =
      rotation[1] +
      (faceDown ? Math.PI : 0) +
      (hovered ? pointerRef.current.x * 0.4 : 0);
    const targetRotZ = rotation[2];

    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetRotX,
      delta * 8
    );
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetRotY,
      delta * 8
    );
    groupRef.current.rotation.z = THREE.MathUtils.lerp(
      groupRef.current.rotation.z,
      targetRotZ,
      delta * 8
    );

    const targetScale = scale * (hovered ? 1.09 : selected ? 1.12 : 1);
    groupRef.current.scale.setScalar(
      THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.15)
    );
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      onPointerOver={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
        soundEngine.playHover();
      }}
      onPointerOut={() => {
        if (!interactive) return;
        setHovered(false);
        pointerRef.current.set(0, 0);
        document.body.style.cursor = 'default';
      }}
      onPointerMove={(e) => {
        if (!interactive || !hovered) return;
        const local = e.point;
        pointerRef.current.set(
          THREE.MathUtils.clamp((local.x - position[0]) * 0.8, -1, 1),
          THREE.MathUtils.clamp((local.y - position[1]) * 0.8, -1, 1)
        );
      }}
      onClick={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        onClick?.();
      }}
    >
      {/* Face avant holographique */}
      <mesh position={[0, 0, 0.015]}>
        <planeGeometry args={[1.4, 2.0]} />
        <shaderMaterial
          vertexShader={HOLO_VERTEX_SHADER}
          fragmentShader={HOLO_FRAGMENT_SHADER}
          uniforms={uniforms}
        />
      </mesh>

      {/* Tranche dorée / cosmique */}
      <mesh>
        <boxGeometry args={[1.43, 2.03, 0.024]} />
        <meshStandardMaterial
          color={selected ? '#fde047' : card.accentColor}
          metalness={0.85}
          roughness={0.2}
          emissive={selected ? card.accentColor : '#000000'}
          emissiveIntensity={selected ? 0.6 : 0.1}
        />
      </mesh>

      {/* Dos de la carte */}
      <mesh position={[0, 0, -0.015]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.4, 2.0]} />
        <meshStandardMaterial map={backTexture} roughness={0.35} metalness={0.3} />
      </mesh>
    </group>
  );
}

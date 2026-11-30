import { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

const CRAWL_VERTEX_SHADER = `
  attribute float aSize;
  attribute vec3 aColor;
  varying vec3 vColor;

  void main() {
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (280.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const CRAWL_FRAGMENT_SHADER = `
  varying vec3 vColor;

  void main() {
    vec2 cxy = 2.0 * gl_PointCoord - 1.0;
    float r = dot(cxy, cxy);
    if (r > 1.0) discard;
    float alpha = pow(1.0 - r, 1.8);
    gl_FragColor = vec4(vColor, alpha);
  }
`;

const SPRITE_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Détoure circulairement le centre de la carte (trou noir, comète, météorite, explosion)
 * pour supprimer le cadre et ne garder que le phénomène cosmique réaliste fondu dans l'espace.
 */
const SPRITE_FRAGMENT_SHADER = `
  uniform sampler2D uTexture;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uTexture, vUv);
    float dist = length(vUv - vec2(0.5, 0.52));
    float mask = smoothstep(0.37, 0.14, dist);
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float alpha = mask * smoothstep(0.05, 0.35, lum) * uOpacity;
    gl_FragColor = vec4(tex.rgb * 1.25, alpha);
  }
`;

/**
 * 1. Défilement de poussière d'étoiles multicolore façon "texte de Star Wars" (du bas vers le haut).
 */
function StarWarsDustCrawl({
  layer,
}: {
  layer: 'behind' | 'front';
}) {
  const pointsRef = useRef<THREE.Points>(null);
  const count = 300;
  const baseY = layer === 'behind' ? -2.6 : -0.15;
  const renderOrder = layer === 'behind' ? 0 : 2;

  const { positions, colors, sizes, speeds } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);
    const spd = new Float32Array(count);

    const palette = [
      new THREE.Color('#38bdf8'),
      new THREE.Color('#fde047'),
      new THREE.Color('#f472b6'),
      new THREE.Color('#c084fc'),
      new THREE.Color('#34d399'),
      new THREE.Color('#fb923c'),
      new THREE.Color('#ffffff'),
    ];

    for (let i = 0; i < count; i++) {
      const z = -22 + Math.random() * 30;
      const x = (Math.random() - 0.5) * 28;
      const y = baseY + ((8 - z) / 30) * (layer === 'behind' ? 1.8 : 6.2) + (Math.random() - 0.5) * 0.8;

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      const c = palette[Math.floor(Math.random() * palette.length)];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;

      sz[i] = layer === 'behind' ? 0.12 + Math.random() * 0.45 : 0.08 + Math.random() * 0.36;
      spd[i] = 0.38 + Math.random() * 0.65;
    }
    return { positions: pos, colors: col, sizes: sz, speeds: spd };
  }, [baseY, layer]);

  useFrame((_, delta) => {
    if (!pointsRef.current) return;
    const attr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const slope = layer === 'behind' ? 0.06 : 0.21;
    for (let i = 0; i < count; i++) {
      let z = attr.getZ(i) - speeds[i] * delta;
      let y = attr.getY(i) + speeds[i] * slope * delta;
      if (z < -22) {
        z = 8;
        y = baseY + (Math.random() - 0.5) * 0.8;
        attr.setX(i, (Math.random() - 0.5) * 28);
      }
      attr.setY(i, y);
      attr.setZ(i, z);
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} renderOrder={renderOrder}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aColor" args={[colors, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={CRAWL_VERTEX_SHADER}
        fragmentShader={CRAWL_FRAGMENT_SHADER}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

/**
 * 2. Vraie image de Trou Noir en formation aléatoire (issue de /cards/trou noir.jpg).
 */
function RealisticBlackHole({ seed }: { seed: number }) {
  const tex = useLoader(THREE.TextureLoader, '/cards/trou noir.jpg');
  const meshRef = useRef<THREE.Mesh>(null);
  const ageRef = useRef(seed * 3.5);
  const cycleRef = useRef(8.5 + seed * 2.4);

  const uniforms = useMemo(
    () => ({
      uTexture: { value: tex },
      uOpacity: { value: 0 },
    }),
    [tex]
  );

  useFrame((_, delta) => {
    ageRef.current += delta;
    if (ageRef.current >= cycleRef.current) {
      ageRef.current = 0;
      cycleRef.current = 8.0 + Math.random() * 5.0;
      if (meshRef.current) {
        meshRef.current.position.set(
          (Math.random() - 0.5) * 16,
          1.8 + Math.random() * 4.2,
          -6 - Math.random() * 9
        );
        meshRef.current.userData.targetScale = 1.8 + Math.random() * 2.2;
      }
    }

    if (meshRef.current) {
      const progress = ageRef.current / cycleRef.current;
      const envelope = Math.sin(progress * Math.PI);
      const baseScale = (meshRef.current.userData.targetScale as number) || 2.4;
      meshRef.current.scale.setScalar(Math.max(0.01, envelope * baseScale));
      meshRef.current.rotation.z -= delta * 0.45;
      uniforms.uOpacity.value = envelope * 0.95;
    }
  });

  return (
    <mesh ref={meshRef} position={[-5.5, 3.4, -9]}>
      <planeGeometry args={[1.4, 1.4]} />
      <shaderMaterial
        vertexShader={SPRITE_VERTEX_SHADER}
        fragmentShader={SPRITE_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * 3. Vraies explosions d'étoiles aléatoires (issue de /cards/explosion.jpg).
 */
function RealisticExplosion({ seed }: { seed: number }) {
  const tex = useLoader(THREE.TextureLoader, '/cards/explosion.jpg');
  const meshRef = useRef<THREE.Mesh>(null);
  const stateRef = useRef({
    timer: seed * 2.2,
    wait: 3.5 + seed * 1.4,
    active: false,
    age: 0,
    maxScale: 2.2,
  });

  const uniforms = useMemo(
    () => ({
      uTexture: { value: tex },
      uOpacity: { value: 0 },
    }),
    [tex]
  );

  useFrame((_, delta) => {
    const st = stateRef.current;
    if (!meshRef.current) return;

    if (!st.active) {
      st.timer += delta;
      meshRef.current.visible = false;
      if (st.timer >= st.wait) {
        st.active = true;
        st.age = 0;
        st.timer = 0;
        st.wait = 3.5 + Math.random() * 4.5;
        st.maxScale = 1.4 + Math.random() * 2.4;
        meshRef.current.position.set(
          (Math.random() - 0.5) * 18,
          1.6 + Math.random() * 4.6,
          -5 - Math.random() * 10
        );
      }
      return;
    }

    meshRef.current.visible = true;
    st.age += delta;
    const progress = st.age / 1.9;
    meshRef.current.scale.setScalar(0.3 + progress * st.maxScale);
    meshRef.current.rotation.z += delta * 0.6;
    uniforms.uOpacity.value = Math.sin(progress * Math.PI) * 0.95;

    if (progress >= 1) {
      st.active = false;
    }
  });

  return (
    <mesh ref={meshRef}>
      <planeGeometry args={[1.5, 1.5]} />
      <shaderMaterial
        vertexShader={SPRITE_VERTEX_SHADER}
        fragmentShader={SPRITE_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * 4. Vraies comètes, étoiles filantes et météorites de toutes tailles (images réelles).
 */
function CosmicFlyer({
  texturePath,
  seed,
  baseSpeed,
  minScale,
  maxScale,
}: {
  texturePath: string;
  seed: number;
  baseSpeed: number;
  minScale: number;
  maxScale: number;
}) {
  const tex = useLoader(THREE.TextureLoader, texturePath);
  const meshRef = useRef<THREE.Mesh>(null);
  const stateRef = useRef({
    timer: seed * 1.4,
    wait: 1.5 + seed * 1.2,
    active: false,
    vx: 0,
    vy: 0,
    vz: 0,
  });

  const uniforms = useMemo(
    () => ({
      uTexture: { value: tex },
      uOpacity: { value: 0.9 },
    }),
    [tex]
  );

  useFrame((_, delta) => {
    const st = stateRef.current;
    if (!meshRef.current) return;

    if (!st.active) {
      st.timer += delta;
      meshRef.current.visible = false;
      if (st.timer >= st.wait) {
        st.active = true;
        st.timer = 0;
        st.wait = 1.8 + Math.random() * 4.0;
        const fromLeft = Math.random() > 0.5;
        meshRef.current.position.set(
          fromLeft ? -14 : 14,
          2.0 + Math.random() * 5.0,
          -4 - Math.random() * 10
        );
        const speed = baseSpeed * (0.75 + Math.random() * 0.8);
        st.vx = (fromLeft ? 1 : -1) * speed;
        st.vy = -0.8 - Math.random() * 2.2;
        st.vz = (Math.random() - 0.5) * 2.0;
        const sc = minScale + Math.random() * (maxScale - minScale);
        meshRef.current.scale.setScalar(sc);
      }
      return;
    }

    meshRef.current.visible = true;
    meshRef.current.position.x += st.vx * delta;
    meshRef.current.position.y += st.vy * delta;
    meshRef.current.position.z += st.vz * delta;
    meshRef.current.rotation.z += delta * 0.8;

    if (Math.abs(meshRef.current.position.x) > 16 || meshRef.current.position.y < -2) {
      st.active = false;
    }
  });

  return (
    <mesh ref={meshRef}>
      <planeGeometry args={[1.5, 1.5]} />
      <shaderMaterial
        vertexShader={SPRITE_VERTEX_SHADER}
        fragmentShader={SPRITE_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

export function CosmicPhenomena3D() {
  return (
    <group>
      {/* Couche profonde : passe DERRIÈRE l'image de fond */}
      <StarWarsDustCrawl layer="behind" />

      {/* Couche avant : passe DEVANT l'image de fond */}
      <StarWarsDustCrawl layer="front" />

      {/* Trous noirs réalistes */}
      <RealisticBlackHole seed={1} />
      <RealisticBlackHole seed={2} />

      {/* Explosions d'étoiles réalistes */}
      <RealisticExplosion seed={1} />
      <RealisticExplosion seed={2} />
      <RealisticExplosion seed={3} />

      {/* Comètes & Étoiles filantes réalistes de toutes tailles */}
      <CosmicFlyer texturePath="/cards/comète.jpg" seed={1} baseSpeed={7.5} minScale={0.7} maxScale={2.0} />
      <CosmicFlyer texturePath="/cards/étoile filante.jpg" seed={2} baseSpeed={10.5} minScale={0.6} maxScale={1.7} />
      <CosmicFlyer texturePath="/cards/étoile filante.jpg" seed={3} baseSpeed={12.0} minScale={0.5} maxScale={1.4} />

      {/* Météorites réalistes de toutes tailles */}
      <CosmicFlyer texturePath="/cards/météorite.jpg" seed={1} baseSpeed={4.2} minScale={0.5} maxScale={1.8} />
      <CosmicFlyer texturePath="/cards/météorite.jpg" seed={3} baseSpeed={5.4} minScale={0.6} maxScale={1.5} />
    </group>
  );
}

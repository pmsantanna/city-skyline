import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html, Billboard, Environment, Lightformer, MeshReflectorMaterial, SoftShadows } from '@react-three/drei'
import { EffectComposer, Bloom, SSAO } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import * as THREE from 'three'
import { buildCity } from './cityLayout'
import { facadeFor } from './facade'
import { accentFor, glowTexture } from './palette'

/* ══════════════════════════════════════════════════════════════════
   A cidade à noite, agora acesa de verdade.
   Luz real (lua fria + hemisfério + sombra) dá volume aos prédios —
   cada face responde à luz, nada de caixa achatada colada na tela.
   Janelas pixel art viram emissivas: brilham mesmo na sombra.
   Cada quarteirão tem uma cor-assinatura (LED de contorno, plasma no
   chão, avenidas) e o bloom estoura só o que já é luz — vidro, neon,
   antena. No hover, o blueprint aparece: contorno wireframe branco,
   a nossa assinatura.
   ══════════════════════════════════════════════════════════════════ */

const INK = '#e8e6e1'
const MUTED = '#83817b'
const LINE = '#1c1c1b'
const ROOF = '#111116'
const GLASS = '#2a3444'

/* prédios altos ganham um recuo no topo — silhueta escalonada,
   não caixa única */
const capFor = b => (b.kind !== 'interface' && b.h > 5 ? b.h * 0.15 : 0)

function Building({ b, maxMethods, mode, onHover, onSelect }) {
  const isGlass = b.kind === 'interface'
  const litRatio = Math.min(b.methods / Math.max(maxMethods * 0.6, 1), 1)
  const accent = useMemo(() => accentFor(b.package), [b.package])
  const capH = capFor(b)

  const geo = useMemo(() => new THREE.BoxGeometry(b.w, b.h, b.w), [b.w, b.h])
  const edgesGeo = useMemo(() => new THREE.EdgesGeometry(geo), [geo])
  const capGeo = useMemo(() => (capH ? new THREE.BoxGeometry(b.w * 0.56, capH, b.w * 0.56) : null), [capH, b.w])

  const materials = useMemo(() => {
    const tint =
      mode === 'faded' ? '#2b2b34' :
      mode === 'lit' ? '#f4f2ea' :
      mode === 'district' ? '#c9c9d4' : '#8d8d99'

    if (isGlass) {
      return new THREE.MeshPhysicalMaterial({
        color: mode === 'faded' ? '#111722' : GLASS,
        transparent: true,
        opacity: mode === 'faded' ? 0.2 : mode === 'lit' ? 0.85 : 0.5,
        roughness: 0.18,
        metalness: 0.25,
        emissive: accent,
        emissiveIntensity: mode === 'faded' ? 0.04 : mode === 'lit' ? 0.55 : 0.22,
        clearcoat: 0.5,
        clearcoatRoughness: 0.3,
      })
    }

    const tex = facadeFor(litRatio, b.id, b.w, b.h)
    const boost = mode === 'faded' ? 0.18 : mode === 'lit' ? 1.5 : 1
    const side = new THREE.MeshStandardMaterial({
      map: tex,
      color: tint,
      roughness: 0.85,
      metalness: 0.06,
      emissive: '#fff3d6',
      emissiveMap: tex,
      // moderado — janela ainda brilha, mas sem afogar o sombreamento
      // direcional da fachada (senão toda face fica igualmente "acesa")
      emissiveIntensity: (0.32 + litRatio * 0.42) * boost,
      transparent: mode === 'faded',
      opacity: mode === 'faded' ? 0.4 : 1,
    })
    const roof = new THREE.MeshStandardMaterial({
      color: mode === 'faded' ? '#0d0d10' : ROOF,
      roughness: 0.9,
      metalness: 0.05,
    })
    return [side, side, roof, roof, side, side]
  }, [mode, isGlass, litRatio, b, accent])

  return (
    <group position={[b.x, 0, b.z]} rotation-y={b.rot ?? 0}>
      <mesh
        position={[0, b.h / 2, 0]}
        geometry={geo}
        material={materials}
        castShadow
        receiveShadow
        onPointerOver={e => { e.stopPropagation(); onHover(b) }}
        onPointerOut={e => { e.stopPropagation(); onHover(null) }}
        onClick={e => { e.stopPropagation(); onSelect(b) }}
      />

      {capGeo && (
        <mesh position={[0, b.h + capH / 2, 0]} geometry={capGeo} castShadow receiveShadow>
          <meshStandardMaterial color={mode === 'faded' ? '#0d0d10' : ROOF} roughness={0.85} metalness={0.1} />
        </mesh>
      )}

      {/* contorno LED — cor do bairro, sempre visível, mais forte no hover */}
      {!isGlass && mode !== 'faded' && (
        <lineSegments position={[0, b.h / 2, 0]} geometry={edgesGeo}>
          <lineBasicMaterial color={accent} transparent opacity={mode === 'lit' ? 0.95 : 0.25} />
        </lineSegments>
      )}

      {/* blueprint: contorno de arame branco no hover/seleção — a assinatura */}
      {mode === 'lit' && (
        <>
          <mesh position={[0, b.h / 2, 0]} scale={1.045} geometry={geo}>
            <meshBasicMaterial wireframe transparent color={INK} opacity={0.9} />
          </mesh>
          <Html position={[0, b.h + capH + 0.5, 0]} center distanceFactor={16} style={{ pointerEvents: 'none' }}>
            <div style={{
              fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: INK,
              whiteSpace: 'nowrap', textShadow: '0 0 6px #0a0a0a, 0 0 14px #0a0a0a',
            }}>
              {b.name}
            </div>
          </Html>
        </>
      )}
    </group>
  )
}

/* antena com luz vermelha piscando nos três mais altos — e um ponto de
   luz de verdade, pra pingar cor no que está por perto */
function Antenna({ b }) {
  const lamp = useRef()
  const topY = b.h + capFor(b)
  useFrame(({ clock }) => {
    if (lamp.current) lamp.current.material.opacity = 0.35 + Math.abs(Math.sin(clock.elapsedTime * 1.4)) * 0.65
  })
  return (
    <group position={[b.x, topY, b.z]}>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.7, 4]} />
        <meshStandardMaterial color={MUTED} roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh ref={lamp} position={[0, 0.72, 0]}>
        <sphereGeometry args={[0.05, 6, 6]} />
        <meshBasicMaterial color="#ff5f57" transparent />
      </mesh>
      <pointLight position={[0, 0.72, 0]} color="#ff5f57" intensity={1.4} distance={3.2} />
    </group>
  )
}

function Stars({ radius }) {
  const positions = useMemo(() => {
    const arr = new Float32Array(320 * 3)
    for (let i = 0; i < 320; i++) {
      const a = Math.random() * Math.PI * 2
      const r = radius * (0.6 + Math.random() * 0.9)
      arr[i * 3] = Math.cos(a) * r
      arr[i * 3 + 1] = radius * 0.25 + Math.random() * radius * 0.6
      arr[i * 3 + 2] = Math.sin(a) * r
    }
    return arr
  }, [radius])
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={320} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color={INK} size={0.06} sizeAttenuation transparent opacity={0.55} />
    </points>
  )
}

/* céu em gradiente — negro profundo em cima, resquício quente de
   poluição luminosa no horizonte */
function SkyDome({ radius }) {
  const uniforms = useMemo(() => ({
    topColor: { value: new THREE.Color('#05060f') },
    bottomColor: { value: new THREE.Color('#1c1428') },
    offset: { value: radius * 0.02 },
    exponent: { value: 0.42 },
  }), [radius])
  return (
    <mesh scale={[radius, radius, radius]}>
      <sphereGeometry args={[1, 48, 32]} />
      <shaderMaterial
        uniforms={uniforms}
        side={THREE.BackSide}
        fog={false}
        vertexShader={`
          varying vec3 vWorldPosition;
          void main() {
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPosition.xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform vec3 topColor;
          uniform vec3 bottomColor;
          uniform float offset;
          uniform float exponent;
          varying vec3 vWorldPosition;
          void main() {
            float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
            gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
          }
        `}
      />
    </mesh>
  )
}

/* lua fria (direcional, com sombra) + hemisfério de céu/chão — o que
   dá volume real às fachadas, luz e sombra por face */
function Lighting({ camDist }) {
  return (
    <>
      <hemisphereLight args={['#2a3355', '#05050a', 0.42]} />
      <ambientLight intensity={0.1} color="#3b4a6b" />
      {/* azimute bem diferente do da câmera (que fica a 45°) — luz rasante
          de lado, pra sobrar face clara e face em sombra em cada prédio,
          em vez do "flash de câmera" que achatava tudo */}
      <directionalLight
        position={[camDist * 0.15, camDist * 0.62, -camDist * 0.85]}
        intensity={1.5}
        color="#bcd0ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-camDist * 1.2}
        shadow-camera-right={camDist * 1.2}
        shadow-camera-top={camDist * 1.2}
        shadow-camera-bottom={-camDist * 1.2}
        shadow-camera-near={1}
        shadow-camera-far={camDist * 3.2}
        shadow-bias={-0.0018}
      />
      {/* fill fraco do lado oposto, só pra face em sombra não virar breu */}
      <directionalLight
        position={[-camDist * 0.6, camDist * 0.3, camDist * 0.5]}
        intensity={0.22}
        color="#4a5a8a"
      />
    </>
  )
}

/* asfalto molhado — reflexo baixo e borrado dos prédios/neon no chão,
   não um espelho: mixBlur/roughness altos seguram o reflexo discreto */
/* ambiente procedural (sem HDRI de rede — só painéis de luz coloridos
   capturados uma vez num cubemap local) pra vidro e metal terem algo
   de verdade pra refletir, em vez de reflexo preto chapado */
function CityEnvironment() {
  return (
    <Environment resolution={64} frames={1}>
      <Lightformer form="rect" intensity={2.4} color="#bcd0ff" position={[0, 6, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
      <Lightformer form="rect" intensity={1.8} color="#ffbd2e" position={[8, 2, -4]} scale={[6, 4, 1]} rotation-y={-Math.PI / 4} />
      <Lightformer form="rect" intensity={1.8} color="#5ad9ff" position={[-8, 2, 4]} scale={[6, 4, 1]} rotation-y={Math.PI / 4} />
      <Lightformer form="ring" intensity={1.2} color="#b98bff" position={[0, 1, -10]} scale={5} />
    </Environment>
  )
}

function Ground({ radius }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} receiveShadow>
      <circleGeometry args={[radius, 64]} />
      <MeshReflectorMaterial
        resolution={512}
        mirror={0.28}
        mixBlur={9}
        mixStrength={1.3}
        blur={[280, 110]}
        roughness={0.92}
        metalness={0.15}
        depthScale={0.6}
        minDepthThreshold={0.85}
        maxDepthThreshold={1.4}
        color="#07070b"
      />
    </mesh>
  )
}

/* névoa baixa e difusa — nuvens de neblina viradas pra câmera,
   espalhadas rasteiras pela cidade, subindo até a metade dos prédios
   mais altos. Mais alta e mais difusa que um fog de distância comum. */
function GroundFog({ span, color }) {
  const tex = useMemo(() => glowTexture(), [])
  const puffs = useMemo(() => {
    const arr = []
    const n = Math.max(10, Math.round(span * 0.4))
    let s = 4242
    const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2
      const r = rand() * span * 0.55
      arr.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        y: 0.15 + rand() * 1.7,
        scale: span * (0.09 + rand() * 0.15),
        opacity: 0.045 + rand() * 0.075,
      })
    }
    return arr
  }, [span])

  return (
    <group>
      {puffs.map((p, i) => (
        <Billboard key={i} position={[p.x, p.y, p.z]}>
          <mesh scale={[p.scale, p.scale, 1]} renderOrder={5}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={tex} color={color} transparent opacity={p.opacity}
              depthWrite={false} fog={false}
            />
          </mesh>
        </Billboard>
      ))}
    </group>
  )
}

/* avenidas orgânicas — curvas suaves ligando o centro dos bairros,
   um caminho de luz por baixo do skyline */
function RoadNetwork({ roads }) {
  const tubes = useMemo(() => roads.map((r, i) => {
    const a = new THREE.Vector3(r.a[0], 0.04, r.a[1])
    const c = new THREE.Vector3(r.b[0], 0.04, r.b[1])
    const dir = new THREE.Vector3().subVectors(c, a)
    const len = dir.length() || 1
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize()
    const sign = i % 2 === 0 ? 1 : -1
    const mid = a.clone().add(c).multiplyScalar(0.5).addScaledVector(perp, len * 0.1 * sign)
    const curve = new THREE.CatmullRomCurve3([a, mid, c])
    return {
      geo: new THREE.TubeGeometry(curve, Math.max(8, Math.round(len * 3)), 0.05, 6, false),
      color: i % 2 === 0 ? '#ffbd2e' : '#5ad9ff',
    }
  }), [roads])

  return (
    <group>
      {tubes.map((t, i) => (
        <mesh key={i} geometry={t.geo} receiveShadow>
          <meshStandardMaterial color="#050505" emissive={t.color} emissiveIntensity={1.5} roughness={0.7} metalness={0.1} />
        </mesh>
      ))}
    </group>
  )
}

function District({ d, lit, onHover }) {
  const accent = useMemo(() => accentFor(d.name), [d.name])
  const glow = useMemo(() => glowTexture(), [])
  const glowScale = Math.max(d.w, d.d) * 1.5

  return (
    <group position={[d.x, 0, d.z]}>
      <mesh
        position={[0, 0.015, 0]}
        rotation-x={-Math.PI / 2}
        onPointerOver={() => onHover(d.name)}
        onPointerOut={() => onHover(null)}
      >
        <planeGeometry args={[d.w, d.d]} />
        <meshBasicMaterial wireframe transparent color={lit ? accent : LINE} opacity={lit ? 0.85 : 0.4} />
      </mesh>

      {/* plasma do quarteirão — halo de poluição luminosa colorido */}
      <mesh position={[0, 0.006, 0]} rotation-x={-Math.PI / 2} scale={[glowScale, glowScale, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={glow} color={accent} transparent opacity={lit ? 0.4 : 0.14}
          blending={THREE.AdditiveBlending} depthWrite={false}
        />
      </mesh>

      {d.buildings.length >= 3 && (
        <Html position={[-d.w / 2 + 0.2, 0.02, d.d / 2 + 0.15]} distanceFactor={26} style={{ pointerEvents: 'none' }}>
          <div style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 10,
            letterSpacing: '0.14em', color: lit ? accent : '#3a3a38', whiteSpace: 'nowrap',
          }}>
            {d.name}
          </div>
        </Html>
      )}
    </group>
  )
}

export default function City({ project, selected, onSelect }) {
  const [hoverB, setHoverB] = useState(null)
  const [hoverPkg, setHoverPkg] = useState(null)

  const city = useMemo(() => buildCity(project), [project])
  const all = useMemo(() => city.districts.flatMap(d => d.buildings), [city])
  const maxMethods = useMemo(() => Math.max(...all.map(b => b.methods), 1), [all])
  const tallest = useMemo(() => [...all].sort((a, b) => b.h - a.h).slice(0, 3), [all])
  const camDist = Math.max(city.span * 0.72, 12)

  const focusPkg = hoverB?.package ?? hoverPkg ?? (selected ? selected.package : null)

  const modeOf = b => {
    if (hoverB?.id === b.id || selected?.id === b.id) return 'lit'
    if (!focusPkg) return 'normal'
    return b.package === focusPkg ? 'district' : 'faded'
  }

  return (
    <Canvas
      shadows
      camera={{ position: [camDist * 0.72, camDist * 0.62, camDist * 0.72], fov: 42 }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={['#05060b']} />
      <fogExp2 attach="fog" args={['#100e1c', 1.65 / camDist]} />
      <SoftShadows size={18} samples={12} focus={0.6} />

      <SkyDome radius={Math.min(camDist * 6, 900)} />
      <CityEnvironment />
      <Lighting camDist={camDist} />
      <Ground radius={camDist * 2.6} />
      <Stars radius={camDist} />
      <GroundFog span={city.span} color="#241f38" />
      <RoadNetwork roads={city.roads} />

      {city.districts.map(d => (
        <District key={d.name} d={d} lit={focusPkg === d.name} onHover={setHoverPkg} />
      ))}

      {all.map(b => (
        <Building key={b.id} b={b} maxMethods={maxMethods} mode={modeOf(b)}
                  onHover={setHoverB} onSelect={onSelect} />
      ))}

      {tallest.map(b => <Antenna key={`ant-${b.id}`} b={b} />)}

      <OrbitControls
        enableDamping
        dampingFactor={0.07}
        rotateSpeed={0.5}
        minDistance={4}
        maxDistance={camDist * 2.4}
        maxPolarAngle={Math.PI / 2 - 0.04}
        target={[0, 1.4, 0]}
      />

      <EffectComposer multisampling={0} enableNormalPass>
        <SSAO
          blendFunction={BlendFunction.MULTIPLY}
          samples={16}
          radius={2.4}
          intensity={22}
          luminanceInfluence={0.4}
          bias={0.045}
          worldDistanceThreshold={1.6}
          worldDistanceFalloff={0.4}
          worldProximityThreshold={1.2}
          worldProximityFalloff={0.6}
        />
        <Bloom luminanceThreshold={0.22} luminanceSmoothing={0.85} intensity={0.9} radius={0.55} mipmapBlur />
      </EffectComposer>
    </Canvas>
  )
}

import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import * as THREE from 'three'
import { buildCity } from './cityLayout'
import { facadeFor } from './facade'

/* ══════════════════════════════════════════════════════════════════
   A cidade à noite, agora acesa.
   Edifícios sólidos com janelas de pixel art — densidade de luz
   ∝ métodos (prédio movimentado acende mais). Interfaces viram
   torres de vidro translúcidas. No hover, o blueprint aparece:
   um contorno wireframe envolve o prédio — a nossa assinatura.
   ══════════════════════════════════════════════════════════════════ */

const INK = '#e8e6e1'
const MUTED = '#83817b'
const LINE = '#1c1c1b'
const AMBER = '#ffbd2e'
const ROOF = '#111116'
const GLASS = '#2a3444'

function Building({ b, maxMethods, mode, onHover, onSelect }) {
  const isGlass = b.kind === 'interface'
  const litRatio = Math.min(b.methods / Math.max(maxMethods * 0.6, 1), 1)

  const materials = useMemo(() => {
    const tint =
      mode === 'faded' ? '#2e2e34' :
      mode === 'lit' ? '#ffffff' :
      mode === 'district' ? '#d9d9de' : '#a8a8b0'

    if (isGlass) {
      const glass = new THREE.MeshBasicMaterial({
        color: mode === 'faded' ? '#14181f' : GLASS,
        transparent: true,
        opacity: mode === 'faded' ? 0.25 : mode === 'lit' ? 0.85 : 0.55,
      })
      return [glass, glass, glass, glass, glass, glass]
    }

    const tex = facadeFor(litRatio, b.name.length, b.w, b.h)
    const side = new THREE.MeshBasicMaterial({ map: tex, color: tint, transparent: mode === 'faded', opacity: mode === 'faded' ? 0.35 : 1 })
    const roof = new THREE.MeshBasicMaterial({ color: mode === 'faded' ? '#0d0d10' : ROOF })
    return [side, side, roof, roof, side, side]
  }, [mode, isGlass, litRatio, b])

  return (
    <group position={[b.x, 0, b.z]}>
      <mesh
        position={[0, b.h / 2, 0]}
        material={materials}
        onPointerOver={e => { e.stopPropagation(); onHover(b) }}
        onPointerOut={e => { e.stopPropagation(); onHover(null) }}
        onClick={e => { e.stopPropagation(); onSelect(b) }}
      >
        <boxGeometry args={[b.w, b.h, b.w]} />
      </mesh>

      {/* blueprint: contorno de arame no hover/seleção — a assinatura Serra */}
      {mode === 'lit' && (
        <>
          <mesh position={[0, b.h / 2, 0]} scale={1.045}>
            <boxGeometry args={[b.w, b.h, b.w]} />
            <meshBasicMaterial wireframe transparent color={INK} opacity={0.9} />
          </mesh>
          <Html position={[0, b.h + 0.5, 0]} center distanceFactor={16} style={{ pointerEvents: 'none' }}>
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

/* antena com luz vermelha piscando nos três mais altos */
function Antenna({ b }) {
  const lamp = useRef()
  useFrame(({ clock }) => {
    if (lamp.current) lamp.current.material.opacity = 0.35 + Math.abs(Math.sin(clock.elapsedTime * 1.4)) * 0.65
  })
  return (
    <group position={[b.x, b.h, b.z]}>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.7, 4]} />
        <meshBasicMaterial color={MUTED} />
      </mesh>
      <mesh ref={lamp} position={[0, 0.72, 0]}>
        <sphereGeometry args={[0.05, 6, 6]} />
        <meshBasicMaterial color="#ff5f57" transparent />
      </mesh>
    </group>
  )
}

function Stars({ radius }) {
  const positions = useMemo(() => {
    const arr = new Float32Array(240 * 3)
    for (let i = 0; i < 240; i++) {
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
        <bufferAttribute attach="attributes-position" count={240} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color={INK} size={0.06} sizeAttenuation transparent opacity={0.5} />
    </points>
  )
}

function District({ d, lit, onHover }) {
  return (
    <group>
      <mesh
        position={[d.x + d.w / 2, 0.01, d.z + d.d / 2]}
        rotation-x={-Math.PI / 2}
        onPointerOver={() => onHover(d.name)}
        onPointerOut={() => onHover(null)}
      >
        <planeGeometry args={[d.w, d.d]} />
        <meshBasicMaterial wireframe transparent color={lit ? MUTED : LINE} opacity={lit ? 0.8 : 0.55} />
      </mesh>
      {d.buildings.length >= 3 && (
        <Html position={[d.x + 0.2, 0.02, d.z + d.d + 0.15]} distanceFactor={26} style={{ pointerEvents: 'none' }}>
          <div style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 10,
            letterSpacing: '0.14em', color: lit ? MUTED : '#3a3a38', whiteSpace: 'nowrap',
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
  const camDist = Math.max(city.span * 0.9, 14)

  const focusPkg = hoverB?.package ?? hoverPkg ?? (selected ? selected.package : null)

  const modeOf = b => {
    if (hoverB?.id === b.id || selected?.id === b.id) return 'lit'
    if (!focusPkg) return 'normal'
    return b.package === focusPkg ? 'district' : 'faded'
  }

  return (
    <Canvas
      camera={{ position: [camDist * 0.7, camDist * 0.55, camDist * 0.7], fov: 40 }}
      onPointerMissed={() => onSelect(null)}
      style={{ background: '#0a0a0a' }}
    >
      <fog attach="fog" args={['#0a0a0a', camDist * 0.8, camDist * 2.4]} />

      <Stars radius={camDist} />
      <gridHelper args={[Math.ceil(city.span * 2.4), Math.ceil(city.span * 1.2), '#141413', '#101010']} />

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
        maxDistance={camDist * 2}
        maxPolarAngle={Math.PI / 2 - 0.04}
        target={[0, 0.5, 0]}
      />
    </Canvas>
  )
}

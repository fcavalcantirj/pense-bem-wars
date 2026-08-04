'use client'

import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import {
  ContactShadows,
  Environment,
  Float,
  OrbitControls,
  RoundedBox,
  Text,
} from '@react-three/drei'
import { suspend } from 'suspend-react'
import * as THREE from 'three'

/**
 * ⚠ The HDRI is self-hosted, deliberately.
 *
 * `<Environment preset="city" />` fetches from a remote CDN — drei's own docs
 * call presets "intended for prototyping rather than production use due to
 * their reliance on external CDNs". On a page whose headline feature is
 * "Offline-first, always", a third-party request at runtime is the page
 * contradicting itself. Same defect as the missing local font.
 *
 * Dynamic import keeps the ~1 MB .exr out of the main bundle.
 */
const cityHdri = import('@pmndrs/assets/hdri/city.exr').then(
  (m) => m.default as string,
)

const ORANGE = '#e8722a'
const CREAM = '#efe6d0'
const DARK = '#2a251e'
const SCREEN_GREEN = '#8aff7a'

/**
 * ⚠ TWO buttons. Not a keypad, not a D-pad.
 *
 * The real device is a LilyGO T-Display V1.1 with exactly two tactile buttons
 * (GPIO0 and GPIO35). A 4x3 keypad and a directional rocker were rendered here
 * originally and both were fiction — a 4x4 keypad and a potentiometer were
 * genuinely designed and rejected during the build, and the two-button
 * constraint is what makes the device pleasant to use. A marketing render that
 * shows hardware the buyer will not receive is the same class of defect as a
 * spec sheet claiming the wrong chip.
 */
function Buttons() {
  return (
    <group position={[0, -0.95, 0.14]}>
      {[
        { x: -0.45, color: CREAM },
        { x: 0.45, color: ORANGE },
      ].map((b) => (
        <RoundedBox
          key={b.x}
          args={[0.42, 0.3, 0.11]}
          radius={0.06}
          position={[b.x, 0, 0]}
        >
          <meshStandardMaterial color={b.color} roughness={0.55} />
        </RoundedBox>
      ))}
    </group>
  )
}

function Screen() {
  const matRef = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.emissiveIntensity =
        0.75 + Math.sin(clock.elapsedTime * 2.2) * 0.15
    }
  })
  return (
    <group position={[0, 0.72, 0.15]}>
      {/* Screen bezel */}
      <RoundedBox args={[1.9, 1.05, 0.08]} radius={0.05}>
        <meshStandardMaterial color={DARK} roughness={0.4} />
      </RoundedBox>
      {/* Glowing display */}
      <mesh position={[0, 0, 0.05]}>
        <planeGeometry args={[1.66, 0.82]} />
        <meshStandardMaterial
          ref={matRef}
          color="#0d1f0c"
          emissive={SCREEN_GREEN}
          emissiveIntensity={0.8}
          roughness={0.2}
        />
      </mesh>
      <Text
        position={[0, 0.02, 0.07]}
        fontSize={0.34}
        font="/fonts/GeistMono-Bold.ttf"
        color="#123312"
        anchorX="center"
        anchorY="middle"
      >
        {'? ? ?'}
      </Text>
    </group>
  )
}

function SpeakerGrill() {
  const holes = useMemo(() => {
    const items: [number, number][] = []
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        items.push([(c - 2) * 0.11, (r - 1) * 0.11])
      }
    }
    return items
  }, [])
  return (
    <group position={[0.78, 0.02, 0.15]}>
      {holes.map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0]}>
          <cylinderGeometry args={[0.028, 0.028, 0.05, 12]} />
          <meshStandardMaterial color={DARK} roughness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

function StatusLed() {
  const matRef = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.emissiveIntensity =
        Math.sin(clock.elapsedTime * 3) > 0 ? 2.2 : 0.25
    }
  })
  return (
    <mesh position={[-0.95, 1.32, 0.16]}>
      <sphereGeometry args={[0.045, 16, 16]} />
      <meshStandardMaterial
        ref={matRef}
        color={ORANGE}
        emissive={ORANGE}
        emissiveIntensity={2}
      />
    </mesh>
  )
}

function Device() {
  return (
    <group rotation={[0.08, -0.35, 0]}>
      {/* Main body */}
      <RoundedBox args={[2.4, 3.3, 0.32]} radius={0.14}>
        <meshStandardMaterial color={ORANGE} roughness={0.45} />
      </RoundedBox>
      {/* Face plate */}
      <RoundedBox args={[2.16, 3.06, 0.1]} radius={0.1} position={[0, 0, 0.14]}>
        <meshStandardMaterial color={CREAM} roughness={0.5} />
      </RoundedBox>
      <Screen />
      <Buttons />
      <SpeakerGrill />
      <StatusLed />
      {/* ⚠ No directional rocker — the real board has none. Deleted, not hidden. */}
      {/* Wordmark */}
      <Text
        position={[0, 1.32, 0.2]}
        fontSize={0.15}
        font="/fonts/GeistMono-Bold.ttf"
        color={DARK}
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.18}
      >
        PENSE BEM 2.0
      </Text>
    </group>
  )
}

export default function DeviceScene() {
  return (
    <div className="h-full w-full" aria-hidden="true">
      <Canvas camera={{ position: [0, 0.2, 5.6], fov: 38 }} dpr={[1, 2]}>
        <color attach="background" args={['#211d18']} />
        <fog attach="fog" args={['#211d18', 8, 14]} />
        <ambientLight intensity={0.35} />
        <spotLight
          position={[4, 6, 5]}
          angle={0.4}
          penumbra={0.8}
          intensity={90}
          color="#ffdcb0"
        />
        <pointLight position={[-4, -2, 3]} intensity={18} color={ORANGE} />
        <Suspense fallback={null}>
          <Float speed={1.6} rotationIntensity={0.35} floatIntensity={0.7}>
            <Device />
          </Float>
          <ContactShadows
            position={[0, -2.3, 0]}
            opacity={0.55}
            scale={9}
            blur={2.6}
            far={4}
          />
          <Environment files={suspend(cityHdri)} />
        </Suspense>
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          minPolarAngle={Math.PI / 2.8}
          maxPolarAngle={Math.PI / 1.8}
          autoRotate
          autoRotateSpeed={0.7}
        />
      </Canvas>
    </div>
  )
}

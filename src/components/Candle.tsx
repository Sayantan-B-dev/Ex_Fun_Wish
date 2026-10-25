"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { LatheGeometry, Vector2, type Group } from "three";

type CandleProps = {
  height?: number;
  radius?: number;
  /** Desyncs the flicker of neighbouring candles. */
  phase?: number;
  flameScale?: number;
  lit?: boolean;
};

// One lathed teardrop serves every candle and reads as a flame far better
// than a sphere or a cone.
let flameGeometry: LatheGeometry | null = null;

function getFlameGeometry() {
  if (!flameGeometry) {
    const points = [
      new Vector2(0.001, 0),
      new Vector2(0.018, 0.01),
      new Vector2(0.032, 0.045),
      new Vector2(0.03, 0.085),
      new Vector2(0.018, 0.118),
      new Vector2(0.001, 0.15),
    ];
    flameGeometry = new LatheGeometry(points, 12);
  }

  return flameGeometry;
}

export function Candle({
  height = 0.18,
  radius = 0.028,
  phase = 0,
  flameScale = 1,
  lit = true,
}: CandleProps) {
  const geometry = useMemo(() => getFlameGeometry(), []);
  const flame = useRef<Group>(null);
  const reduceMotion = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useFrame(({ clock }) => {
    const node = flame.current;
    if (!node || !lit || reduceMotion.current) return;

    // Layered sines wobble the flame without the jumpiness of real randomness.
    const time = clock.elapsedTime;
    node.scale.set(
      flameScale * (1 + Math.sin(time * 9.1 + phase) * 0.08),
      flameScale * (1 + Math.sin(time * 11.3 + phase + 0.7) * 0.12),
      flameScale * (1 + Math.sin(time * 8.4 + phase + 1.4) * 0.08),
    );
    node.rotation.z = Math.sin(time * 6.7 + phase) * 0.12;
  });

  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, height, 12]} />
        <meshStandardMaterial color="#f4e9d8" roughness={0.85} />
      </mesh>

      {lit ? (
        <group
          ref={flame}
          position={[0, height + 0.012, 0]}
          scale={flameScale}
        >
          <mesh geometry={geometry}>
            <meshBasicMaterial color="#ffab4d" toneMapped={false} />
          </mesh>
          <mesh
            geometry={geometry}
            position={[0, 0.008, 0]}
            scale={[0.55, 0.65, 0.55]}
          >
            <meshBasicMaterial color="#ffe6a0" toneMapped={false} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

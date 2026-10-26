"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  type BufferAttribute,
  type Points,
  type PointsMaterial,
} from "three";

type SparkleBurstProps = {
  position: readonly [number, number, number];
  color?: string;
  count?: number;
  life?: number;
  size?: number;
  spread?: number;
  lift?: number;
  gravity?: number;
};

export function SparkleBurst({
  position,
  color = "#ffe6a3",
  count = 30,
  life = 0.9,
  size = 0.055,
  spread = 1.2,
  lift = 1.4,
  gravity = 2.4,
}: SparkleBurstProps) {
  const pointsRef = useRef<Points>(null);
  const materialRef = useRef<PointsMaterial>(null);
  const age = useRef(0);
  const velocities = useMemo(() => {
    const values = new Float32Array(count * 3);

    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const outward = spread * (0.42 + Math.random() * 0.58);
      const upward = lift * (0.25 + Math.random() * 0.75);
      const offset = index * 3;
      values[offset] = Math.cos(angle) * outward;
      values[offset + 1] = upward;
      values[offset + 2] = Math.sin(angle) * outward;
    }

    return values;
  }, [count, lift, spread]);
  const geometry = useMemo(() => {
    const result = new BufferGeometry();
    result.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(count * 3), 3),
    );
    return result;
  }, [count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, delta) => {
    const points = pointsRef.current;
    if (!points) return;

    const step = Math.min(delta, 0.05);
    age.current += step;

    if (age.current >= life) {
      points.visible = false;
      return;
    }

    const attribute = geometry.getAttribute("position") as BufferAttribute;
    const positions = attribute.array as Float32Array;

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3;
      velocities[offset + 1] -= gravity * step;
      positions[offset] += velocities[offset] * step;
      positions[offset + 1] += velocities[offset + 1] * step;
      positions[offset + 2] += velocities[offset + 2] * step;
      velocities[offset] *= Math.exp(-1.1 * step);
      velocities[offset + 2] *= Math.exp(-1.1 * step);
    }

    attribute.needsUpdate = true;

    if (materialRef.current) {
      const progress = Math.min(1, age.current / life);
      materialRef.current.opacity = 1 - progress;
      materialRef.current.size = size * (1 - progress * 0.45);
    }
  });

  return (
    <points ref={pointsRef} position={position} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={materialRef}
        color={color}
        size={size}
        sizeAttenuation
        transparent
        opacity={1}
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

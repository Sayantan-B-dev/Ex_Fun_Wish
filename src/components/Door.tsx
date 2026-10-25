"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { MathUtils, type Group } from "three";
import type { RoomContent } from "@/content/rooms";
import { getDoorLabel } from "@/content/rooms";
import { BACK_WALL_INNER_Z } from "./RoomShell";
import { WallText } from "./WallText";

type DoorProps = {
  room: RoomContent;
  onEnter: () => void;
  focused?: boolean;
  opening?: boolean;
};

export const DOOR_X = 2.9;
export const DOOR_Z = BACK_WALL_INNER_Z + 0.03;
export const DOOR_CENTER: [number, number, number] = [DOOR_X, 1.35, DOOR_Z];

// A drag across the room should not count as a door tap.
const TAP_TOLERANCE = 6;
const HINGE_X = -0.81;
const OPEN_ANGLE = -1.72;

export function Door({ room, onEnter, focused = false, opening = false }: DoorProps) {
  const [hovered, setHovered] = useState(false);
  const leafRef = useRef<Group>(null);
  const openness = useRef(0);
  const reduceMotion = useRef(false);
  const active = hovered || focused || opening;

  useEffect(() => {
    reduceMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useFrame((_, delta) => {
    const leaf = leafRef.current;
    if (!leaf) return;

    const target = opening ? 1 : 0;
    openness.current = reduceMotion.current
      ? target
      : MathUtils.damp(openness.current, target, 5.5, Math.min(delta, 0.05));

    leaf.rotation.y = OPEN_ANGLE * openness.current;
  });

  useEffect(() => {
    if (!hovered) return;

    document.body.style.cursor = "pointer";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered]);

  return (
    <group position={[DOOR_X, 0, DOOR_Z]}>
      <mesh position={[-0.88, 1.5, 0]} castShadow>
        <boxGeometry args={[0.18, 3.0, 0.18]} />
        <meshStandardMaterial
          color={room.palette.trim}
          roughness={0.5}
          metalness={0.24}
        />
      </mesh>
      <mesh position={[0.88, 1.5, 0]} castShadow>
        <boxGeometry args={[0.18, 3.0, 0.18]} />
        <meshStandardMaterial
          color={room.palette.trim}
          roughness={0.5}
          metalness={0.24}
        />
      </mesh>
      <mesh position={[0, 2.99, 0]} castShadow>
        <boxGeometry args={[1.94, 0.18, 0.18]} />
        <meshStandardMaterial
          color={room.palette.trim}
          roughness={0.5}
          metalness={0.24}
        />
      </mesh>

      <mesh position={[0, 0.04, 0.09]} receiveShadow>
        <boxGeometry args={[1.86, 0.08, 0.3]} />
        <meshStandardMaterial
          color={room.palette.trim}
          roughness={0.45}
          metalness={0.3}
        />
      </mesh>

      {/* A dark passage behind the leaf, so an open door reads as a doorway. */}
      <mesh position={[0, 1.45, -0.01]}>
        <planeGeometry args={[1.6, 2.82]} />
        <meshBasicMaterial color="#241c30" />
      </mesh>

      <group ref={leafRef} position={[HINGE_X, 0, 0]}>
        <mesh position={[-HINGE_X, 1.45, 0.02]} castShadow>
          <boxGeometry args={[1.62, 2.84, 0.12]} />
          <meshStandardMaterial color="#4c342d" roughness={0.62} />
        </mesh>

        <mesh
          position={[-HINGE_X, 1.45, 0.1]}
          castShadow
          onClick={(event) => {
            event.stopPropagation();
            if (event.delta > TAP_TOLERANCE) return;
            onEnter();
          }}
          onPointerOver={(event) => {
            event.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
        >
          <boxGeometry args={[1.24, 2.56, 0.05]} />
          <meshStandardMaterial
            color={active ? room.palette.wallAccent : "#5c3f37"}
            emissive={active ? room.palette.light : "#000000"}
            emissiveIntensity={active ? 0.18 : 0}
            roughness={0.58}
          />
        </mesh>

        <mesh
          position={[-HINGE_X + 0.5, 1.14, 0.14]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.06, 0.06, 0.03, 20]} />
          <meshStandardMaterial color="#e0bd7c" metalness={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[-HINGE_X + 0.6, 1.14, 0.19]} castShadow>
          <boxGeometry args={[0.28, 0.045, 0.045]} />
          <meshStandardMaterial color="#e0bd7c" metalness={0.75} roughness={0.26} />
        </mesh>
      </group>

      <pointLight
        position={[0, 1.5, 0.7]}
        color={room.palette.light}
        intensity={opening ? 5 : active ? 3 : 0.6}
        distance={4}
      />

      <WallText
        text={getDoorLabel(room.id)}
        position={[0, 3.24, 0.16]}
        size={[2.15, 0.32]}
        fontSize={28}
        fontWeight={600}
        color={room.palette.text}
        opacity={0.94}
      />
    </group>
  );
}

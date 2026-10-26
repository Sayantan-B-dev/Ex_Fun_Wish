"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { MathUtils, type Group } from "three";
import type { RoomContent } from "@/content/rooms";
import { getDoorLabel } from "@/content/rooms";
import { Model } from "./Model";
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
const OPEN_ANGLE = -1.72;

// The leaf keeps the model file's own proportions (206.6 x 97.4 units), so the
// frame and the pivot are derived from one height rather than tuned twice.
const LEAF_HEIGHT = 2.7;
const LEAF_WIDTH = 1.273;
const HINGE_X = -LEAF_WIDTH / 2;
// The leaf overlaps the frame by a few millimetres on every edge, so no light
// gap shows around a closed door.
const OPENING_WIDTH = 1.238;
const OPENING_HEIGHT = 2.66;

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
      <mesh position={[-OPENING_WIDTH / 2 - 0.09, OPENING_HEIGHT / 2, 0]} castShadow>
        <boxGeometry args={[0.18, OPENING_HEIGHT + 0.2, 0.18]} />
        <meshStandardMaterial
          color={room.palette.trim}
          roughness={0.5}
          metalness={0.24}
        />
      </mesh>
      <mesh position={[OPENING_WIDTH / 2 + 0.09, OPENING_HEIGHT / 2, 0]} castShadow>
        <boxGeometry args={[0.18, OPENING_HEIGHT + 0.2, 0.18]} />
        <meshStandardMaterial
          color={room.palette.trim}
          roughness={0.5}
          metalness={0.24}
        />
      </mesh>
      <mesh position={[0, OPENING_HEIGHT + 0.09, 0]} castShadow>
        <boxGeometry args={[OPENING_WIDTH + 0.36, 0.18, 0.18]} />
        <meshStandardMaterial
          color={room.palette.trim}
          roughness={0.5}
          metalness={0.24}
        />
      </mesh>

      <mesh position={[0, 0.04, 0.09]} receiveShadow>
        <boxGeometry args={[OPENING_WIDTH + 0.2, 0.08, 0.3]} />
        <meshStandardMaterial
          color={room.palette.trim}
          roughness={0.45}
          metalness={0.3}
        />
      </mesh>

      {/* A dark passage behind the leaf, so an open door reads as a doorway. */}
      <mesh position={[0, OPENING_HEIGHT / 2, -0.01]}>
        <planeGeometry args={[OPENING_WIDTH, OPENING_HEIGHT]} />
        <meshBasicMaterial color="#241c30" />
      </mesh>

      <group ref={leafRef} position={[HINGE_X, 0, 0]}>
        <group
          position={[LEAF_WIDTH / 2, 0, 0]}
          rotation={[0, -Math.PI / 2, 0]}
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
          <Model
            url="/modles/door.glb"
            fit="height"
            size={LEAF_HEIGHT}
            paint="#8a5a3c"
          />
        </group>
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
        size={[2.3, 0.5]}
        fontSize={72}
        fontWeight={700}
        color={room.palette.text}
        opacity={1}
      />
    </group>
  );
}

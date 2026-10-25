"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { Group } from "three";
import type { RoomViewProps } from "@/components/RoomStage";
import { RoomStage } from "@/components/RoomStage";
import { PictureFrame } from "@/components/PictureFrame";
import { Cake } from "@/components/Cake";
import { BACK_WALL_INNER_Z } from "@/components/RoomShell";

const FRAME_POSITIONS: [number, number, number][] = [
  [-3.3, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-1.7, 1.62, BACK_WALL_INNER_Z + 0.07],
];

const BALLOONS: { position: [number, number, number]; color: string }[] = [
  { position: [0, 0, 0], color: "#f08e91" },
  { position: [0.44, 0.24, -0.16], color: "#f6d6a8" },
  { position: [-0.34, 0.16, 0.12], color: "#f3b6bd" },
];

const BASE_HEIGHT = 2.45;

function Balloons() {
  const groupRef = useRef<Group>(null);
  const still = useRef(false);

  useEffect(() => {
    still.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group || still.current) return;

    const time = clock.elapsedTime;
    group.position.y = BASE_HEIGHT + Math.sin(time * 0.6) * 0.06;
    group.rotation.z = Math.sin(time * 0.35) * 0.03;
  });

  return (
    <group ref={groupRef} position={[4.0, BASE_HEIGHT, -4.4]}>
      {BALLOONS.map((balloon, index) => (
        <group key={index} position={balloon.position}>
          <mesh scale={[1, 1.14, 1]} castShadow>
            <sphereGeometry args={[0.29, 24, 24]} />
            <meshStandardMaterial
              color={balloon.color}
              roughness={0.36}
              metalness={0.05}
            />
          </mesh>
          <mesh position={[0, -0.62, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.9, 6]} />
            <meshStandardMaterial color="#f4e9d8" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function BirthdayRoom({
  room,
  onEnter,
  focused,
  opening,
  cake,
}: RoomViewProps) {
  return (
    <RoomStage
      room={room}
      onEnter={onEnter}
      focused={focused}
      opening={opening}
    >
      {room.frames.map((frame, index) => (
        <PictureFrame
          key={frame.id}
          position={FRAME_POSITIONS[index]}
          tone={frame.tone}
          trim={room.palette.trim}
          size={[1.25, 1.5]}
          image={frame.image}
          caption={frame.caption}
        />
      ))}

      <Balloons />

      {cake ? (
        <Cake
          cake={cake}
          trim={room.palette.trim}
          accent={room.palette.wallAccent}
        />
      ) : null}
    </RoomStage>
  );
}

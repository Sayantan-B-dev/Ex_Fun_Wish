"use client";

import type { RoomViewProps } from "@/components/RoomStage";
import { RoomStage } from "@/components/RoomStage";
import { PictureFrame } from "@/components/PictureFrame";
import { BACK_WALL_INNER_Z } from "@/components/RoomShell";

const FRAME_POSITIONS: [number, number, number][] = [
  [-3.5, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-2.05, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-0.6, 1.62, BACK_WALL_INNER_Z + 0.07],
];

const BENCH_LEGS: [number, number][] = [
  [-1.05, -0.22],
  [-1.05, 0.22],
  [1.05, -0.22],
  [1.05, 0.22],
];

export function GreatnessRoom({
  room,
  onEnter,
  focused,
  opening,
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
          image={frame.image}
          caption={frame.caption}
        />
      ))}

      <mesh position={[-2.05, 2.5, BACK_WALL_INNER_Z + 0.12]}>
        <boxGeometry args={[3.9, 0.045, 0.1]} />
        <meshStandardMaterial
          color="#f3dfb9"
          emissive={room.palette.light}
          emissiveIntensity={0.7}
          roughness={0.5}
        />
      </mesh>

      <group position={[-2.05, 0, -4.35]}>
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 0.14, 0.62]} />
          <meshStandardMaterial color="#6f4a3a" roughness={0.55} />
        </mesh>
        {BENCH_LEGS.map(([x, z]) => (
          <mesh key={`${x}:${z}`} position={[x, 0.19, z]} castShadow>
            <boxGeometry args={[0.1, 0.38, 0.1]} />
            <meshStandardMaterial
              color={room.palette.trim}
              metalness={0.3}
              roughness={0.45}
            />
          </mesh>
        ))}
        <mesh position={[-0.5, 0.55, 0]} castShadow>
          <boxGeometry args={[0.42, 0.06, 0.3]} />
          <meshStandardMaterial color={room.palette.wallAccent} roughness={0.8} />
        </mesh>
        <mesh position={[-0.48, 0.61, 0.02]} rotation={[0, 0.2, 0]} castShadow>
          <boxGeometry args={[0.36, 0.05, 0.26]} />
          <meshStandardMaterial color="#e8d5b6" roughness={0.85} />
        </mesh>
      </group>
    </RoomStage>
  );
}

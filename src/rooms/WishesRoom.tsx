"use client";

import { DoubleSide } from "three";
import type { RoomViewProps } from "@/components/RoomStage";
import { Candle } from "@/components/Candle";
import { RoomStage } from "@/components/RoomStage";
import { PictureFrame } from "@/components/PictureFrame";
import { BACK_WALL_INNER_Z } from "@/components/RoomShell";

const FRAME_POSITIONS: [number, number, number][] = [
  [-3.5, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-2.05, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-0.6, 1.62, BACK_WALL_INNER_Z + 0.07],
];

const CANDLE_OFFSETS = [-0.7, 0.35];

export function WishesRoom({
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
          size={[1.2, 1.4]}
          image={frame.image}
          caption={frame.caption}
        />
      ))}

      <group position={[-4.6, 0, -2.2]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 0.9, 0.46]} />
          <meshStandardMaterial color="#5b4038" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.91, 0]}>
          <boxGeometry args={[2.7, 0.04, 0.52]} />
          <meshStandardMaterial
            color={room.palette.trim}
            roughness={0.45}
            metalness={0.28}
          />
        </mesh>

        {CANDLE_OFFSETS.map((offset, index) => (
          <group key={offset} position={[offset, 0.93, 0]}>
            <Candle
              radius={0.05}
              height={0.22}
              flameScale={1.35}
              phase={index * 2.3}
            />
          </group>
        ))}

        <pointLight
          position={[0, 1.3, 0.12]}
          color={room.palette.light}
          intensity={1.8}
          distance={2.8}
        />

        <mesh position={[0.95, 1.05, 0]} rotation={[0, 0.3, 0.08]} castShadow>
          <planeGeometry args={[0.34, 0.44]} />
          <meshStandardMaterial
            color={room.palette.wallAccent}
            roughness={0.9}
            side={DoubleSide}
          />
        </mesh>
      </group>
    </RoomStage>
  );
}

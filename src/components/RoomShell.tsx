"use client";

import type { ReactNode } from "react";
import type { RoomPalette } from "@/content/rooms";

export const ROOM_DIMENSIONS = {
  width: 10,
  height: 4.5,
  depth: 12,
} as const;

export const BACK_WALL_Z = -ROOM_DIMENSIONS.depth / 2;
export const BACK_WALL_INNER_Z = BACK_WALL_Z + 0.1;

const HALF_WIDTH = ROOM_DIMENSIONS.width / 2;
const HALF_DEPTH = ROOM_DIMENSIONS.depth / 2;
const SIDE_WALL_INNER_X = HALF_WIDTH - 0.1;
const CROWN_Y = ROOM_DIMENSIONS.height - 0.18;

type RoomShellProps = {
  palette: RoomPalette;
  children: ReactNode;
};

export function RoomShell({ palette, children }: RoomShellProps) {
  return (
    <>
      <color attach="background" args={[palette.ceiling]} />

      <ambientLight color={palette.light} intensity={0.3} />
      <hemisphereLight
        args={[palette.light, palette.floor, 0.45]}
        position={[0, ROOM_DIMENSIONS.height, 0]}
      />
      <directionalLight
        position={[3.5, 6, 4.5]}
        color={palette.light}
        intensity={2.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-5}
        shadow-normalBias={0.02}
      />
      <pointLight
        position={[-2.6, 3.2, -3.4]}
        color={palette.wallAccent}
        intensity={7}
        distance={9}
      />
      <pointLight
        position={[0, 3.85, 0.6]}
        color={palette.light}
        intensity={7}
        distance={14}
      />

      <group position={[0, ROOM_DIMENSIONS.height - 0.17, 0.6]}>
        <mesh>
          <cylinderGeometry args={[0.44, 0.5, 0.1, 32]} />
          <meshStandardMaterial
            color={palette.trim}
            roughness={0.4}
            metalness={0.35}
          />
        </mesh>
        <mesh position={[0, -0.06, 0]}>
          <sphereGeometry
            args={[0.28, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]}
          />
          <meshStandardMaterial
            color="#fff4dd"
            emissive={palette.light}
            emissiveIntensity={1.3}
            roughness={0.6}
          />
        </mesh>
      </group>

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM_DIMENSIONS.width, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial
          color={palette.floor}
          roughness={0.72}
          metalness={0.04}
        />
      </mesh>

      <mesh position={[0, 0.02, -1.5]} receiveShadow>
        <boxGeometry args={[4.6, 0.02, 3.4]} />
        <meshStandardMaterial color={palette.wallAccent} roughness={0.95} />
      </mesh>

      <mesh position={[0, ROOM_DIMENSIONS.height / 2, BACK_WALL_Z]} receiveShadow>
        <boxGeometry args={[ROOM_DIMENSIONS.width, ROOM_DIMENSIONS.height, 0.2]} />
        <meshStandardMaterial color={palette.wall} roughness={0.92} />
      </mesh>

      <mesh position={[-HALF_WIDTH, ROOM_DIMENSIONS.height / 2, 0]} receiveShadow>
        <boxGeometry args={[0.2, ROOM_DIMENSIONS.height, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial color={palette.wall} roughness={0.94} />
      </mesh>

      <mesh position={[HALF_WIDTH, ROOM_DIMENSIONS.height / 2, 0]} receiveShadow>
        <boxGeometry args={[0.2, ROOM_DIMENSIONS.height, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial color={palette.wall} roughness={0.94} />
      </mesh>

      <mesh position={[0, ROOM_DIMENSIONS.height, 0]} receiveShadow>
        <boxGeometry args={[ROOM_DIMENSIONS.width, 0.2, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial color={palette.ceiling} roughness={0.95} />
      </mesh>

      {/* Baseboards and crown keep the blockout from reading as bare planes. */}
      <mesh position={[0, 0.11, BACK_WALL_INNER_Z + 0.04]}>
        <boxGeometry args={[ROOM_DIMENSIONS.width, 0.22, 0.08]} />
        <meshStandardMaterial
          color={palette.trim}
          roughness={0.58}
          metalness={0.16}
        />
      </mesh>
      <mesh position={[-SIDE_WALL_INNER_X, 0.11, 0]}>
        <boxGeometry args={[0.08, 0.22, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial
          color={palette.trim}
          roughness={0.58}
          metalness={0.16}
        />
      </mesh>
      <mesh position={[SIDE_WALL_INNER_X, 0.11, 0]}>
        <boxGeometry args={[0.08, 0.22, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial
          color={palette.trim}
          roughness={0.58}
          metalness={0.16}
        />
      </mesh>

      <mesh position={[0, CROWN_Y, BACK_WALL_INNER_Z + 0.06]}>
        <boxGeometry args={[ROOM_DIMENSIONS.width, 0.14, 0.12]} />
        <meshStandardMaterial
          color={palette.trim}
          roughness={0.5}
          metalness={0.2}
        />
      </mesh>
      <mesh position={[-SIDE_WALL_INNER_X, CROWN_Y, 0]}>
        <boxGeometry args={[0.12, 0.14, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial
          color={palette.trim}
          roughness={0.5}
          metalness={0.2}
        />
      </mesh>
      <mesh position={[SIDE_WALL_INNER_X, CROWN_Y, 0]}>
        <boxGeometry args={[0.12, 0.14, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial
          color={palette.trim}
          roughness={0.5}
          metalness={0.2}
        />
      </mesh>

      <mesh position={[0, 0.12, HALF_DEPTH - 0.04]}>
        <boxGeometry args={[ROOM_DIMENSIONS.width, 0.24, 0.08]} />
        <meshStandardMaterial
          color={palette.trim}
          roughness={0.58}
          metalness={0.16}
        />
      </mesh>

      {children}
    </>
  );
}

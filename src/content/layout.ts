import type { RoomId } from "./rooms";

export type FurnitureBox = {
  id: string;
  /** Centre of the footprint on the floor. */
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  /** Low tables can be jumped onto; taller pieces stay solid walls. */
  standable?: boolean;
};

/** Shared placements so the room meshes and the player colliders agree. */
export const GREATNESS_TABLE = {
  x: -2.05,
  z: -4.35,
  height: 0.82,
} as const;

export const WISHES_TABLE = {
  x: -2.05,
  z: -4.75,
  height: 0.85,
} as const;

export const FURNITURE: Record<RoomId, readonly FurnitureBox[]> = {
  greatness: [
    {
      id: "reading-table",
      x: GREATNESS_TABLE.x,
      z: GREATNESS_TABLE.z,
      width: 0.95,
      depth: 1.55,
      height: GREATNESS_TABLE.height,
      standable: true,
    },
    {
      id: "bookcase",
      x: 4.62,
      z: 0.2,
      width: 0.46,
      depth: 2.3,
      height: 2.7,
    },
  ],
  birthday: [
    {
      id: "cake-table",
      x: -3.55,
      z: -2.9,
      width: 1.2,
      depth: 1.2,
      height: 0.87,
    },
  ],
  wishes: [
    {
      id: "coffee-table",
      x: WISHES_TABLE.x,
      z: WISHES_TABLE.z,
      width: 2.0,
      depth: 0.95,
      height: WISHES_TABLE.height,
      standable: true,
    },
  ],
};

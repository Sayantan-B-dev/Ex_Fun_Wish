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
  x: -4.35,
  z: 0.2,
  height: 0.82,
} as const;

/** The reading chair sits between the room and the left-wall table. */
export const GREATNESS_CHAIR = {
  x: -3.45,
  z: GREATNESS_TABLE.z,
  height: 0.95,
} as const;

export const WISHES_TABLE = {
  x: -2.05,
  z: -4.75,
  height: 0.85,
} as const;

/** The birthday cake table is the room's centrepiece. */
export const BIRTHDAY_CAKE = {
  x: 0,
  z: 0,
  height: 0.87,
} as const;

/** One sofa at the glass wall in every room, facing the space behind it. */
export const SOFA = {
  x: 0,
  z: 3.4,
  height: 0.9,
  width: 2.1,
  depth: 0.8,
} as const;

const SOFA_COLLIDER: FurnitureBox = {
  id: "sofa",
  x: SOFA.x,
  z: SOFA.z,
  width: SOFA.width,
  depth: SOFA.depth,
  height: SOFA.height,
};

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
      id: "reading-chair",
      x: GREATNESS_CHAIR.x,
      z: GREATNESS_CHAIR.z,
      width: 0.7,
      depth: 0.7,
      height: GREATNESS_CHAIR.height,
    },
    {
      id: "bookcase",
      x: 4.62,
      z: 0.2,
      width: 0.46,
      depth: 2.3,
      height: 2.7,
    },
    SOFA_COLLIDER,
  ],
  birthday: [
    {
      id: "cake-table",
      x: BIRTHDAY_CAKE.x,
      z: BIRTHDAY_CAKE.z,
      width: 1.2,
      depth: 1.2,
      height: BIRTHDAY_CAKE.height,
    },
    SOFA_COLLIDER,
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
    SOFA_COLLIDER,
  ],
};

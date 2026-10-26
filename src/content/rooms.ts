import type { SpaceId } from "./models";
import { CONTENT } from "./config";

export type RoomId = "greatness" | "birthday" | "wishes";

export type RoomPalette = {
  wall: string;
  wallAccent: string;
  floor: string;
  ceiling: string;
  trim: string;
  light: string;
  /** Wall copy colour, chosen per room so text stays readable on pale walls. */
  text: string;
};

export type WallTexture = "/wall-textures/room1.jpg" | "/wall-textures/room2.jpg" | "/wall-textures/room3.jpg";

export type FrameContent = {
  id: string;
  caption: string;
  /** Flat colour shown while a photo loads, or in place of a missing photo. */
  tone: string;
  /** Root-relative path under `public/`. Omit to keep the frame as a placeholder. */
  image?: string;
};

export type WindowSpec = {
  /** World size of the window and the hole cut for it in the side wall. */
  width: number;
  height: number;
  /** Depth of the window frame, so it can be seated in the wall. */
  depth: number;
  /** Height of the opening's bottom edge. */
  sill: number;
};

export type NoteContent = {
  id: string;
  /** Short line written on the paper. */
  label: string;
  /** The message the note opens into. */
  message: string;
};

export type RoomContent = {
  id: RoomId;
  eyebrow: string;
  title: string;
  intro: string;
  next: RoomId;
  doorLead: string;
  arrivalTitle: string;
  palette: RoomPalette;
  /** Plaster surface for the walls. The source photos are downscaled in public/. */
  wallTexture: WallTexture;
  /** Each room repeats one window model on both side walls. */
  window: WindowSpec;
  /** The space backdrop that spins behind this room. */
  space: SpaceId;
  frames: readonly FrameContent[];
  /** Sticky notes on the room's table; each opens into a card. */
  notes: readonly NoteContent[];
};

export const START_ROOM: RoomId = "greatness";

export const ROOM_ORDER: readonly RoomId[] = [
  "greatness",
  "birthday",
  "wishes",
];

export const ROOMS: Record<RoomId, RoomContent> = {
  greatness: {
    id: "greatness",
    ...CONTENT.rooms.greatness,
    next: "birthday",
    arrivalTitle: CONTENT.rooms.greatness.title,
    palette: {
      wall: "#efe2cf",
      wallAccent: "#c9a37a",
      floor: "#8a5b43",
      ceiling: "#f7efe1",
      trim: "#b8894c",
      light: "#fff2dd",
      text: "#3a2817",
    },
    wallTexture: "/wall-textures/room1.jpg",
    window: {
      width: 2,
      height: 1.5,
      depth: 0.22,
      sill: 0.95,
    },
    space: "space1",
  },
  birthday: {
    id: "birthday",
    ...CONTENT.rooms.birthday,
    next: "wishes",
    arrivalTitle: CONTENT.rooms.birthday.title,
    palette: {
      wall: "#f7d9cd",
      wallAccent: "#e39a94",
      floor: "#a9705c",
      ceiling: "#fff3ea",
      trim: "#c08a55",
      light: "#fff0d8",
      text: "#472222",
    },
    wallTexture: "/wall-textures/room1.jpg",
    window: {
      width: 2,
      height: 1.5,
      depth: 0.19,
      sill: 0.95,
    },
    space: "space2",
  },
  wishes: {
    id: "wishes",
    ...CONTENT.rooms.wishes,
    next: "greatness",
    arrivalTitle: CONTENT.rooms.wishes.title,
    palette: {
      wall: "#e6dff2",
      wallAccent: "#a99ac9",
      floor: "#8a6a5c",
      ceiling: "#f7f2ff",
      trim: "#b8894c",
      light: "#f4ecff",
      text: "#31284a",
    },
    wallTexture: "/wall-textures/room1.jpg",
    window: {
      width: 2,
      height: 1.5,
      depth: 0.2,
      sill: 0.95,
    },
    space: "space3",
  },
};

export function getRoom(id: RoomId): RoomContent {
  return ROOMS[id];
}

export function getNextRoom(id: RoomId): RoomContent {
  return ROOMS[ROOMS[id].next];
}

export function getDoorLabel(id: RoomId): string {
  const room = ROOMS[id];
  return `${room.doorLead}`;
}

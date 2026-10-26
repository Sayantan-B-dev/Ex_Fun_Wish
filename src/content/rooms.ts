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
  model: string;
  /** World size of the window and the hole cut for it in the side wall. */
  width: number;
  height: number;
  /** Depth of the model at that height, so it can be seated in the wall. */
  depth: number;
  /** Height of the opening's bottom edge. */
  sill: number;
  /**
   * Extra yaw for a model whose pane does not face +Z, which is the axis the
   * shell mounts windows on. A quarter turn per misplaced axis, in radians.
   */
  yaw?: number;
  /** Regex source for decorative pieces to drop, e.g. over-dense trim. */
  hide?: string;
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
    eyebrow: "Room one",
    title: "Her Greatness",
    intro: "A placeholder gallery for photos, memories, and qualities.",
    next: "birthday",
    doorLead: "Continue to",
    arrivalTitle: "Her Story Again",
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
      model: "/modles/window 1.glb",
      width: 2.28,
      height: 1.5,
      depth: 0.22,
      sill: 0.95,
    },
    frames: [
      {
        id: "greatness-01",
        caption: "Placeholder portrait one",
        tone: "#d8c4a4",
        image: "/images/room1/demo_1_room_1.jpg",
      },
      {
        id: "greatness-02",
        caption: "Placeholder portrait two",
        tone: "#9fae9d",
        image: "/images/room1/demo_2_room_1.jpg",
      },
      {
        id: "greatness-03",
        caption: "Placeholder memory",
        tone: "#c5a8a0",
        image: "/images/room1/demo_3_room_1.jpg",
      },
    ],
    notes: [
      {
        id: "greatness-note-1",
        label: "Happy birthday",
        message:
          "Replace this note with a real message. Read it on the table with F.",
      },
    ],
  },
  birthday: {
    id: "birthday",
    eyebrow: "Room two",
    title: "Happy Birthday",
    intro: "A placeholder celebration ready for real birthday photos.",
    next: "wishes",
    doorLead: "Enter",
    arrivalTitle: "Her Birthday",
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
      // This file is authored across the Z axis, so it needs a quarter turn
      // before the shell can seat it in the side wall like the other windows.
      model: "/modles/window2.glb",
      width: 1.5,
      height: 1.85,
      depth: 0.19,
      sill: 0.95,
      yaw: -Math.PI / 2,
      // The six curtain rings are 77k of this file's 220k triangles for a few
      // centimetres of trim; dropping them keeps the rod and curtains.
      hide: "Ring",
    },
    frames: [
      {
        id: "birthday-01",
        caption: "Placeholder birthday photo one",
        tone: "#f3d1b8",
        image: "/images/room2/demo_1_room_2.jpg",
      },
      {
        id: "birthday-02",
        caption: "Placeholder birthday photo two",
        tone: "#e7b2a5",
        image: "/images/room2/demo_2_room_2.jpg",
      },
    ],
    notes: [],
  },
  wishes: {
    id: "wishes",
    eyebrow: "Room three",
    title: "All the Wishes",
    intro: "Placeholder notes for the messages and wishes still to come.",
    next: "greatness",
    doorLead: "Begin",
    arrivalTitle: "All Your Wishes",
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
      model: "/modles/window_3.glb",
      width: 1.87,
      height: 1.4,
      depth: 0.2,
      sill: 0.95,
    },
    frames: [
      {
        id: "wishes-01",
        caption: "Placeholder wish note one",
        tone: "#e7dcf2",
        image: "/images/room3/demo_1_room_3.jpg",
      },
      {
        id: "wishes-02",
        caption: "Placeholder wish note two",
        tone: "#d5c7e3",
        image: "/images/room3/demo_2_room_3.jpg",
      },
      {
        id: "wishes-03",
        caption: "Placeholder wish note three",
        tone: "#f0e6d4",
        image: "/images/room3/demo_3_room_3.jpg",
      },
    ],
    notes: [
      {
        id: "wishes-note-1",
        label: "Make a wish",
        message:
          "Replace this note with a real wish. Open it on the table with F.",
      },
      {
        id: "wishes-note-2",
        label: "A birthday note",
        message: "Placeholder birthday note waiting for its real message.",
      },
      {
        id: "wishes-note-3",
        label: "One more wish",
        message: "Placeholder wish waiting for its real message.",
      },
    ],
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
  return `${room.doorLead} ${ROOMS[room.next].arrivalTitle}`;
}

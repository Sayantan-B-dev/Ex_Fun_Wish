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

export type FrameContent = {
  id: string;
  caption: string;
  /** Flat colour shown while a photo loads, or in place of a missing photo. */
  tone: string;
  /** Root-relative path under `public/`. Omit to keep the frame as a placeholder. */
  image?: string;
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
  frames: readonly FrameContent[];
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
      wall: "#3d4868",
      wallAccent: "#7f9c94",
      floor: "#8a5b43",
      ceiling: "#2b3047",
      trim: "#c99b52",
      light: "#ffe1b8",
      text: "#f6ebdd",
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
      wall: "#f0c4b0",
      wallAccent: "#f08e91",
      floor: "#a9705c",
      ceiling: "#f6ebdd",
      trim: "#c99b52",
      light: "#fff0d0",
      text: "#3c2630",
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
      wall: "#5d5478",
      wallAccent: "#b9a7d9",
      floor: "#7c5b4e",
      ceiling: "#46405c",
      trim: "#c99b52",
      light: "#eadcff",
      text: "#f6ebdd",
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

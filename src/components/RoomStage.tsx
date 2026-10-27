"use client";

import type { ReactNode } from "react";
import type { NoteContent, RoomContent } from "@/content/rooms";
import type { CakeControl } from "./Cake";
import { Door } from "./Door";
import {
  BACK_WALL_INNER_Z,
  ROOM_DIMENSIONS,
  RoomShell,
} from "./RoomShell";
import { WallText } from "./WallText";

const TEXT_PADDING_LEFT = 0.55;
const TEXT_WIDTH = 5.4;
const TEXT_X = -ROOM_DIMENSIONS.width / 2 + TEXT_PADDING_LEFT + TEXT_WIDTH / 2;

export type RoomViewProps = {
  room: RoomContent;
  onEnter: () => void;
  /** Opens a sticky note as a card over the room. */
  onReadNote: (note: NoteContent) => void;
  focused?: boolean;
  opening?: boolean;
  /** Only the birthday room renders a cake, but the shared props stay uniform. */
  cake?: CakeControl;
  paused?: boolean;
  onPetCat?: () => void;
  onCatLookChange?: (active: boolean) => void;
  onBalloonPop?: () => void;
  /** The wishes room's space screen reports when its movie is running. */
  onTheaterChange?: (playing: boolean) => void;
};

// The stage places the door and the wall copy; the notes are read by the room
// itself, so it does not take the note handler.
type RoomStageProps = Omit<RoomViewProps, "onReadNote"> & {
  children?: ReactNode;
};

export function RoomStage({
  room,
  onEnter,
  focused,
  opening,
  children,
}: RoomStageProps) {
  return (
    <RoomShell
      palette={room.palette}
      wallTexture={room.wallTexture}
      window={room.window}
      space={room.space}
    >
      {/* The wall copy stays in a compact band above the gallery: the title and
          intro now sit clear of the enlarged photo frames and the crown. */}
      <WallText
        text={room.title}
        position={[TEXT_X, 3.9, BACK_WALL_INNER_Z + 0.02]}
        size={[TEXT_WIDTH, 0.56]}
        fontSize={68}
        fontWeight={700}
        color={room.palette.text}
        align="left"
      />

      <mesh position={[TEXT_X - 1.7, 3.19, BACK_WALL_INNER_Z + 0.015]}>
        {/* <planeGeometry args={[2.4, 0.025]} /> */}
        <meshBasicMaterial
          color={room.palette.wallAccent}
          transparent
          opacity={0.85}
        />
      </mesh>

      <WallText
        text={room.intro}
        position={[TEXT_X, 3.22, BACK_WALL_INNER_Z + 0.02]}
        size={[TEXT_WIDTH, 0.48]}
        fontSize={32}
        fontWeight={700}
        color={room.palette.text}
        opacity={0.95}
        align="left"
      />

      {children}

      <Door
        room={room}
        onEnter={onEnter}
        focused={focused}
        opening={opening}
      />
    </RoomShell>
  );
}

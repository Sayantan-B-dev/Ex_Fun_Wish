"use client";

import type { ReactNode } from "react";
import type { NoteContent, RoomContent } from "@/content/rooms";
import type { CakeControl } from "./Cake";
import { Door } from "./Door";
import { BACK_WALL_INNER_Z, RoomShell } from "./RoomShell";
import { WallText } from "./WallText";

export type RoomViewProps = {
  room: RoomContent;
  onEnter: () => void;
  /** Opens a sticky note as a card over the room. */
  onReadNote: (note: NoteContent) => void;
  focused?: boolean;
  opening?: boolean;
  /** Only the birthday room renders a cake, but the shared props stay uniform. */
  cake?: CakeControl;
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
    >
      <WallText
        text={room.title}
        position={[0, 3.82, BACK_WALL_INNER_Z + 0.02]}
        size={[5.6, 1.0]}
        fontSize={108}
        fontWeight={700}
        color={room.palette.text}
      />

      <mesh position={[0, 3.28, BACK_WALL_INNER_Z + 0.015]}>
        <planeGeometry args={[2.4, 0.025]} />
        <meshBasicMaterial
          color={room.palette.wallAccent}
          transparent
          opacity={0.85}
        />
      </mesh>

      <WallText
        text={room.intro}
        position={[0, 2.92, BACK_WALL_INNER_Z + 0.02]}
        size={[4.2, 0.7]}
        fontSize={50}
        fontWeight={700}
        color={room.palette.text}
        opacity={0.95}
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

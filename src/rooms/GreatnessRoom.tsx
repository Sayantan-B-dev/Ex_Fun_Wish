"use client";

import type { RoomViewProps } from "@/components/RoomStage";
import { RoomStage } from "@/components/RoomStage";
import { WanderingCats } from "@/components/WanderingCats";
import { PictureFrame } from "@/components/PictureFrame";
import { Model } from "@/components/Model";
import { BACK_WALL_INNER_Z } from "@/components/RoomShell";
import { StickyNote } from "@/components/StickyNote";
import { MODELS } from "@/content/models";
import { GREATNESS_CHAIR, GREATNESS_TABLE } from "@/content/layout";

const FRAME_POSITIONS: [number, number, number][] = [
  [-3.6, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-2.05, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-0.5, 1.62, BACK_WALL_INNER_Z + 0.07],
];

const NOTE_X = GREATNESS_TABLE.x + 0.28;
const NOTE_Z = GREATNESS_TABLE.z + 0.42;

const BOOKCASE = MODELS.bookcase;
const CLASSIC_TABLE = MODELS.classicTable;
const CHAIR = MODELS.chair;
const BOOKS = MODELS.books;

export function GreatnessRoom({
  room,
  onEnter,
  onReadNote,
  focused,
  opening,
  onPetCat,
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
          size={[1.3, 1.5]}
          image={frame.image}
          caption={frame.caption}
        />
      ))}

      <WanderingCats onPet={onPetCat} />

      <Model
        url={BOOKCASE}
        fit="height"
        size={2.7}
        position={[4.62, 0, 0.2]}
        rotation={[0, -Math.PI / 2, 0]}
        merge
      />

      {/* The reading table sits against the left wall, opposite the bookcase,
          with the chair pulled up to its room-facing side. */}
      <Model
        url={CLASSIC_TABLE}
        fit="height"
        size={GREATNESS_TABLE.height}
        position={[GREATNESS_TABLE.x, 0, GREATNESS_TABLE.z]}
      />

      <Model
        url={CHAIR}
        fit="height"
        size={GREATNESS_CHAIR.height}
        position={[GREATNESS_CHAIR.x, 0, GREATNESS_CHAIR.z]}
        rotation={[0, -Math.PI / 2, 0]}
        merge
        shadows={false}
      />

      <Model
        url={BOOKS}
        fit="width"
        size={0.8}
        position={[GREATNESS_TABLE.x - 0.04, GREATNESS_TABLE.height, GREATNESS_TABLE.z - 0.05]}
        rotation={[0, 0.42, 0]}
        shadows={false}
      />

      {room.notes.map((note) => (
        <StickyNote
          key={note.id}
          note={note}
          position={[NOTE_X, GREATNESS_TABLE.height + 0.006, NOTE_Z]}
          yaw={-0.5}
          size={0.24}
          onRead={onReadNote}
        />
      ))}
    </RoomStage>
  );
}

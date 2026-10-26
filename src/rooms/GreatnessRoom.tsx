"use client";

import type { RoomViewProps } from "@/components/RoomStage";
import { RoomStage } from "@/components/RoomStage";
import { PictureFrame } from "@/components/PictureFrame";
import { Model } from "@/components/Model";
import { BACK_WALL_INNER_Z } from "@/components/RoomShell";
import { StickyNote } from "@/components/StickyNote";
import { GREATNESS_TABLE } from "@/content/layout";

const FRAME_POSITIONS: [number, number, number][] = [
  [-3.6, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-2.05, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-0.5, 1.62, BACK_WALL_INNER_Z + 0.07],
];

const NOTE_X = GREATNESS_TABLE.x + 0.28;
const NOTE_Z = GREATNESS_TABLE.z + 0.42;

const BOOKCASE = "/modles/antique_wooden_bookcase_-_game_model.glb";
const CLASSIC_TABLE = "/modles/classic_table.glb";
const BOOKS = "/modles/books_and_magazines.glb";

/** Everything the next room should warm up while the visitor is still here. */
export const GREATNESS_MODELS = [
  BOOKCASE,
  CLASSIC_TABLE,
  BOOKS,
];

export function GreatnessRoom({
  room,
  onEnter,
  onReadNote,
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
          image={frame.image}
          caption={frame.caption}
        />
      ))}

      <Model
        url={BOOKCASE}
        fit="height"
        size={2.7}
        position={[4.62, 0, 0.2]}
        rotation={[0, -Math.PI / 2, 0]}
        merge
      />

      {/* The reading table sits under the gallery wall, its books squared up
          on the top so nothing floats. */}
      <Model
        url={CLASSIC_TABLE}
        fit="height"
        size={GREATNESS_TABLE.height}
        position={[GREATNESS_TABLE.x, 0, GREATNESS_TABLE.z]}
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

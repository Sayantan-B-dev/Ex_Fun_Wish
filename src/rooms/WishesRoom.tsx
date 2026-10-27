"use client";

import type { RoomViewProps } from "@/components/RoomStage";
import { RoomStage } from "@/components/RoomStage";
import { FloatingCats } from "@/components/FloatingCats";
import { SpaceTheater } from "@/components/SpaceTheater";
import { PictureFrame } from "@/components/PictureFrame";
import { Model } from "@/components/Model";
import { BACK_WALL_INNER_Z } from "@/components/RoomShell";
import { StickyNote } from "@/components/StickyNote";
import { MODELS } from "@/content/models";
import { WISHES_TABLE } from "@/content/layout";

const FRAME_POSITIONS: [number, number, number][] = [
  [-3.65, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-2.05, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-0.45, 1.62, BACK_WALL_INNER_Z + 0.07],
];

const TABLE = MODELS.victorianTable;
const CANDLE = MODELS.candle;
const CANDLE_CLUSTER = MODELS.candleCluster;
const HIDE_WEB = /web/i;

/** The table sits a touch under the modelled top, so wax meets wood. */
const SEAT = WISHES_TABLE.height - 0.01;
/** Notes sit on the top, fanned out so each is its own target. */
const NOTE_Y = WISHES_TABLE.height + 0.006;
const NOTE_SPOTS = [
  { x: WISHES_TABLE.x - 0.27, z: WISHES_TABLE.z - 0.02, yaw: -0.24, paper: "#f6e6a8" },
  { x: WISHES_TABLE.x, z: WISHES_TABLE.z + 0.05, yaw: 0.06, paper: "#f4cfc7" },
  { x: WISHES_TABLE.x + 0.27, z: WISHES_TABLE.z - 0.04, yaw: 0.28, paper: "#cfe1ef" },
] as const;

export function WishesRoom({
  room,
  onEnter,
  onReadNote,
  focused,
  opening,
  paused,
  onCatLookChange,
  onTheaterChange,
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

      <FloatingCats paused={paused} onLookChange={onCatLookChange} />

      <SpaceTheater onPlayingChange={onTheaterChange} />

      <Model
        url={TABLE}
        fit="height"
        size={WISHES_TABLE.height}
        position={[WISHES_TABLE.x, 0, WISHES_TABLE.z]}
        rotation={[0, Math.PI / 2, 0]}
      />

      <Model
        url={CANDLE}
        fit="height"
        size={0.46}
        position={[WISHES_TABLE.x - 0.6, SEAT, WISHES_TABLE.z + 0.06]}
        shadows={false}
      />

      <Model
        url={CANDLE_CLUSTER}
        fit="height"
        size={0.28}
        hide={HIDE_WEB}
        position={[WISHES_TABLE.x + 0.5, SEAT, WISHES_TABLE.z + 0.04]}
        shadows={false}
      />

      {room.notes.map((note, index) => {
        const spot = NOTE_SPOTS[index % NOTE_SPOTS.length];
        return (
          <StickyNote
            key={note.id}
            note={note}
            position={[spot.x, NOTE_Y, spot.z]}
            yaw={spot.yaw}
            paper={spot.paper}
            size={0.2}
            onRead={onReadNote}
          />
        );
      })}
    </RoomStage>
  );
}

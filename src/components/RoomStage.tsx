"use client";

import type { ReactNode } from "react";
import type { RoomContent } from "@/content/rooms";
import type { CakeControl } from "./Cake";
import { Door } from "./Door";
import { BACK_WALL_INNER_Z, RoomShell } from "./RoomShell";
import { WallText } from "./WallText";

export type RoomViewProps = {
  room: RoomContent;
  onEnter: () => void;
  focused?: boolean;
  opening?: boolean;
  /** Only the birthday room renders a cake, but the shared props stay uniform. */
  cake?: CakeControl;
};

type RoomStageProps = RoomViewProps & {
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
    <RoomShell palette={room.palette}>
      <WallText
        text={room.title}
        position={[0, 3.86, BACK_WALL_INNER_Z + 0.02]}
        size={[5.6, 0.8]}
        fontSize={66}
        fontWeight={600}
        color={room.palette.text}
      />

      <mesh position={[0, 3.42, BACK_WALL_INNER_Z + 0.015]}>
        <planeGeometry args={[2.4, 0.025]} />
        <meshBasicMaterial
          color={room.palette.wallAccent}
          transparent
          opacity={0.85}
        />
      </mesh>

      <WallText
        text={room.intro}
        position={[-0.55, 3.12, BACK_WALL_INNER_Z + 0.02]}
        size={[4.2, 0.52]}
        fontSize={24}
        fontWeight={400}
        color={room.palette.text}
        opacity={0.78}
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

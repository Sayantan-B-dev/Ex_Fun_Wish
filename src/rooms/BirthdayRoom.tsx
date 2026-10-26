"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { Group } from "three";
import type { RoomViewProps } from "@/components/RoomStage";
import { RoomStage } from "@/components/RoomStage";
import { PictureFrame } from "@/components/PictureFrame";
import { Cake, CAKE_TABLE_HEIGHT, CAKE_TABLE_MODEL, CAKE_X, CAKE_Z } from "@/components/Cake";
import { Model } from "@/components/Model";
import { BACK_WALL_INNER_Z } from "@/components/RoomShell";

const FRAME_POSITIONS: [number, number, number][] = [
  [-3.4, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-1.75, 1.62, BACK_WALL_INNER_Z + 0.07],
];

const BALLOONS = "/modles/teal_balloon_times_five.glb";
/** Bottom of the bunch; the model's own height is BALLOON_SIZE on top. */
const BALLOON_HEIGHT = 1.05;
const BALLOON_SIZE = 3.1;
/** Centre of the drift; the path stays well inside the walls from here. */
const BALLOON_X = 1.6;
const BALLOON_Z = -3;
const DRIFT_X = 1.2;
const DRIFT_Z = 1.2;

/** Everything the next room should warm up while the visitor is still here. */
export const BIRTHDAY_MODELS = [BALLOONS, CAKE_TABLE_MODEL, "/modles/cake.glb"];

/**
 * The bunch wanders the room on its own: two out-of-phase figures per axis keep
 * the path from visibly repeating, and the height bobs separately. Plain time
 * functions mean there is no state to keep in step, so it costs almost nothing.
 */
export function Balloons() {
  const groupRef = useRef<Group>(null);
  const reduceMotion = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group || reduceMotion.current) return;

    const time = clock.elapsedTime;

    group.position.set(
      BALLOON_X + Math.sin(time * 0.23) * DRIFT_X + Math.sin(time * 0.09 + 1.7) * 0.4,
      BALLOON_HEIGHT + Math.sin(time * 0.31 + 0.4) * 0.18,
      BALLOON_Z + Math.cos(time * 0.19) * DRIFT_Z + Math.sin(time * 0.07 + 0.9) * 0.45,
    );
    group.rotation.z = Math.sin(time * 0.33) * 0.05;
    group.rotation.x = Math.cos(time * 0.27) * 0.04;
  });

  return (
    <group ref={groupRef} position={[BALLOON_X, BALLOON_HEIGHT, BALLOON_Z]}>
      <Model url={BALLOONS} fit="height" size={BALLOON_SIZE} />
    </group>
  );
}

export function BirthdayRoom({
  room,
  onEnter,
  focused,
  opening,
  cake,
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
          size={[1.25, 1.5]}
          image={frame.image}
          caption={frame.caption}
        />
      ))}

      <Balloons />

      <Model
        url={CAKE_TABLE_MODEL}
        fit="height"
        size={CAKE_TABLE_HEIGHT}
        position={[CAKE_X, 0, CAKE_Z]}
      />

      {cake ? <Cake cake={cake} accent={room.palette.wallAccent} /> : null}
    </RoomStage>
  );
}

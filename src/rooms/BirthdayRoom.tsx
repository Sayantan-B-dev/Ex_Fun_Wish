"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Vector3, type BufferAttribute, type Group, type LineSegments } from "three";
import type { RoomViewProps } from "@/components/RoomStage";
import { RoomStage } from "@/components/RoomStage";
import { PictureFrame } from "@/components/PictureFrame";
import { Cake, CAKE_TABLE_HEIGHT, CAKE_TABLE_MODEL, CAKE_X, CAKE_Z } from "@/components/Cake";
import { FloorBalls } from "@/components/FloorBalls";
import { Model } from "@/components/Model";
import { SparkleBurst } from "@/components/SparkleBurst";
import { BACK_WALL_INNER_Z, ROOM_DIMENSIONS } from "@/components/RoomShell";
import { FURNITURE } from "@/content/layout";

const FRAME_POSITIONS: [number, number, number][] = [
  [-3.4, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-1.75, 1.62, BACK_WALL_INNER_Z + 0.07],
  [-0.1, 1.62, BACK_WALL_INNER_Z + 0.07],
];

const BALLOON_COUNT = 12;
const BALLOON_RADIUS = 0.38;
const BALLOON_MAX_SPEED = 0.62;
const BALLOON_STEER = 1.65;
const BALLOON_DAMPING = 1.4;
const PLAYER_RADIUS = 0.38;
const BALLOON_SEPARATION = BALLOON_RADIUS * 2.12;
const X_LIMIT = ROOM_DIMENSIONS.width / 2 - BALLOON_RADIUS - 0.45;
// Keep the wall title, intro and door clear by holding the bunch off the back wall.
const BACK_LIMIT = BACK_WALL_INNER_Z + 1.45;
const FRONT_LIMIT = ROOM_DIMENSIONS.depth / 2 - BALLOON_RADIUS - 0.35;
const STRING_SEGMENTS = 8;
const STRING_START_Y = -0.5;
const STRING_LENGTH = 1.05;
const POP_RANGE = 4.2;
// A drag across the look pad should not pop a balloon.
const TAP_TOLERANCE = 6;
/** The aim point is the balloon body, not a wide cone around it. */
const POP_HIT_RADIUS = BALLOON_RADIUS * 1.04;

const BALLOON_COLORS = [
  "#ff6f91",
  "#ff9f68",
  "#ffd166",
  "#8ee6a8",
  "#6fd6e6",
  "#89a7ff",
  "#c6a4ff",
  "#ff8fc7",
  "#7ce7d5",
  "#ffb3c1",
  "#b8e986",
  "#ffc4e1",
];

type BalloonState = {
  color: string;
  position: Vector3;
  velocity: Vector3;
  target: Vector3;
  retargetAt: number;
  height: number;
  heightVelocity: number;
  phase: number;
  speed: number;
  facing: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  spawnAt: number;
};

function seeded(seed: number) {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function blockedByFurniture(x: number, z: number) {
  for (const box of FURNITURE.birthday) {
    if (
      Math.abs(x - box.x) < box.width / 2 + BALLOON_RADIUS &&
      Math.abs(z - box.z) < box.depth / 2 + BALLOON_RADIUS
    ) {
      return true;
    }
  }

  return false;
}

function pushOutOfFurniture(position: Vector3) {
  for (const box of FURNITURE.birthday) {
    const halfWidth = box.width / 2 + BALLOON_RADIUS;
    const halfDepth = box.depth / 2 + BALLOON_RADIUS;
    const offsetX = position.x - box.x;
    const offsetZ = position.z - box.z;
    if (Math.abs(offsetX) >= halfWidth || Math.abs(offsetZ) >= halfDepth) {
      continue;
    }

    const pushX = halfWidth - Math.abs(offsetX);
    const pushZ = halfDepth - Math.abs(offsetZ);
    if (pushX < pushZ) {
      position.x += Math.sign(offsetX || 1) * pushX;
    } else {
      position.z += Math.sign(offsetZ || 1) * pushZ;
    }
  }
}

function chooseTarget(target: Vector3, from: Vector3) {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const x = -X_LIMIT + Math.random() * X_LIMIT * 2;
    const z = BACK_LIMIT + Math.random() * (FRONT_LIMIT - BACK_LIMIT);
    const y = 1.4 + Math.random() * 1.85;

    if (blockedByFurniture(x, z)) continue;
    if (Math.hypot(x - from.x, z - from.z) < 1.1) continue;

    target.set(x, y, z);
    return;
  }

  target.set(from.x, from.y, from.z);
}

function keepBalloonInRoom(balloon: BalloonState) {
  const { position, velocity } = balloon;

  if (position.x < -X_LIMIT) {
    position.x = -X_LIMIT;
    velocity.x = Math.abs(velocity.x) * 0.6;
  } else if (position.x > X_LIMIT) {
    position.x = X_LIMIT;
    velocity.x = -Math.abs(velocity.x) * 0.6;
  }

  if (position.z < BACK_LIMIT) {
    position.z = BACK_LIMIT;
    velocity.z = Math.abs(velocity.z) * 0.6;
  } else if (position.z > FRONT_LIMIT) {
    position.z = FRONT_LIMIT;
    velocity.z = -Math.abs(velocity.z) * 0.6;
  }
}

/** Push overlapping balloons apart so their surfaces never pass through. */
function separateBalloons(balloons: BalloonState[]) {
  for (let pass = 0; pass < 2; pass += 1) {
    for (let a = 0; a < balloons.length; a += 1) {
      for (let b = a + 1; b < balloons.length; b += 1) {
        const first = balloons[a];
        const second = balloons[b];
        const dx = second.position.x - first.position.x;
        const dz = second.position.z - first.position.z;
        const dy = second.height - first.height;
        const distanceSq = dx * dx + dy * dy + dz * dz;

        if (distanceSq >= BALLOON_SEPARATION * BALLOON_SEPARATION) continue;

        const distance = Math.sqrt(distanceSq) || 0.001;
        const horizontal = Math.hypot(dx, dz);
        const nx = horizontal > 0.001 ? dx / horizontal : 1;
        const nz = horizontal > 0.001 ? dz / horizontal : 0;
        const correction = (BALLOON_SEPARATION - distance) / 2;

        first.position.x -= nx * correction;
        first.position.z -= nz * correction;
        second.position.x += nx * correction;
        second.position.z += nz * correction;

        const relative =
          (second.velocity.x - first.velocity.x) * nx +
          (second.velocity.z - first.velocity.z) * nz;
        if (relative < 0) {
          const impulse = -relative * 0.55;
          first.velocity.x -= nx * impulse;
          first.velocity.z -= nz * impulse;
          second.velocity.x += nx * impulse;
          second.velocity.z += nz * impulse;
        }
      }
    }
  }
}

function createBalloons() {
  const random = seeded(0x8badf00d);
  const balloons: BalloonState[] = [];

  for (let index = 0; index < BALLOON_COUNT; index += 1) {
    const angle = (index / BALLOON_COUNT) * Math.PI * 2 + (random() - 0.5) * 0.7;
    const radiusX = 1.2 + random() * 2.9;
    const radiusZ = 1.4 + random() * 3.8;
    const position = new Vector3(
      clamp(Math.cos(angle) * radiusX, -X_LIMIT, X_LIMIT),
      0,
      clamp(Math.sin(angle) * radiusZ, BACK_LIMIT, FRONT_LIMIT),
    );

    pushOutOfFurniture(position);

    const height = 1.85 + random() * 1.1;
    balloons.push({
      color: BALLOON_COLORS[index % BALLOON_COLORS.length],
      position,
      velocity: new Vector3(),
      target: new Vector3(
        position.x,
        1.4 + random() * 1.85,
        position.z,
      ),
      retargetAt: 0,
      height,
      heightVelocity: 0,
      phase: random() * Math.PI * 2,
      speed: 0.8 + random() * 0.5,
      facing: random() * Math.PI * 2,
      spinX: (random() - 0.5) * 0.14,
      spinY: (random() - 0.5) * 0.22,
      spinZ: (random() - 0.5) * 0.14,
      spawnAt: -10,
    });
  }

  return balloons;
}

function respawnBalloon(balloon: BalloonState, time: number) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const x = -X_LIMIT + Math.random() * X_LIMIT * 2;
    const z = BACK_LIMIT + Math.random() * (FRONT_LIMIT - BACK_LIMIT);
    if (blockedByFurniture(x, z)) continue;

    balloon.position.set(x, 0, z);
    pushOutOfFurniture(balloon.position);
    break;
  }

  const height = 1.85 + Math.random() * 1.1;
  balloon.velocity.set(0, 0, 0);
  balloon.height = height;
  balloon.heightVelocity = 0;
  balloon.target.set(
    balloon.position.x,
    1.4 + Math.random() * 1.85,
    balloon.position.z,
  );
  balloon.retargetAt = time + 1.5 + Math.random() * 2;
  balloon.phase = Math.random() * Math.PI * 2;
  balloon.speed = 0.8 + Math.random() * 0.5;
  balloon.color =
    BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
  balloon.facing = Math.random() * Math.PI * 2;
  balloon.spinX = (Math.random() - 0.5) * 0.14;
  balloon.spinY = (Math.random() - 0.5) * 0.22;
  balloon.spinZ = (Math.random() - 0.5) * 0.14;
  balloon.spawnAt = time;
}

function updateString(
  line: LineSegments | null,
  balloon: BalloonState,
  time: number,
  reducedMotion: boolean,
) {
  if (!line) return;

  const attribute = line.geometry.getAttribute("position") as BufferAttribute;
  const points = attribute.array as Float32Array;

  for (let segment = 0; segment < STRING_SEGMENTS; segment += 1) {
    for (let end = 0; end < 2; end += 1) {
      const along = (segment + end) / STRING_SEGMENTS;
      const offset = (segment * 2 + end) * 3;
      const air = reducedMotion ? 0.2 : 1;
      const trail = 0.13 * along * air;
      const sway =
        Math.sin(time * 2.3 + balloon.phase + along * 3.8) *
        0.07 *
        along *
        air;
      const drift =
        Math.cos(time * 1.5 + balloon.phase * 1.7 + along * 2.7) *
        0.05 *
        along *
        air;

      // The lower string lags against the balloon's drift, so moving balloons
      // comb the thread backward through the air.
      points[offset] = -balloon.velocity.x * trail + sway;
      points[offset + 1] = STRING_START_Y - STRING_LENGTH * along;
      points[offset + 2] = -balloon.velocity.z * trail + drift;
    }
  }

  attribute.needsUpdate = true;
}

type BalloonBurst = {
  id: number;
  position: [number, number, number];
  color: string;
};

/**
 * Twelve loose balloons wander independently around the room. Each one has its
 * own colour and its own thread; the thread bends in the air and trails the
 * balloon's drift. The walker nudges them aside instead of passing through.
 */
type BalloonsProps = {
  paused?: boolean;
  onPop?: () => void;
};

export function Balloons({ paused = false, onPop }: BalloonsProps) {
  const groupRefs = useRef<Array<Group | null>>([]);
  const lineRefs = useRef<Array<LineSegments | null>>([]);
  const reducedMotion = useRef(false);
  const pausedRef = useRef(paused);
  const timeRef = useRef(0);
  const nearestRef = useRef<number | null>(null);
  const toBalloon = useRef(new Vector3());
  const look = useRef(new Vector3());
  const burstId = useRef(0);
  const burstTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const [nearestIndex, setNearestIndex] = useState<number | null>(null);
  const [coarsePointer, setCoarsePointer] = useState(false);
  const [bursts, setBursts] = useState<BalloonBurst[]>([]);
  const balloons = useMemo(() => createBalloons(), []);
  const stringPoints = useMemo(
    () =>
      Array.from({ length: BALLOON_COUNT }, () => {
        const points = new Float32Array(STRING_SEGMENTS * 2 * 3);
        for (let segment = 0; segment < STRING_SEGMENTS; segment += 1) {
          for (let end = 0; end < 2; end += 1) {
            const offset = (segment * 2 + end) * 3;
            points[offset + 1] =
              STRING_START_Y -
              STRING_LENGTH * ((segment + end) / STRING_SEGMENTS);
          }
        }
        return points;
      }),
    [],
  );

  useEffect(() => {
    reducedMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setCoarsePointer(window.matchMedia("(pointer: coarse)").matches);

    const timers = burstTimers.current;
    return () => {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      nearestRef.current = null;
      setNearestIndex(null);
    }
  }, [paused]);

  const popBalloon = useCallback(
    (index: number) => {
      const balloon = balloons[index];
      const group = groupRefs.current[index];
      if (!balloon || !group || pausedRef.current) return;

      const position: [number, number, number] = [
        group.position.x,
        group.position.y,
        group.position.z,
      ];
      group.scale.setScalar(0.001);
      const id = ++burstId.current;
      setBursts((current) => [
        ...current,
        { id, position, color: balloon.color },
      ]);
      const timer = setTimeout(() => {
        setBursts((current) => current.filter((burst) => burst.id !== id));
        burstTimers.current.delete(timer);
      }, 1000);
      burstTimers.current.add(timer);

      respawnBalloon(balloon, timeRef.current);
      nearestRef.current = null;
      setNearestIndex(null);
      onPop?.();
    },
    [balloons, onPop],
  );

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!document.pointerLockElement) return;
      if (pausedRef.current || nearestRef.current === null) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      popBalloon(nearestRef.current);
    };

    window.addEventListener("click", handleClick, true);
    return () => window.removeEventListener("click", handleClick, true);
  }, [popBalloon]);

  useFrame(({ camera, clock }, delta) => {
    const step = Math.min(delta, 0.05);
    const time = clock.elapsedTime;
    timeRef.current = time;

    for (let index = 0; index < balloons.length; index += 1) {
      const balloon = balloons[index];
      const position = balloon.position;
      const velocity = balloon.velocity;

      const motion = reducedMotion.current ? 0.45 : 1;
      const reached =
        Math.hypot(
          position.x - balloon.target.x,
          position.z - balloon.target.z,
        ) < 0.42 &&
        Math.abs(balloon.height - balloon.target.y) < 0.34;
      if (time > balloon.retargetAt || reached) {
        chooseTarget(balloon.target, position);
        balloon.retargetAt = time + 2.2 + Math.random() * 3 / motion;
      }

      velocity.x +=
        (balloon.target.x - position.x) *
        BALLOON_STEER *
        balloon.speed *
        step *
        motion;
      velocity.z +=
        (balloon.target.z - position.z) *
        BALLOON_STEER *
        balloon.speed *
        step *
        motion;
      balloon.heightVelocity +=
        (balloon.target.y - balloon.height) *
        BALLOON_STEER *
        0.8 *
        balloon.speed *
        step *
        motion;
      balloon.heightVelocity *= Math.exp(-BALLOON_DAMPING * 0.65 * step);
      balloon.height += balloon.heightVelocity * step;
      balloon.height = clamp(balloon.height, 1.35, 3.4);

      const damping = Math.exp(-BALLOON_DAMPING * step);
      velocity.x *= damping;
      velocity.z *= damping;

      const speed = Math.hypot(velocity.x, velocity.z);
      if (speed > BALLOON_MAX_SPEED) {
        velocity.x = (velocity.x / speed) * BALLOON_MAX_SPEED;
        velocity.z = (velocity.z / speed) * BALLOON_MAX_SPEED;
      }

      position.x += velocity.x * step;
      position.z += velocity.z * step;

      const awayX = position.x - camera.position.x;
      const awayZ = position.z - camera.position.z;
      const away = Math.hypot(awayX, awayZ);
      const clearance = BALLOON_RADIUS + PLAYER_RADIUS;
      if (away < clearance) {
        const nx = away > 0.001 ? awayX / away : 1;
        const nz = away > 0.001 ? awayZ / away : 0;
        position.x = camera.position.x + nx * clearance;
        position.z = camera.position.z + nz * clearance;
        const push = 0.9 + (clearance - away) * 2;
        velocity.x = nx * push;
        velocity.z = nz * push;
      }

      for (const box of FURNITURE.birthday) {
        const halfWidth = box.width / 2 + BALLOON_RADIUS;
        const halfDepth = box.depth / 2 + BALLOON_RADIUS;
        const offsetX = position.x - box.x;
        const offsetZ = position.z - box.z;
        if (Math.abs(offsetX) >= halfWidth || Math.abs(offsetZ) >= halfDepth) {
          continue;
        }

        const pushX = halfWidth - Math.abs(offsetX);
        const pushZ = halfDepth - Math.abs(offsetZ);
        if (pushX < pushZ) {
          const side = Math.sign(offsetX || 1);
          position.x += side * pushX;
          velocity.x = side * Math.abs(velocity.x) * 0.6;
        } else {
          const side = Math.sign(offsetZ || 1);
          position.z += side * pushZ;
          velocity.z = side * Math.abs(velocity.z) * 0.6;
        }
      }

      keepBalloonInRoom(balloon);
    }

    separateBalloons(balloons);

    for (let index = 0; index < balloons.length; index += 1) {
      const balloon = balloons[index];
      pushOutOfFurniture(balloon.position);
      keepBalloonInRoom(balloon);

      const group = groupRefs.current[index];
      if (group) {
        const motion = reducedMotion.current ? 0.45 : 1;
        const swayX =
          motion *
          (Math.sin(time * 0.37 + balloon.phase * 1.2) * 0.14 +
            Math.cos(time * 0.19 + balloon.phase) * 0.06);
        const swayZ =
          motion *
          (Math.cos(time * 0.31 + balloon.phase * 1.6) * 0.13 +
            Math.sin(time * 0.17 + balloon.phase) * 0.06);
        const bobY =
          motion *
          (Math.sin(time * 0.52 + balloon.phase) * 0.22 +
            Math.cos(time * 0.23 + balloon.phase * 2.1) * 0.09);

        group.position.set(
          balloon.position.x + swayX,
          balloon.height + bobY,
          balloon.position.z + swayZ,
        );

        if (reducedMotion.current) {
          group.rotation.set(0, balloon.facing, 0);
          group.scale.setScalar(1);
        } else {
          group.rotation.x =
            balloon.velocity.z * 0.16 +
            Math.sin(time * 0.6 + balloon.phase) * 0.08 +
            time * balloon.spinX;
          group.rotation.y = balloon.facing + time * balloon.spinY;
          group.rotation.z =
            -balloon.velocity.x * 0.16 +
            Math.cos(time * 0.5 + balloon.phase) * 0.08 +
            time * balloon.spinZ;
          const grow = clamp((time - balloon.spawnAt) / 0.32, 0, 1);
          group.scale.setScalar(grow);
        }
      }

      updateString(
        lineRefs.current[index],
        balloon,
        time,
        reducedMotion.current,
      );
    }

    let nearest: number | null = null;
    let nearestDistance = POP_RANGE;

    if (!pausedRef.current) {
      camera.getWorldDirection(look.current);

      for (let index = 0; index < balloons.length; index += 1) {
        const group = groupRefs.current[index];
        if (!group || time - balloons[index].spawnAt < 0.35) continue;

        toBalloon.current.subVectors(group.position, camera.position);
        const distance = toBalloon.current.length();
        if (distance < 0.001 || distance >= nearestDistance) continue;

        const depth = toBalloon.current.dot(look.current);
        const lateralSq = toBalloon.current.lengthSq() - depth * depth;
        if (depth <= 0 || lateralSq > POP_HIT_RADIUS * POP_HIT_RADIUS) {
          continue;
        }

        nearestDistance = distance;
        nearest = index;
      }
    }

    if (nearest !== nearestRef.current) {
      nearestRef.current = nearest;
      setNearestIndex(nearest);
    }
  });

  return (
    <>
      {balloons.map((balloon, index) => (
        <group
          key={`balloon-${index}`}
          ref={(node) => {
            groupRefs.current[index] = node;
          }}
          position={[balloon.position.x, balloon.height, balloon.position.z]}
          onClick={(event) => {
            event.stopPropagation();
            if (event.delta > TAP_TOLERANCE) return;
            if (!coarsePointer || paused) return;
            if (nearestRef.current !== index) return;
            popBalloon(index);
          }}
        >
          <mesh scale={[1, 1.16, 1]}>
            <sphereGeometry args={[BALLOON_RADIUS, 18, 14]} />
            <meshStandardMaterial
              color={balloon.color}
              roughness={0.26}
              metalness={0.03}
            />
          </mesh>

          <mesh
            position={[0, -BALLOON_RADIUS * 1.16, 0]}
            rotation={[0, 0, Math.PI]}
          >
            <coneGeometry args={[0.075, 0.12, 8]} />
            <meshStandardMaterial
              color={balloon.color}
              roughness={0.4}
              metalness={0.02}
            />
          </mesh>

          <lineSegments
            ref={(node) => {
              lineRefs.current[index] = node;
            }}
            frustumCulled={false}
          >
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[stringPoints[index], 3]}
              />
            </bufferGeometry>
            <lineBasicMaterial
              color="#f1e4d2"
              transparent
              opacity={0.55}
              depthWrite={false}
            />
          </lineSegments>

          {nearestIndex === index && !paused ? (
            <Html
              position={[0, BALLOON_RADIUS * 1.9, 0]}
              center
              zIndexRange={[10, 0]}
              style={{ pointerEvents: "none" }}
            >
              <div className="glass-chip whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium tracking-wide text-[#f6ebdd]">
                {coarsePointer ? "Tap to pop" : "Click to pop"}
              </div>
            </Html>
          ) : null}
        </group>
      ))}

      {bursts.map((burst) => (
        <SparkleBurst
          key={`burst-${burst.id}`}
          position={burst.position}
          color={burst.color}
        />
      ))}
    </>
  );
}

export function BirthdayRoom({
  room,
  onEnter,
  focused,
  opening,
  cake,
  paused,
  onBalloonPop,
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
          size={[1.35, 1.6]}
          image={frame.image}
          caption={frame.caption}
        />
      ))}

      <Balloons paused={paused} onPop={onBalloonPop} />
      <FloorBalls />

      <Model
        url={CAKE_TABLE_MODEL}
        fit="height"
        size={CAKE_TABLE_HEIGHT}
        position={[CAKE_X, 0, CAKE_Z]}
      />

      {cake ? <Cake cake={cake} /> : null}
    </RoomStage>
  );
}

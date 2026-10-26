"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, Object3D, Vector3, type InstancedMesh } from "three";
import { FURNITURE } from "@/content/layout";
import { BACK_WALL_INNER_Z, ROOM_DIMENSIONS } from "./RoomShell";

const BALL_COUNT = 200;
const PLAYER_RADIUS = 0.36;
const MIN_RADIUS = 0.06;
const MAX_RADIUS = 0.16;
const MAX_SPEED = 3.2;
const DRAG = 1.55;
const WALL_BOUNCE = 0.72;
const FURNITURE_BOUNCE = 0.62;
const X_LIMIT = ROOM_DIMENSIONS.width / 2 - 0.45;
const BACK_LIMIT = BACK_WALL_INNER_Z + 0.55;
const FRONT_LIMIT = ROOM_DIMENSIONS.depth / 2 - 0.45;

const BALL_COLORS = [
  "#ff6f91",
  "#ffd166",
  "#8ee6a8",
  "#6fd6e6",
  "#89a7ff",
  "#c6a4ff",
  "#ff9f68",
  "#7ce7d5",
  "#ff8fc7",
  "#b8e986",
];

type Ball = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  color: string;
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

function blockedByFurniture(x: number, z: number, radius: number) {
  for (const box of FURNITURE.birthday) {
    if (
      Math.abs(x - box.x) < box.width / 2 + radius + 0.06 &&
      Math.abs(z - box.z) < box.depth / 2 + radius + 0.06
    ) {
      return true;
    }
  }

  return false;
}

function createBalls() {
  const random = seeded(0x51ee7);
  const balls: Ball[] = [];

  for (let index = 0; index < BALL_COUNT; index += 1) {
    const radius = MIN_RADIUS + random() * (MAX_RADIUS - MIN_RADIUS);
    let x = 0;
    let z = 0;
    let placed = false;

    for (let attempt = 0; attempt < 600; attempt += 1) {
      x = -X_LIMIT + random() * X_LIMIT * 2;
      z = BACK_LIMIT + random() * (FRONT_LIMIT - BACK_LIMIT);

      if (Math.hypot(x, z - 3.6) < 1.35) continue;
      if (blockedByFurniture(x, z, radius)) continue;
      if (
        balls.some(
          (ball) =>
            Math.hypot(x - ball.x, z - ball.z) <
            radius + ball.radius + 0.08,
        )
      ) {
        continue;
      }

      placed = true;
      break;
    }

    if (!placed) {
      x = -X_LIMIT + (index / BALL_COUNT) * X_LIMIT * 2;
      z = FRONT_LIMIT - (index % 4) * 0.8;
    }

    balls.push({
      x,
      z,
      vx: 0,
      vz: 0,
      radius,
      color: BALL_COLORS[Math.floor(random() * BALL_COLORS.length)],
    });
  }

  return balls;
}

function clampBall(
  ball: Ball,
  box: { x: number; z: number; width: number; depth: number },
) {
  const halfWidth = box.width / 2 + ball.radius;
  const halfDepth = box.depth / 2 + ball.radius;
  const offsetX = ball.x - box.x;
  const offsetZ = ball.z - box.z;

  if (Math.abs(offsetX) >= halfWidth || Math.abs(offsetZ) >= halfDepth) return;

  const pushX = halfWidth - Math.abs(offsetX);
  const pushZ = halfDepth - Math.abs(offsetZ);

  if (pushX < pushZ) {
    const side = Math.sign(offsetX || 1);
    ball.x += side * pushX;
    ball.vx = side * Math.abs(ball.vx) * FURNITURE_BOUNCE;
  } else {
    const side = Math.sign(offsetZ || 1);
    ball.z += side * pushZ;
    ball.vz = side * Math.abs(ball.vz) * FURNITURE_BOUNCE;
  }
}

export function FloorBalls() {
  const meshRef = useRef<InstancedMesh>(null);
  const balls = useMemo(() => createBalls(), []);
  const dummy = useMemo(() => new Object3D(), []);
  const color = useMemo(() => new Color(), []);
  const previousCamera = useRef(new Vector3());
  const cameraReady = useRef(false);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let index = 0; index < balls.length; index += 1) {
      const ball = balls[index];
      dummy.position.set(ball.x, ball.radius, ball.z);
      dummy.scale.setScalar(ball.radius);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, color.set(ball.color));
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [balls, color, dummy]);

  useFrame(({ camera }, delta) => {
    const step = Math.min(Math.max(delta, 0.001), 0.05);

    if (!cameraReady.current) {
      previousCamera.current.copy(camera.position);
      cameraReady.current = true;
    }

    const playerVx = (camera.position.x - previousCamera.current.x) / step;
    const playerVz = (camera.position.z - previousCamera.current.z) / step;
    const playerSpeed = Math.min(Math.hypot(playerVx, playerVz), 4);

    for (const ball of balls) {
      const drag = Math.exp(-DRAG * step);
      ball.vx *= drag;
      ball.vz *= drag;
      ball.x += ball.vx * step;
      ball.z += ball.vz * step;

      const offsetX = ball.x - camera.position.x;
      const offsetZ = ball.z - camera.position.z;
      const distance = Math.hypot(offsetX, offsetZ);
      const clearance = ball.radius + PLAYER_RADIUS;

      if (distance < clearance) {
        const nx = distance > 0.001 ? offsetX / distance : 1;
        const nz = distance > 0.001 ? offsetZ / distance : 0;
        ball.x = camera.position.x + nx * clearance;
        ball.z = camera.position.z + nz * clearance;

        const kick = Math.min(
          2.9,
          0.55 + playerSpeed * 1.25 + (clearance - distance) * 8,
        );
        ball.vx = nx * kick + playerVx * 0.3;
        ball.vz = nz * kick + playerVz * 0.3;
      }
    }

    for (let pass = 0; pass < 2; pass += 1) {
      for (let a = 0; a < balls.length; a += 1) {
        for (let b = a + 1; b < balls.length; b += 1) {
          const first = balls[a];
          const second = balls[b];
          const dx = second.x - first.x;
          const dz = second.z - first.z;
          const minDistance = first.radius + second.radius;
          const distanceSq = dx * dx + dz * dz;

          if (distanceSq >= minDistance * minDistance) continue;

          const distance = Math.sqrt(distanceSq) || 0.001;
          const nx = distanceSq > 0 ? dx / distance : 1;
          const nz = distanceSq > 0 ? dz / distance : 0;
          const overlap = (minDistance - distance) / 2;

          first.x -= nx * overlap;
          first.z -= nz * overlap;
          second.x += nx * overlap;
          second.z += nz * overlap;

          const relative =
            (second.vx - first.vx) * nx + (second.vz - first.vz) * nz;
          if (relative < 0) {
            const impulse = -relative * 0.55;
            first.vx -= nx * impulse;
            first.vz -= nz * impulse;
            second.vx += nx * impulse;
            second.vz += nz * impulse;
          }
        }
      }
    }

    for (const ball of balls) {
      for (const box of FURNITURE.birthday) clampBall(ball, box);

      if (ball.x < -X_LIMIT) {
        ball.x = -X_LIMIT;
        ball.vx = Math.abs(ball.vx) * WALL_BOUNCE;
      } else if (ball.x > X_LIMIT) {
        ball.x = X_LIMIT;
        ball.vx = -Math.abs(ball.vx) * WALL_BOUNCE;
      }

      if (ball.z < BACK_LIMIT) {
        ball.z = BACK_LIMIT;
        ball.vz = Math.abs(ball.vz) * WALL_BOUNCE;
      } else if (ball.z > FRONT_LIMIT) {
        ball.z = FRONT_LIMIT;
        ball.vz = -Math.abs(ball.vz) * WALL_BOUNCE;
      }

      const speed = Math.hypot(ball.vx, ball.vz);
      if (speed > MAX_SPEED) {
        ball.vx = (ball.vx / speed) * MAX_SPEED;
        ball.vz = (ball.vz / speed) * MAX_SPEED;
      } else if (speed < 0.015) {
        ball.vx = 0;
        ball.vz = 0;
      }
    }

    const mesh = meshRef.current;
    if (mesh) {
      for (let index = 0; index < balls.length; index += 1) {
        const ball = balls[index];
        dummy.position.set(ball.x, ball.radius, ball.z);
        dummy.scale.setScalar(ball.radius);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    previousCamera.current.copy(camera.position);
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, BALL_COUNT]}
      frustumCulled={false}
    >
      <sphereGeometry args={[1, 12, 10]} />
      <meshStandardMaterial roughness={0.34} metalness={0.04} />
    </instancedMesh>
  );
}

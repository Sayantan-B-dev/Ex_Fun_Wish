"use client";

import { PerspectiveCamera, PointerLockControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import {
  Euler,
  Vector3,
  type PerspectiveCamera as ThreePerspectiveCamera,
} from "three";
import { DOOR_CENTER } from "@/components/Door";
import {
  BACK_WALL_INNER_Z,
  ROOM_DIMENSIONS,
} from "@/components/RoomShell";
import type { RoomId } from "@/content/rooms";

const PLAYER_HEIGHT = 1.7;
const SPAWN_Z = 3.6;
const SPRINT_MULTIPLIER = 1.7;
const TOUCH_LOOK_SPEED = 0.0045;
const PLAYER_RADIUS = 0.35;
const X_LIMIT = ROOM_DIMENSIONS.width / 2 - PLAYER_RADIUS;
const BACK_LIMIT = BACK_WALL_INNER_Z + PLAYER_RADIUS;
const FRONT_LIMIT = ROOM_DIMENSIONS.depth / 2 - PLAYER_RADIUS;
const DOOR_RANGE = 3.4;
const AIM_THRESHOLD = 0.55;

const MOVE_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
]);

type PlayerControlsProps = {
  roomId: RoomId;
  onEnter: () => void;
  onFocusChange: (focused: boolean) => void;
  onLockChange: (locked: boolean) => void;
  sensitivity: number;
  moveSpeed: number;
  recentreKey: number;
  paused: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function PlayerControls({
  roomId,
  onEnter,
  onFocusChange,
  onLockChange,
  sensitivity,
  moveSpeed,
  recentreKey,
  paused,
}: PlayerControlsProps) {
  const size = useThree((state) => state.size);
  const gl = useThree((state) => state.gl);
  const cameraRef = useRef<ThreePerspectiveCamera>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const focusedRef = useRef(false);
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) keysRef.current = {};
  }, [paused]);

  const forward = useMemo(() => new Vector3(), []);
  const right = useMemo(() => new Vector3(), []);
  const move = useMemo(() => new Vector3(), []);
  const lookDirection = useMemo(() => new Vector3(), []);
  const toDoor = useMemo(() => new Vector3(), []);
  const doorCenter = useMemo(() => new Vector3(...DOOR_CENTER), []);
  const euler = useMemo(() => new Euler(0, 0, 0, "YXZ"), []);

  const portrait = size.width / Math.max(size.height, 1) < 0.85;

  const handleLock = useCallback(() => onLockChange(true), [onLockChange]);
  const handleUnlock = useCallback(() => onLockChange(false), [onLockChange]);

  const tryEnter = useCallback(() => {
    if (focusedRef.current) onEnter();
  }, [onEnter]);

  // One string key keeps the dependency array a constant size, so hot reloads
  // and room changes never change the hook signature.
  const resetKey = `${roomId}:${recentreKey}`;

  useLayoutEffect(() => {
    const camera = cameraRef.current;
    if (!camera) return;

    camera.position.set(0, PLAYER_HEIGHT, SPAWN_Z);
    camera.rotation.set(0, 0, 0);
    camera.updateMatrixWorld();

    focusedRef.current = false;
    onFocusChange(false);
  }, [resetKey, onFocusChange]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (pausedRef.current) return;

      if (event.code === "KeyE" && focusedRef.current) {
        event.preventDefault();
        tryEnter();
        return;
      }

      if (MOVE_CODES.has(event.code)) {
        event.preventDefault();
        keysRef.current[event.code] = true;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (MOVE_CODES.has(event.code)) {
        keysRef.current[event.code] = false;
      }
    };

    const clearKeys = () => {
      keysRef.current = {};
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", clearKeys);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", clearKeys);
    };
  }, [tryEnter]);

  useEffect(() => {
    const canvas = gl.domElement;
    let dragPointer: number | null = null;
    let lastX = 0;
    let lastY = 0;

    // Touch has no pointer lock: a drag nudges the view inside a small arc so
    // the door and wall copy stay reachable.
    const handleTouchDown = (event: PointerEvent) => {
      if (pausedRef.current) return;
      if (event.pointerType !== "touch" || document.pointerLockElement) return;
      dragPointer = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
    };

    const handleTouchMove = (event: PointerEvent) => {
      if (pausedRef.current) return;
      if (dragPointer === null || event.pointerId !== dragPointer) return;

      const camera = cameraRef.current;
      if (!camera) return;

      euler.setFromQuaternion(camera.quaternion, "YXZ");
      euler.y = clamp(
        euler.y - (event.clientX - lastX) * TOUCH_LOOK_SPEED * sensitivity,
        -0.55,
        0.55,
      );
      euler.x = clamp(
        euler.x -
          (event.clientY - lastY) * TOUCH_LOOK_SPEED * 0.8 * sensitivity,
        -0.45,
        0.35,
      );
      euler.z = 0;
      camera.quaternion.setFromEuler(euler);

      lastX = event.clientX;
      lastY = event.clientY;
    };

    const handleTouchUp = (event: PointerEvent) => {
      if (event.pointerId === dragPointer) dragPointer = null;
    };

    canvas.addEventListener("pointerdown", handleTouchDown);
    window.addEventListener("pointermove", handleTouchMove);
    window.addEventListener("pointerup", handleTouchUp);
    window.addEventListener("pointercancel", handleTouchUp);

    const handleClick = () => {
      if (pausedRef.current) return;
      // Pointer lock may sit on the R3F container rather than the canvas, so
      // check that anything is locked instead of one specific element.
      if (document.pointerLockElement && focusedRef.current) onEnter();
    };

    canvas.addEventListener("click", handleClick);

    return () => {
      canvas.removeEventListener("click", handleClick);
      canvas.removeEventListener("pointerdown", handleTouchDown);
      window.removeEventListener("pointermove", handleTouchMove);
      window.removeEventListener("pointerup", handleTouchUp);
      window.removeEventListener("pointercancel", handleTouchUp);
    };
  }, [gl, euler, onEnter, sensitivity]);

  useFrame((_, delta) => {
    const camera = cameraRef.current;
    if (!camera) return;

    const step = Math.min(delta, 0.05);
    const keys = keysRef.current;

    const forwardInput =
      (keys.KeyW || keys.ArrowUp ? 1 : 0) -
      (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const strafeInput =
      (keys.KeyD || keys.ArrowRight ? 1 : 0) -
      (keys.KeyA || keys.ArrowLeft ? 1 : 0);

    euler.setFromQuaternion(camera.quaternion, "YXZ");
    forward.set(-Math.sin(euler.y), 0, -Math.cos(euler.y));
    right.set(Math.cos(euler.y), 0, -Math.sin(euler.y));

    if (!paused && (forwardInput || strafeInput)) {
      move
        .set(0, 0, 0)
        .addScaledVector(forward, forwardInput)
        .addScaledVector(right, strafeInput);

      if (move.lengthSq() > 1) move.normalize();

      const sprint =
        keys.ShiftLeft || keys.ShiftRight ? SPRINT_MULTIPLIER : 1;
      camera.position.addScaledVector(move, moveSpeed * sprint * step);
      camera.position.x = clamp(camera.position.x, -X_LIMIT, X_LIMIT);
      camera.position.y = PLAYER_HEIGHT;
      camera.position.z = clamp(
        camera.position.z,
        BACK_LIMIT,
        FRONT_LIMIT,
      );
    }

    camera.getWorldDirection(lookDirection);
    toDoor.subVectors(doorCenter, camera.position);
    const distance = toDoor.length();
    const aimed =
      distance > 0.001 &&
      lookDirection.dot(toDoor.normalize()) > AIM_THRESHOLD;
    const focused = distance < DOOR_RANGE && aimed;

    if (focused !== focusedRef.current) {
      focusedRef.current = focused;
      onFocusChange(focused);
    }
  });

  const supportsPointerLock =
    typeof document !== "undefined" &&
    "pointerLockElement" in document &&
    window.matchMedia("(pointer: fine)").matches;

  return (
    <>
      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        fov={portrait ? 72 : 55}
        near={0.08}
        far={40}
      />
      {supportsPointerLock ? (
        <PointerLockControls
          selector="#room-canvas"
          pointerSpeed={sensitivity}
          onLock={handleLock}
          onUnlock={handleUnlock}
        />
      ) : null}
    </>
  );
}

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
import type { PointerLockControls as PointerLockControlsImpl } from "three-stdlib";
import { DOOR_CENTER } from "@/components/Door";
import {
  BACK_WALL_INNER_Z,
  ROOM_DIMENSIONS,
} from "@/components/RoomShell";
import type { RoomId } from "@/content/rooms";
import { FURNITURE } from "@/content/layout";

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
// Apex clears the low tables (~0.9 m) so they can be landed on.
const JUMP_VELOCITY = 6.2;
/** Heavier gravity keeps the drop from floating; the jump arc stays short. */
const GRAVITY = 20;
/** Chrome silently ignores lock requests for ~1s after Esc released the pointer. */
const LOCK_COOLDOWN_MS = 1300;

/** The camera angles the profile avatar mirrors. */
export type CameraLook = {
  yaw: number;
  pitch: number;
};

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
  fov: number;
  onWalkChange?: (walking: boolean) => void;
  cameraLookRef: { current: CameraLook };
  /**
   * Filled with the guarded lock request so the overlays can use it. `force`
   * skips the post-Esc cooldown for requests made from a fresh click, such as
   * closing a note or the menu.
   */
  lockRequestRef: { current: ((force?: boolean) => void) | null };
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
  fov,
  onWalkChange,
  cameraLookRef,
  lockRequestRef,
}: PlayerControlsProps) {
  const gl = useThree((state) => state.gl);
  const cameraRef = useRef<ThreePerspectiveCamera>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const focusedRef = useRef(false);
  const pausedRef = useRef(paused);
  const verticalVelocity = useRef(0);
  const airborne = useRef(false);
  const controlsRef = useRef<PointerLockControlsImpl>(null);
  const lastUnlockAt = useRef(0);
  const walkingRef = useRef(false);
  const walkChangeRef = useRef(onWalkChange);

  const supportsPointerLock = useMemo(
    () =>
      typeof document !== "undefined" &&
      "pointerLockElement" in document &&
      window.matchMedia("(pointer: fine)").matches,
    [],
  );

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) return;
    keysRef.current = {};
    if (!walkingRef.current) return;
    walkingRef.current = false;
    walkChangeRef.current?.(false);
  }, [paused]);

  useEffect(() => {
    walkChangeRef.current = onWalkChange;
  }, [onWalkChange]);

  useEffect(() => {
    return () => {
      if (!walkingRef.current) return;
      walkingRef.current = false;
      walkChangeRef.current?.(false);
    };
  }, []);

  const forward = useMemo(() => new Vector3(), []);
  const right = useMemo(() => new Vector3(), []);
  const move = useMemo(() => new Vector3(), []);
  const lookDirection = useMemo(() => new Vector3(), []);
  const toDoor = useMemo(() => new Vector3(), []);
  const doorCenter = useMemo(() => new Vector3(...DOOR_CENTER), []);
  const euler = useMemo(() => new Euler(0, 0, 0, "YXZ"), []);

  const handleLock = useCallback(() => onLockChange(true), [onLockChange]);
  const handleUnlock = useCallback(() => {
    lastUnlockAt.current = Date.now();
    onLockChange(false);
  }, [onLockChange]);

  // A single guarded path: asking for the pointer while another request is in
  // flight, or during the browser's post-Esc cooldown, only logs a pointer
  // lock error and leaves the visitor without mouse look.
  const requestLock = useCallback((force = false) => {
    const controls = controlsRef.current;
    if (!supportsPointerLock || !controls || document.pointerLockElement) return;
    if (!force && Date.now() - lastUnlockAt.current < LOCK_COOLDOWN_MS) return;

    // Lock the element the controls listen on, so their lock/unlock events fire.
    const element = controls.domElement;
    if (!element) return;

    try {
      const request: unknown = element.requestPointerLock();
      if (request instanceof Promise) request.catch(() => {});
    } catch {
      // Pointer lock needs a user gesture; the next click tries again.
    }
  }, [supportsPointerLock]);

  useEffect(() => {
    lockRequestRef.current = requestLock;
    return () => {
      lockRequestRef.current = null;
    };
  }, [lockRequestRef, requestLock]);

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

    verticalVelocity.current = 0;
    airborne.current = false;
    cameraLookRef.current.yaw = 0;
    cameraLookRef.current.pitch = 0;
    focusedRef.current = false;
    onFocusChange(false);
  }, [resetKey, onFocusChange, cameraLookRef]);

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

      if (event.code === "Space") {
        event.preventDefault();
        if (!airborne.current) {
          verticalVelocity.current = JUMP_VELOCITY;
          airborne.current = true;
        }
        return;
      }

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
      if (!walkingRef.current) return;
      walkingRef.current = false;
      walkChangeRef.current?.(false);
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

    const handleClick = (event: MouseEvent) => {
      if (pausedRef.current) return;

      // While the pointer is locked, clicks land on the R3F event container,
      // which is an ancestor of the canvas; HUD clicks are on neither.
      const target = event.target;
      const onRoom =
        target instanceof Element &&
        (target === gl.domElement || target.contains(gl.domElement));
      if (!onRoom) return;

      if (document.pointerLockElement) {
        if (focusedRef.current) onEnter();
        return;
      }

      // First click on the room arms mouse look.
      requestLock();
    };

    window.addEventListener("click", handleClick);

    return () => {
      window.removeEventListener("click", handleClick);
      canvas.removeEventListener("pointerdown", handleTouchDown);
      window.removeEventListener("pointermove", handleTouchMove);
      window.removeEventListener("pointerup", handleTouchUp);
      window.removeEventListener("pointercancel", handleTouchUp);
    };
  }, [gl, euler, onEnter, sensitivity, requestLock]);

  useFrame((_, delta) => {
    const camera = cameraRef.current;
    if (!camera) return;

    const step = Math.min(delta, 0.05);
    const keys = keysRef.current;
    const startX = camera.position.x;
    const startZ = camera.position.z;

    const forwardInput =
      (keys.KeyW || keys.ArrowUp ? 1 : 0) -
      (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const strafeInput =
      (keys.KeyD || keys.ArrowRight ? 1 : 0) -
      (keys.KeyA || keys.ArrowLeft ? 1 : 0);

    euler.setFromQuaternion(camera.quaternion, "YXZ");
    cameraLookRef.current.yaw = euler.y;
    cameraLookRef.current.pitch = euler.x;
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
      camera.position.z = clamp(
        camera.position.z,
        BACK_LIMIT,
        FRONT_LIMIT,
      );
    }

    const colliders = FURNITURE[roomId];
    const feet = camera.position.y - PLAYER_HEIGHT;

    // Furniture is solid: push the walker out along the shallowest side so a
    // held key slides around a table instead of passing through it.
    for (const box of colliders) {
      if (feet >= box.height - 0.03) continue;

      const halfWidth = box.width / 2 + PLAYER_RADIUS;
      const halfDepth = box.depth / 2 + PLAYER_RADIUS;
      const offsetX = camera.position.x - box.x;
      const offsetZ = camera.position.z - box.z;
      if (Math.abs(offsetX) >= halfWidth || Math.abs(offsetZ) >= halfDepth) {
        continue;
      }

      const pushX = halfWidth - Math.abs(offsetX);
      const pushZ = halfDepth - Math.abs(offsetZ);
      if (pushX < pushZ) {
        camera.position.x += Math.sign(offsetX || 1) * pushX;
      } else {
        camera.position.z += Math.sign(offsetZ || 1) * pushZ;
      }
    }

    const walking =
      !pausedRef.current &&
      Boolean(forwardInput || strafeInput) &&
      Math.hypot(camera.position.x - startX, camera.position.z - startZ) >
        0.0005;
    if (walking !== walkingRef.current) {
      walkingRef.current = walking;
      walkChangeRef.current?.(walking);
    }

    // Low tops can be landed on; the cake table is left solid on purpose.
    let ground = 0;
    for (const box of colliders) {
      if (!box.standable) continue;
      if (Math.abs(camera.position.x - box.x) > box.width / 2 + 0.05) continue;
      if (Math.abs(camera.position.z - box.z) > box.depth / 2 + 0.05) continue;
      if (feet >= box.height - 0.06) ground = Math.max(ground, box.height);
    }

    if (airborne.current) {
      verticalVelocity.current -= GRAVITY * step;
      camera.position.y += verticalVelocity.current * step;

      if (camera.position.y <= ground + PLAYER_HEIGHT) {
        camera.position.y = ground + PLAYER_HEIGHT;
        verticalVelocity.current = 0;
        airborne.current = false;
      }
    } else if (camera.position.y > ground + PLAYER_HEIGHT + 0.02) {
      // Stepping off a table starts a short drop instead of snapping down.
      airborne.current = true;
      verticalVelocity.current = 0;
    } else {
      camera.position.y = ground + PLAYER_HEIGHT;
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

  return (
    <>
      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        fov={fov}
        near={0.08}
        far={900}
      />
      {supportsPointerLock ? (
        <PointerLockControls
          ref={controlsRef}
          // Clicks are handled on the canvas so every lock request goes through
          // one guarded path. This selector matches nothing on purpose: drei
          // would otherwise add its own unguarded click listener.
          selector="#pointer-lock-managed-by-the-canvas"
          pointerSpeed={sensitivity}
          onLock={handleLock}
          onUnlock={handleUnlock}
        />
      ) : null}
    </>
  );
}

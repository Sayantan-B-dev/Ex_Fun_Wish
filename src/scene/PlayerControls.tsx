"use client";

import { Billboard, PerspectiveCamera, PointerLockControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Box3,
  CanvasTexture,
  Euler,
  Quaternion,
  Raycaster,
  SRGBColorSpace,
  Vector2,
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
import { FURNITURE, SOFA } from "@/content/layout";
import { CONTENT } from "@/content/config";

const PLAYER_HEIGHT = 1.7;
// Spawn in front of the sofa, not inside it, now that the sofa sits by the rug.
const SPAWN_Z = 2.35;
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
const SIT_EYE_HEIGHT = 1.15;
const SIT_RANGE = 3.2;
const SOFA_SEAT_BOX = new Box3(
  new Vector3(
    SOFA.x - SOFA.width / 2,
    0.1,
    SOFA.z - SOFA.depth / 2,
  ),
  new Vector3(
    SOFA.x + SOFA.width / 2,
    SOFA.height + 0.1,
    SOFA.z + SOFA.depth / 2,
  ),
);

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
  onSitChange?: (seated: boolean) => void;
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

const SIT_PROMPT_WIDTH = 0.92;
const SIT_PROMPT_HEIGHT = 0.235;
/** Matches the cake's floating prompt: rose plate, hairline light border. */
const SIT_PROMPT_FILL = "rgba(194, 59, 92, 0.9)";
const SIT_PROMPT_BORDER = "rgba(255, 199, 212, 0.6)";
const SIT_PROMPT_TEXT = "#fff2f5";
const PROMPT_FONT = '"Montenegrin Gothic One", serif';

/**
 * The sit cue hangs above the sofa as a world-space billboard. It belongs to
 * the room that way, so it follows the sofa in every room and turns with the
 * camera instead of sitting in a fixed corner of the screen. Plate, border and
 * label are drawn into one texture, which keeps the hairline border crisp at a
 * small size and the whole chip to a single mesh.
 */
function SofaSitPrompt() {
  const [texture, setTexture] = useState<CanvasTexture | null>(null);
  const label = CONTENT.ui.prompts.sit;

  useLayoutEffect(() => {
    let cancelled = false;
    let drawn: CanvasTexture | null = null;

    const draw = () => {
      if (cancelled) return;

      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = Math.round(
        (512 * SIT_PROMPT_HEIGHT) / SIT_PROMPT_WIDTH,
      );

      const context = canvas.getContext("2d");
      if (!context) return;

      const { width, height } = canvas;
      const inset = 4;
      const radius = height * 0.26;

      context.clearRect(0, 0, width, height);

      context.beginPath();
      context.roundRect(
        inset,
        inset,
        width - inset * 2,
        height - inset * 2,
        radius,
      );
      context.fillStyle = SIT_PROMPT_FILL;
      context.fill();
      context.lineWidth = 3;
      context.strokeStyle = SIT_PROMPT_BORDER;
      context.stroke();

      const fontSize = Math.round(height * 0.34);
      context.font = `700 ${fontSize}px ${PROMPT_FONT}`;
      context.fillStyle = SIT_PROMPT_TEXT;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(label, width / 2, height / 2 + 1);

      const next = new CanvasTexture(canvas);
      next.colorSpace = SRGBColorSpace;
      next.anisotropy = 4;

      const previous = drawn;
      drawn = next;
      setTexture(next);
      previous?.dispose();
    };

    draw();

    // Canvas2D falls back silently before the webfont lands, so redraw once it
    // settles, success or failure.
    if (typeof document.fonts?.load === "function") {
      document.fonts
        .load(`700 40px ${PROMPT_FONT}`)
        .then(draw, () => undefined);
    }

    return () => {
      cancelled = true;
      drawn?.dispose();
    };
  }, [label]);

  if (!texture) return null;

  return (
    <Billboard position={[SOFA.x, SOFA.height + 0.5, SOFA.z]}>
      <mesh>
        <planeGeometry args={[SIT_PROMPT_WIDTH, SIT_PROMPT_HEIGHT]} />
        <meshBasicMaterial
          map={texture}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </Billboard>
  );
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
  onSitChange,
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
  const seatedRef = useRef(false);
  const seatedChangeRef = useRef(onSitChange);
  const standPosition = useRef(new Vector3());
  const standRotation = useRef(new Quaternion());
  const seatRay = useRef(new Raycaster());
  const seatHit = useRef(new Vector3());
  const screenCenter = useRef(new Vector2(0, 0));
  const [seated, setSeated] = useState(false);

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
    seatedChangeRef.current = onSitChange;
  }, [onSitChange]);

  const standUp = useCallback(() => {
    if (!seatedRef.current) return;

    seatedRef.current = false;
    const camera = cameraRef.current;
    if (camera) {
      camera.position.copy(standPosition.current);
      camera.quaternion.copy(standRotation.current);
    }
    setSeated(false);
    seatedChangeRef.current?.(false);
  }, []);

  const sitDown = useCallback(() => {
    const camera = cameraRef.current;
    if (!camera || seatedRef.current) return;

    standPosition.current.copy(camera.position);
    standRotation.current.copy(camera.quaternion);
    seatedRef.current = true;
    keysRef.current = {};
    airborne.current = false;
    verticalVelocity.current = 0;

    if (walkingRef.current) {
      walkingRef.current = false;
      walkChangeRef.current?.(false);
    }

    camera.position.set(SOFA.x, SIT_EYE_HEIGHT, SOFA.z + 0.05);
    camera.rotation.set(0, Math.PI, 0, "YXZ");
    cameraLookRef.current.yaw = Math.PI;
    cameraLookRef.current.pitch = 0;
    setSeated(true);
    seatedChangeRef.current?.(true);
  }, [cameraLookRef]);

  const trySit = useCallback(() => {
    const camera = cameraRef.current;
    if (!camera || seatedRef.current) return false;
    // Only the open side of the sofa counts, so a click behind it stays a click.
    if (camera.position.z < SOFA.z + SOFA.depth / 2) return false;
    if (Math.hypot(camera.position.x - SOFA.x, camera.position.z - SOFA.z) > SIT_RANGE) {
      return false;
    }

    seatRay.current.setFromCamera(screenCenter.current, camera);
    if (!seatRay.current.ray.intersectBox(SOFA_SEAT_BOX, seatHit.current)) {
      return false;
    }

    sitDown();
    return true;
  }, [sitDown]);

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
    if (seatedRef.current) {
      seatedRef.current = false;
      setSeated(false);
      seatedChangeRef.current?.(false);
    }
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

      if (seatedRef.current) {
        if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
          event.preventDefault();
          standUp();
        }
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
  }, [standUp, tryEnter]);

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
        if (trySit()) return;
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
  }, [gl, euler, onEnter, sensitivity, requestLock, trySit]);

  useFrame((_, delta) => {
    const camera = cameraRef.current;
    if (!camera) return;

    // Seated: keep mouse look, but freeze walking, physics and the door cue.
    if (seatedRef.current) {
      euler.setFromQuaternion(camera.quaternion, "YXZ");
      cameraLookRef.current.yaw = euler.y;
      cameraLookRef.current.pitch = euler.x;
      if (walkingRef.current) {
        walkingRef.current = false;
        walkChangeRef.current?.(false);
      }
      if (focusedRef.current) {
        focusedRef.current = false;
        onFocusChange(false);
      }
      return;
    }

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

      {/* The cue hangs in the room above the sofa, in every room, and turns
          with the camera so it reads from any side. */}
      {seated ? null : <SofaSitPrompt />}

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

"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { setConsoleFunction } from "three";
import {
  ROOMS,
  ROOM_ORDER,
  START_ROOM,
  type NoteContent,
  type RoomContent,
  type RoomId,
} from "@/content/rooms";
import { IntroOverlay } from "@/components/IntroOverlay";
import { NoteCard } from "@/components/NoteCard";
import { SHELL_MODELS as ROOM_SHELL_MODELS } from "@/components/RoomShell";
import { OptionsDialog } from "@/components/OptionsDialog";
import { PauseOverlay } from "@/components/PauseOverlay";
import { ProfileCard } from "@/components/ProfileCard";
import { RenderMetricsBridge, StatsMonitor } from "@/components/StatsMonitor";
import { SLICE_COUNT, type CakeStage } from "@/components/Cake";
import { BirthdayRoom, BIRTHDAY_MODELS } from "@/rooms/BirthdayRoom";
import { GreatnessRoom, GREATNESS_MODELS } from "@/rooms/GreatnessRoom";
import { WishesRoom, WISHES_MODELS } from "@/rooms/WishesRoom";
import { PlayerControls, type CameraLook } from "./PlayerControls";

export type QualityLevel = "low" | "balanced" | "high";

/** Quality only trades resolution and antialiasing, never content. */
const QUALITY_PROFILES: Record<
  QualityLevel,
  { dpr: [number, number]; antialias: boolean }
> = {
  // Even the low profile keeps antialiasing: without it the window bars and
  // railing shimmer while the camera moves, which reads as jitter.
  low: { dpr: [1, 1], antialias: true },
  balanced: { dpr: [1, 1.25], antialias: true },
  high: { dpr: [1, 1.75], antialias: true },
};

const ROOM_MODELS: Record<RoomId, string[]> = {
  greatness: GREATNESS_MODELS,
  birthday: BIRTHDAY_MODELS,
  wishes: WISHES_MODELS,
};

const SHELL_MODELS = [
  "/modles/door.glb",
  "/modles/frame_1default.glb",
];

// three r183 deprecates Clock, but @react-three/fiber 9 still builds one per
// Canvas (the room and the profile preview), so the console carries a notice we
// cannot act on. three's own console hook lets us drop that line and keep every
// other three.js warning and error.
const CLOCK_DEPRECATION = "THREE.Clock: This module has been deprecated";

setConsoleFunction((type, message, ...params) => {
  if (message.startsWith(CLOCK_DEPRECATION)) return;
  if (type === "error") console.error(message, ...params);
  else if (type === "warn") console.warn(message, ...params);
  else console.log(message, ...params);
});

const ROOM_COMPONENTS = {
  greatness: GreatnessRoom,
  birthday: BirthdayRoom,
  wishes: WishesRoom,
} as const;

const INTRO_SETTLE_MS = 320;
const DOOR_OPEN_MS = 420;
/** Each half of the room change is a slow crossfade; the swap hides inside it. */
const FADE_MS = 2000;

const DEFAULT_SENSITIVITY = 0.7;
const DEFAULT_MOVE_SPEED = 3.2;
const DEFAULT_FOV = 90;

const INITIAL_SLICES = Array.from({ length: SLICE_COUNT }, (_, index) => index);

/** One value keeps the slices and the profile score in step. */
type CakeState = {
  stage: CakeStage;
  remaining: number[];
  cakesEaten: number;
  /** Bumped with every finished cake so the emoji burst replays. */
  celebrations: number;
};

const INITIAL_CAKE: CakeState = {
  stage: "lit",
  remaining: INITIAL_SLICES,
  cakesEaten: 0,
  celebrations: 0,
};

type WebGLStatus = "checking" | "ready" | "unsupported";

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") ?? canvas.getContext("webgl"),
    );
  } catch {
    return false;
  }
}

let cachedWebGLStatus: WebGLStatus | null = null;

function getWebGLStatus(): WebGLStatus {
  if (cachedWebGLStatus) return cachedWebGLStatus;

  cachedWebGLStatus = supportsWebGL() ? "ready" : "unsupported";
  return cachedWebGLStatus;
}

function subscribeToWebGLStatus() {
  return () => {};
}

function getServerWebGLStatus(): WebGLStatus {
  return "checking";
}

export default function SceneRoot() {
  const [activeRoom, setActiveRoom] = useState<RoomId>(START_ROOM);
  const [fading, setFading] = useState(false);
  const [doorFocused, setDoorFocused] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [doorOpening, setDoorOpening] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [sensitivity, setSensitivity] = useState(DEFAULT_SENSITIVITY);
  const [moveSpeed, setMoveSpeed] = useState(DEFAULT_MOVE_SPEED);
  const [fov, setFov] = useState(DEFAULT_FOV);
  const [quality, setQuality] = useState<QualityLevel>("low");
  const [recentreKey, setRecentreKey] = useState(0);
  const [cake, setCake] = useState<CakeState>(INITIAL_CAKE);
  const [cakeFocused, setCakeFocused] = useState(false);
  const [openNote, setOpenNote] = useState<NoteContent | null>(null);
  const openNoteRef = useRef<NoteContent | null>(null);
  const cameraLookRef = useRef<CameraLook>({ yaw: 0, pitch: 0 });
  const lockRequestRef = useRef<((force?: boolean) => void) | null>(null);
  const transitionRef = useRef(false);
  const lastUnlockAt = useRef(0);
  const sequenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const webglStatus = useSyncExternalStore(
    subscribeToWebGLStatus,
    getWebGLStatus,
    getServerWebGLStatus,
  );

  // Walking, the cake and the door wait whenever the menu or a note is open,
  // or the pointer is free, so the pause prompt owns the click that resumes.
  const paused =
    optionsOpen ||
    Boolean(openNote) ||
    (!(typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches) &&
      !isLocked);

  // F drives the cake sequence once the visitor is close and aiming at it.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "KeyF") return;
      if (!cakeFocused || activeRoom !== "birthday") return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (paused) return;

      if (cake.stage === "lit") {
        event.preventDefault();
        // One press blows out the candles and cuts the cake into eight slices.
        setCake((current) =>
          current.stage === "lit" ? { ...current, stage: "cut" } : current,
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cakeFocused, cake.stage, paused, activeRoom]);

  // Warm only the next room's photos and models once the current room is on
  // screen, so the crossfade has something to show.
  useEffect(() => {
    const next = ROOMS[ROOMS[activeRoom].next];
    for (const frame of next.frames) {
      if (frame.image) useTexture.preload(frame.image);
    }
    useGLTF.preload(next.window.model);
    for (const url of ROOM_MODELS[next.id]) useGLTF.preload(url);
  }, [activeRoom]);

  useEffect(() => {
    for (const url of [...SHELL_MODELS, ...ROOM_SHELL_MODELS]) {
      useGLTF.preload(url);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (sequenceTimer.current) clearTimeout(sequenceTimer.current);
      if (readyTimer.current) clearTimeout(readyTimer.current);
    };
  }, []);

  // Esc opens the menu. While the pointer is locked the browser releases it
  // first, so the unlock handler covers that case.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      // Esc closes the note card first; the menu is the next press.
      if (openNoteRef.current) {
        event.preventDefault();
        openNoteRef.current = null;
        setOpenNote(null);
        return;
      }

      if (document.pointerLockElement) return;
      // Ignore the same key press that already opened the dialog on unlock.
      if (Date.now() - lastUnlockAt.current < 600) return;

      event.preventDefault();

      if (optionsOpen) {
        // Closing never re-requests the lock: Chrome rejects a fresh lock right
        // after Esc, so the pause prompt takes the click instead.
        setOptionsOpen(false);
        return;
      }

      setOptionsOpen(true);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [optionsOpen]);

  const room = ROOMS[activeRoom];
  const ActiveRoom = ROOM_COMPONENTS[activeRoom];
  const nextRoomTitle = ROOMS[room.next].title;
  const roomIndex = ROOM_ORDER.indexOf(activeRoom);

  const handleCanvasCreated = useCallback(() => {
    if (readyTimer.current) clearTimeout(readyTimer.current);
    readyTimer.current = setTimeout(() => {
      setSceneReady(true);
      setOptionsOpen(true);
    }, INTRO_SETTLE_MS);
  }, []);

  const handleLockChange = useCallback((locked: boolean) => {
    setIsLocked(locked);
    if (locked) return;

    lastUnlockAt.current = Date.now();
    // A note takes the pointer on purpose: opening the menu on top of the note
    // card would bury the message the visitor just asked for.
    if (openNoteRef.current) return;
    setOptionsOpen(true);
  }, []);

  const handleReadNote = useCallback((note: NoteContent) => {
    if (transitionRef.current) return;

    openNoteRef.current = note;
    setOpenNote(note);
    setDoorFocused(false);

    // The card needs the cursor for its close button.
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  const handleCloseNote = useCallback(() => {
    // Esc reaches both the scene and the card; closing twice must not ask for
    // the pointer twice.
    if (!openNoteRef.current) return;

    openNoteRef.current = null;
    setOpenNote(null);

    // Reading a note hands the pointer back for its close button; closing it
    // hands the room back without a second click.
    lockRequestRef.current?.(true);
  }, []);

  const handleCloseOptions = useCallback(() => {
    setOptionsOpen(false);
    lockRequestRef.current?.(true);
  }, []);

  const handleCakeFocus = useCallback((focused: boolean) => {
    setCakeFocused(focused);
  }, []);

  const handleCakeEat = useCallback((slice: number) => {
    setCake((current) => {
      if (current.stage !== "cut") return current;

      const remaining = current.remaining.filter((value) => value !== slice);
      const finished = remaining.length === 0;

      return {
        stage: current.stage,
        remaining,
        // The profile counts whole cakes, so it moves on the last slice only.
        cakesEaten: finished ? current.cakesEaten + 1 : current.cakesEaten,
        celebrations: finished ? current.celebrations + 1 : current.celebrations,
      };
    });
  }, []);

  const handleCakeSummon = useCallback(() => {
    setCake((current) => ({
      ...current,
      stage: "lit",
      remaining: INITIAL_SLICES,
    }));
  }, []);

  const cakeControl = {
    stage: cake.stage,
    remaining: cake.remaining,
    celebrations: cake.celebrations,
    onFocusChange: handleCakeFocus,
    onEat: handleCakeEat,
    onSummon: handleCakeSummon,
  };

  const goToNextRoom = useCallback(() => {
    if (transitionRef.current) return;

    transitionRef.current = true;
    setDoorFocused(false);
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = ROOMS[ROOMS[activeRoom].next];

    if (reduceMotion) {
      setActiveRoom(next.id);
      transitionRef.current = false;
      return;
    }

    // Warm the next room while the door swings and the screen darkens, so the
    // swap itself is only a React render under the black cover.
    for (const frame of next.frames) {
      if (frame.image) useTexture.preload(frame.image);
    }
    useGLTF.preload(next.window.model);
    for (const url of ROOM_MODELS[next.id]) useGLTF.preload(url);

    setDoorOpening(true);

    // The curtain needs one painted frame at opacity 0 before it is raised,
    // otherwise the browser commits both values at once and nothing fades.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setFading(true));
    });

    if (sequenceTimer.current) clearTimeout(sequenceTimer.current);
    sequenceTimer.current = setTimeout(() => {
      setActiveRoom(next.id);
      setDoorOpening(false);

      // Give the new room a painted frame while the screen is still black.
      sequenceTimer.current = setTimeout(() => {
        setFading(false);
        sequenceTimer.current = setTimeout(() => {
          transitionRef.current = false;
        }, FADE_MS);
      }, 240);
    }, DOOR_OPEN_MS + FADE_MS);
  }, [activeRoom]);

  const coarsePointer =
    typeof window !== "undefined" &&
    window.matchMedia("(pointer: coarse)").matches;
  const movementHint = coarsePointer
    ? "Drag to look around · Tap the door to continue"
    : "WASD walk · Space jumps · E enters · Esc menu";

  return (
    <div
      className="relative h-full w-full"
      onContextMenu={(event) => event.preventDefault()}
    >
      {webglStatus === "unsupported" ? (
        <WebGLFallback />
      ) : (
        <>
          {webglStatus === "ready" ? (
            <Canvas
              id="room-canvas"
              shadows={false}
              dpr={QUALITY_PROFILES[quality].dpr}
              gl={{
                antialias: QUALITY_PROFILES[quality].antialias,
                powerPreference: "high-performance",
              }}
              onCreated={handleCanvasCreated}
              fallback={<WebGLFallback />}
            >
              <PlayerControls
                roomId={activeRoom}
                onEnter={goToNextRoom}
                onFocusChange={setDoorFocused}
                onLockChange={handleLockChange}
                sensitivity={sensitivity}
                moveSpeed={moveSpeed}
                recentreKey={recentreKey}
                paused={paused}
                fov={fov}
                cameraLookRef={cameraLookRef}
                lockRequestRef={lockRequestRef}
              />
              <RenderMetricsBridge />
              <Suspense fallback={null}>
                <ActiveRoom
                  room={room}
                  onEnter={goToNextRoom}
                  onReadNote={handleReadNote}
                  focused={doorFocused}
                  opening={doorOpening}
                  cake={cakeControl}
                />
              </Suspense>
            </Canvas>
          ) : (
            <LoadingRoom room={room} />
          )}

          {sceneReady ? (
            <div className="pointer-events-none absolute inset-0 z-20 p-4 sm:p-8">
              <header className="flex items-start justify-between gap-3">
                <div className="glass-chip rounded-lg px-4 py-3">
                  <RoomHeader room={room} />
                </div>

                <div className="glass-chip flex flex-col items-end gap-1.5 rounded-lg px-3 py-2">
                  <ol
                    className="flex items-center gap-2"
                    aria-label="Room progress"
                  >
                    {ROOM_ORDER.map((id) => (
                      <li
                        key={id}
                        aria-current={id === activeRoom ? "step" : undefined}
                      >
                        <span className="sr-only">{ROOMS[id].title}</span>
                        <span
                          aria-hidden
                          className={`block h-1.5 w-6 rounded-sm transition-colors ${id === activeRoom ? "bg-[#c99b52]" : "bg-[#f6ebdd]/25"}`}
                        />
                      </li>
                    ))}
                  </ol>
                  <p className="text-[0.75rem] font-medium uppercase tracking-[0.24em] text-[#f6ebdd]/55">
                    Room {roomIndex + 1} of {ROOM_ORDER.length}
                  </p>
                </div>
              </header>

              {isLocked ? (
                <div
                  aria-hidden
                  className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f6ebdd] ring-4 ring-[#10101a]/40"
                />
              ) : null}

              {doorFocused && !(typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches) ? (
                <div className="glass-chip absolute left-1/2 top-[56%] w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-md px-4 py-2 text-center text-sm font-medium text-[#f6ebdd] shadow-lg">
                  Press{" "}
                  <kbd className="rounded border border-[#f6ebdd]/25 bg-[#f6ebdd]/10 px-1.5 py-0.5 font-sans text-xs">
                    E
                  </kbd>{" "}
                  to enter {nextRoomTitle}
                </div>
              ) : null}

              <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 px-4 pb-4 sm:px-8 sm:pb-8">
                <div className="hidden shrink-0 lg:block lg:w-80">
                  <StatsMonitor />
                </div>

                <div className="flex flex-1 flex-col items-center gap-3">
                  <p className="glass-chip hidden rounded-md px-3 py-1 text-center text-xs tracking-wide text-[#f6ebdd]/70 sm:block">
                    {movementHint}
                  </p>
                </div>

                <div className="w-56 shrink-0 sm:w-64 lg:w-80">
                  <ProfileCard
                    cameraLookRef={cameraLookRef}
                    cakesEaten={cake.cakesEaten}
                    onOpenOptions={() => setOptionsOpen(true)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          <IntroOverlay
            eyebrow={room.eyebrow}
            title={room.title}
            visible={!sceneReady}
          />

          {openNote ? (
            <NoteCard note={openNote} onClose={handleCloseNote} />
          ) : null}

          <div
            aria-hidden
            style={{
              opacity: fading ? 1 : 0,
              transition: `opacity ${FADE_MS}ms linear`,
              willChange: "opacity",
            }}
            className="pointer-events-none absolute inset-0 z-50 bg-black"
          />

          {sceneReady && !optionsOpen && !isLocked && !openNote && !(typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches) ? (
            <PauseOverlay
              onResume={() => lockRequestRef.current?.()}
              onOpenMenu={() => setOptionsOpen(true)}
            />
          ) : null}

          {sceneReady ? (
            <OptionsDialog
              room={room}
              open={optionsOpen}
              sensitivity={sensitivity}
              moveSpeed={moveSpeed}
              fov={fov}
              quality={quality}
              coarsePointer={coarsePointer}
              cameraLookRef={cameraLookRef}
              cakesEaten={cake.cakesEaten}
              onSensitivityChange={setSensitivity}
              onMoveSpeedChange={setMoveSpeed}
              onFovChange={setFov}
              onQualityChange={setQuality}
              onRecentre={() => setRecentreKey((key) => key + 1)}
              onReset={() => {
                setSensitivity(DEFAULT_SENSITIVITY);
                setMoveSpeed(DEFAULT_MOVE_SPEED);
                setFov(DEFAULT_FOV);
                setQuality("low");
              }}
              onClose={handleCloseOptions}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function RoomHeader({ room }: { room: RoomContent }) {
  return (
    <>
      <p className="text-[0.75rem] font-semibold uppercase tracking-[0.32em] text-[#c99b52]">
        A small birthday story
      </p>
      <p className="mt-1 text-sm text-[#f6ebdd]/70">{room.eyebrow}</p>
      <p className="mt-0.5 font-display text-lg leading-tight text-[#f6ebdd]">
        {room.title}
      </p>
    </>
  );
}

function LoadingRoom({ room }: { room: RoomContent }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#10101a] px-6 text-center text-[#f6ebdd]">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#c99b52]">
        {room.eyebrow}
      </p>
      <p className="font-display text-3xl">{room.title}</p>
      <p className="text-sm text-[#f6ebdd]/65">Preparing the room...</p>
    </div>
  );
}

function WebGLFallback() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-[#10101a] px-6 text-center text-[#f6ebdd]">
      <div className="max-w-sm space-y-3">
        <p className="font-display text-3xl">WebGL is unavailable</p>
        <p className="text-sm leading-6 text-[#f6ebdd]/70">
          This experience needs WebGL. Enable hardware acceleration or try a
          current browser, then reload the page.
        </p>
      </div>
    </div>
  );
}
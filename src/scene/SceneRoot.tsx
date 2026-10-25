"use client";

import { useTexture } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ROOMS,
  ROOM_ORDER,
  START_ROOM,
  type RoomContent,
  type RoomId,
} from "@/content/rooms";
import { IntroOverlay } from "@/components/IntroOverlay";
import { OptionsDialog } from "@/components/OptionsDialog";
import { BirthdayRoom } from "@/rooms/BirthdayRoom";
import { GreatnessRoom } from "@/rooms/GreatnessRoom";
import { WishesRoom } from "@/rooms/WishesRoom";
import { PlayerControls } from "./PlayerControls";

const ROOM_COMPONENTS = {
  greatness: GreatnessRoom,
  birthday: BirthdayRoom,
  wishes: WishesRoom,
} as const;

const INTRO_SETTLE_MS = 320;
const DOOR_OPEN_MS = 420;
const FADE_MS = 200;

const DEFAULT_SENSITIVITY = 1;
const DEFAULT_MOVE_SPEED = 3.2;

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

function RoomHeader({ room }: { room: RoomContent }) {
  return (
    <>
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.32em] text-[#c99b52]">
        A small birthday story
      </p>
      <p className="mt-1 text-sm text-[#f6ebdd]/70">{room.eyebrow}</p>
      <p className="mt-0.5 font-serif text-lg leading-tight text-[#f6ebdd]">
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
      <p className="font-serif text-3xl">{room.title}</p>
      <p className="text-sm text-[#f6ebdd]/65">Preparing the room...</p>
    </div>
  );
}

function WebGLFallback() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-[#10101a] px-6 text-center text-[#f6ebdd]">
      <div className="max-w-sm space-y-3">
        <p className="font-serif text-3xl">WebGL is unavailable</p>
        <p className="text-sm leading-6 text-[#f6ebdd]/70">
          This experience needs WebGL. Enable hardware acceleration or try a
          current browser, then reload the page.
        </p>
      </div>
    </div>
  );
}

export default function SceneRoot() {
  const [activeRoom, setActiveRoom] = useState<RoomId>(START_ROOM);
  const [fading, setFading] = useState(false);
  const [doorFocused, setDoorFocused] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [coarsePointer, setCoarsePointer] = useState(false);
  const [doorOpening, setDoorOpening] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [sensitivity, setSensitivity] = useState(DEFAULT_SENSITIVITY);
  const [moveSpeed, setMoveSpeed] = useState(DEFAULT_MOVE_SPEED);
  const [recentreKey, setRecentreKey] = useState(0);
  const transitionRef = useRef(false);
  const lastUnlockAt = useRef(0);
  const sequenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const webglStatus = useSyncExternalStore(
    subscribeToWebGLStatus,
    getWebGLStatus,
    getServerWebGLStatus,
  );

  useEffect(() => {
    setCoarsePointer(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  // Warm only the next room's photos once the current room is on screen.
  useEffect(() => {
    const next = ROOMS[ROOMS[activeRoom].next];
    for (const frame of next.frames) {
      if (frame.image) useTexture.preload(frame.image);
    }
  }, [activeRoom]);

  useEffect(() => {
    return () => {
      if (sequenceTimer.current) clearTimeout(sequenceTimer.current);
      if (readyTimer.current) clearTimeout(readyTimer.current);
    };
  }, []);

  // Esc opens the options dialog. While the pointer is locked the browser
  // releases it first, so the unlock handler covers that case.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.pointerLockElement) return;
      // Ignore the same key press that already opened the dialog on unlock.
      if (Date.now() - lastUnlockAt.current < 600) return;

      event.preventDefault();
      setOptionsOpen((open) => !open);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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
    setOptionsOpen(true);
  }, []);

  // Explore dismisses the dialog and starts mouse look straight away, so the
  // visitor never has to hunt for the "click the room" step.
  const startExploring = useCallback(() => {
    setOptionsOpen(false);

    if (coarsePointer) return;

    const canvas = document.getElementById("room-canvas");
    if (!canvas) return;

    try {
      const request: unknown = canvas.requestPointerLock();
      if (request instanceof Promise) request.catch(() => {});
    } catch {
      // Pointer lock needs a user gesture; clicking the canvas still starts it.
    }
  }, [coarsePointer]);

  const goToNextRoom = useCallback(() => {
    if (transitionRef.current) return;

    transitionRef.current = true;
    setDoorFocused(false);
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reduceMotion) {
      setActiveRoom((current) => ROOMS[current].next);
      transitionRef.current = false;
      return;
    }

    // Let the door swing open before the fade takes over.
    setDoorOpening(true);

    sequenceTimer.current = setTimeout(() => {
      setFading(true);

      sequenceTimer.current = setTimeout(() => {
        setActiveRoom((current) => ROOMS[current].next);
        setDoorOpening(false);
        setFading(false);
        transitionRef.current = false;
      }, FADE_MS);
    }, DOOR_OPEN_MS);
  }, []);

  const movementHint = coarsePointer
    ? "Drag to look around · Tap the door to continue"
    : isLocked
      ? "WASD / arrows walk · E enters · Esc for options"
      : "Click the room to look around · WASD or arrows walk";

  return (
    <div className="relative h-full w-full">
      {webglStatus === "unsupported" ? (
        <WebGLFallback />
      ) : (
        <>
          {webglStatus === "ready" ? (
            <Canvas
              id="room-canvas"
              shadows="percentage"
              dpr={[1, 1.75]}
              gl={{ antialias: true }}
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
                paused={optionsOpen}
              />
              <Suspense fallback={null}>
                <ActiveRoom
                  room={room}
                  onEnter={goToNextRoom}
                  focused={doorFocused}
                  opening={doorOpening}
                />
              </Suspense>
            </Canvas>
          ) : (
            <LoadingRoom room={room} />
          )}

          {sceneReady ? (
            <div className="pointer-events-none absolute inset-0 z-20 p-4 sm:p-8">
              <header className="flex items-start justify-between gap-3">
                <div className="rounded-2xl bg-[#10101a]/55 px-4 py-3 backdrop-blur-sm">
                  <RoomHeader room={room} />
                </div>

                <div className="flex flex-col items-end gap-1.5 rounded-2xl bg-[#10101a]/55 px-3 py-2 backdrop-blur-sm">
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
                          className={`block h-1.5 w-6 rounded-full transition-colors ${
                            id === activeRoom
                              ? "bg-[#c99b52]"
                              : "bg-[#f6ebdd]/25"
                          }`}
                        />
                      </li>
                    ))}
                  </ol>
                  <p className="text-[0.6rem] font-medium uppercase tracking-[0.24em] text-[#f6ebdd]/55">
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

              {doorFocused && !coarsePointer ? (
                <div className="absolute left-1/2 top-[56%] w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full bg-[#10101a]/80 px-4 py-2 text-center text-sm font-medium text-[#f6ebdd] shadow-lg backdrop-blur-sm">
                  Press{" "}
                  <kbd className="rounded border border-[#f6ebdd]/25 bg-[#f6ebdd]/10 px-1.5 py-0.5 font-sans text-xs">
                    E
                  </kbd>{" "}
                  to enter {nextRoomTitle}
                </div>
              ) : null}

              <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 px-4 pb-4 sm:px-8 sm:pb-8">
                <div aria-hidden className="hidden shrink-0 sm:block sm:w-28" />

                <div className="flex flex-1 flex-col items-center gap-3">
                  <p className="rounded-full bg-[#10101a]/55 px-3 py-1 text-center text-xs text-[#f6ebdd]/70 backdrop-blur-sm">
                    {movementHint}
                  </p>
                </div>

                <div className="flex w-20 shrink-0 justify-end sm:w-28">
                  <button
                    type="button"
                    onClick={() => setOptionsOpen(true)}
                    className="pointer-events-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#f6ebdd]/20 bg-[#10101a]/55 px-2.5 py-2 text-[0.7rem] font-medium text-[#f6ebdd]/75 backdrop-blur transition hover:border-[#c99b52] hover:text-[#f6ebdd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6ebdd] sm:px-3"
                  >
                    <kbd className="hidden rounded border border-[#f6ebdd]/25 bg-[#f6ebdd]/10 px-1 py-0.5 font-sans text-[0.6rem] sm:inline">
                      Esc
                    </kbd>
                    <span className="sm:hidden">Options</span>
                    <span className="hidden sm:inline">for options</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <IntroOverlay
            eyebrow={room.eyebrow}
            title={room.title}
            visible={!sceneReady}
          />

          {sceneReady ? (
            <OptionsDialog
              room={room}
              open={optionsOpen}
              sensitivity={sensitivity}
              moveSpeed={moveSpeed}
              coarsePointer={coarsePointer}
              onSensitivityChange={setSensitivity}
              onMoveSpeedChange={setMoveSpeed}
              onRecentre={() => setRecentreKey((key) => key + 1)}
              onReset={() => {
                setSensitivity(DEFAULT_SENSITIVITY);
                setMoveSpeed(DEFAULT_MOVE_SPEED);
              }}
              onExplore={startExploring}
              onClose={() => setOptionsOpen(false)}
            />
          ) : null}
        </>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        Now in {room.title}. {room.intro} The door leads to{" "}
        {ROOMS[room.next].title}.
      </p>

      <ul className="sr-only">
        {room.frames.map((frame) => (
          <li key={frame.id}>{frame.caption}</li>
        ))}
      </ul>

      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 z-40 bg-[#10101a] transition-opacity duration-200 motion-reduce:transition-none ${
          fading ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

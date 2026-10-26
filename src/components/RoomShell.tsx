"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BoxGeometry,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Group,
  type Texture,
} from "three";
import type { RoomPalette, WindowSpec } from "@/content/rooms";
import { Model } from "./Model";

export const ROOM_DIMENSIONS = {
  width: 10,
  height: 4.5,
  depth: 12,
} as const;

export const BACK_WALL_Z = -ROOM_DIMENSIONS.depth / 2;
export const BACK_WALL_INNER_Z = BACK_WALL_Z + 0.1;

const WALL_THICKNESS = 0.2;
const HALF_WIDTH = ROOM_DIMENSIONS.width / 2;
const HALF_DEPTH = ROOM_DIMENSIONS.depth / 2;
const SIDE_WALL_INNER_X = HALF_WIDTH - WALL_THICKNESS / 2;
const CROWN_Y = ROOM_DIMENSIONS.height - 0.18;

/** Mirrored pairs of windows sit at these z positions on both side walls. */
const WINDOW_Z = [-3.1, 3.1] as const;
/** How far a window stands proud of the plaster, into the room. */
const WINDOW_PROTRUDE = 0.04;
/**
 * The opening is cut a little smaller than the window itself, so the frame
 * overlaps the plaster on every edge. A hole the same size as the model leaves
 * a visible gap along the wall once the model is seated in it.
 */
const WINDOW_HOLE_TRIM = 0.035;
/** Four sections of railing, side by side, cover the glass wall. */
const RAILING_REPEATS = [-3.675, -1.225, 1.225, 3.675] as const;

/** One plaster tile covers this many metres, on every panel and in every room. */
const PLASTER_TILE = 2.6;

const FLOOR_MODEL = "/modles/floor.glb";
const SPACE_MODEL = "/modles/space.glb";
const RAILING_MODEL = "/modles/railing_01.glb";

const SPACE_SIZE = 280;
/** The starfield orbits the room on this radius, in metres. */
const STARFIELD_ORBIT = 22;
const STARFIELD_ORBIT_SPEED = 0.06;
const STARFIELD_SPIN_SPEED = 0.05;

/**
 * The starfield moves in a circle around the room while spinning on its own
 * axis. Spinning alone reads as still, because a star sphere is close to
 * symmetrical; the orbit is what the eye catches through a window.
 */
function Starfield() {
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
    const angle = time * STARFIELD_ORBIT_SPEED;
    group.position.set(
      Math.cos(angle) * STARFIELD_ORBIT,
      0,
      Math.sin(angle) * STARFIELD_ORBIT,
    );
    group.rotation.y = time * STARFIELD_SPIN_SPEED;
  });

  return (
    <group ref={groupRef}>
      <Model
        url={SPACE_MODEL}
        fit="height"
        size={SPACE_SIZE}
        position={[0, -SPACE_SIZE / 2, 0]}
        shadows={false}
      />
    </group>
  );
}

/** Everything the shell alone needs, so a room can warm them up early. */
export const SHELL_MODELS = [
  FLOOR_MODEL,
  "/modles/rug.glb",
  "/modles/ceiling_tiles_texture.glb",
  "/modles/ceiling_lamp_-_11mb.glb",
  SPACE_MODEL,
  RAILING_MODEL,
];

type RoomShellProps = {
  palette: RoomPalette;
  wallTexture: string;
  window: WindowSpec;
  children: ReactNode;
};

/**
 * The floor asset ships with a degenerate index buffer, so only its tiled
 * texture survives: the room builds its own plane and repeats that map.
 */
function TiledFloor({ fallback }: { fallback: string }) {
  const { scene } = useGLTF(FLOOR_MODEL);

  const material = useMemo(() => {
    let map: Texture | null = null;

    scene.traverse((node) => {
      const mesh = node as Mesh;
      if (map || !mesh.isMesh) return;

      const source = (mesh.material as MeshStandardMaterial).map;
      if (!source) return;

      map = source.clone();
      map.wrapS = RepeatWrapping;
      map.wrapT = RepeatWrapping;
      map.repeat.set(6, 7);
      map.needsUpdate = true;
    });

    return new MeshStandardMaterial({
      map,
      color: map ? "#ffffff" : fallback,
      roughness: 0.82,
      metalness: 0,
    });
  }, [scene, fallback]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={material}>
      <planeGeometry args={[ROOM_DIMENSIONS.width, ROOM_DIMENSIONS.depth]} />
    </mesh>
  );
}

/**
 * Plaster walls load after the room is already visible: the walls render with
 * the flat palette colour and take the map as soon as the photo arrives.
 */
function usePlasterTexture(url: string) {
  const [texture, setTexture] = useState<Texture | null>(null);

  useEffect(() => {
    let active = true;

    new TextureLoader().load(url, (loaded) => {
      if (!active) return;

      loaded.wrapS = RepeatWrapping;
      loaded.wrapT = RepeatWrapping;
      loaded.repeat.set(1, 1);
      loaded.colorSpace = SRGBColorSpace;
      loaded.needsUpdate = true;
      setTexture(loaded);
    });

    return () => {
      active = false;
    };
  }, [url]);

  return texture;
}

type PlasterProps = {
  position: [number, number, number];
  width: number;
  height: number;
  depth: number;
  /** One material is shared by every panel, so the room allocates only one. */
  material: MeshStandardMaterial;
  /** Axis the wall runs along; the box is laid out to match. */
  along?: "x" | "z";
};

/**
 * Plaster is mapped from world position rather than from each panel's own
 * bounds: the tile keeps one constant size and the pattern runs on across the
 * seams between the panels around a window instead of restarting per panel.
 */
function PlasterMesh({
  position,
  width,
  height,
  depth,
  material,
  along = "z",
}: PlasterProps) {
  const [offsetX, offsetY, offsetZ] = position;

  const geometry = useMemo(() => {
    const box =
      along === "z"
        ? new BoxGeometry(depth, height, width)
        : new BoxGeometry(width, height, depth);
    const point = box.attributes.position;
    const normal = box.attributes.normal;
    const uv = box.attributes.uv;

    for (let index = 0; index < point.count; index += 1) {
      const x = point.getX(index) + offsetX;
      const y = point.getY(index) + offsetY;
      const z = point.getZ(index) + offsetZ;

      if (Math.abs(normal.getX(index)) > 0.5) {
        uv.setXY(index, z / PLASTER_TILE, y / PLASTER_TILE);
      } else if (Math.abs(normal.getY(index)) > 0.5) {
        uv.setXY(index, x / PLASTER_TILE, z / PLASTER_TILE);
      } else {
        uv.setXY(index, x / PLASTER_TILE, y / PLASTER_TILE);
      }
    }
    uv.needsUpdate = true;

    return box;
  }, [offsetX, offsetY, offsetZ, width, height, depth, along]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh position={position} geometry={geometry} material={material} receiveShadow />
  );
}

type WallPanel = {
  z: number;
  width: number;
  y: number;
  height: number;
};

/**
 * A wall with two window holes is the solid panels between the openings plus a
 * strip under and above each opening. Building it from boxes keeps the hole real
 * without a CSG pass.
 */
function sideWallPanels(window: WindowSpec): WallPanel[] {
  const [backZ, frontZ] = WINDOW_Z;
  const holeWidth = window.width - WINDOW_HOLE_TRIM;
  const holeTop = window.sill + window.height - WINDOW_HOLE_TRIM;
  const half = holeWidth / 2;
  const backStart = backZ - half;
  const backEnd = backZ + half;
  const frontStart = frontZ - half;
  const frontEnd = frontZ + half;
  const openingTop = holeTop;

  return [
    {
      z: (-HALF_DEPTH + backStart) / 2,
      width: backStart + HALF_DEPTH,
      y: ROOM_DIMENSIONS.height / 2,
      height: ROOM_DIMENSIONS.height,
    },
    {
      z: (backEnd + frontStart) / 2,
      width: frontStart - backEnd,
      y: ROOM_DIMENSIONS.height / 2,
      height: ROOM_DIMENSIONS.height,
    },
    {
      z: (frontEnd + HALF_DEPTH) / 2,
      width: HALF_DEPTH - frontEnd,
      y: ROOM_DIMENSIONS.height / 2,
      height: ROOM_DIMENSIONS.height,
    },
    { z: backZ, width: holeWidth, y: window.sill / 2, height: window.sill },
    { z: frontZ, width: holeWidth, y: window.sill / 2, height: window.sill },
    {
      z: backZ,
      width: holeWidth,
      y: (openingTop + ROOM_DIMENSIONS.height) / 2,
      height: ROOM_DIMENSIONS.height - openingTop,
    },
    {
      z: frontZ,
      width: holeWidth,
      y: (openingTop + ROOM_DIMENSIONS.height) / 2,
      height: ROOM_DIMENSIONS.height - openingTop,
    },
  ];
}

export function RoomShell({
  palette,
  wallTexture,
  window,
  children,
}: RoomShellProps) {
  const wallMap = usePlasterTexture(wallTexture);

  const trimMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: palette.trim,
        roughness: 0.62,
        metalness: 0.1,
      }),
    [palette.trim],
  );

  useEffect(() => () => trimMaterial.dispose(), [trimMaterial]);

  const wallMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: palette.wall,
        map: wallMap,
        roughness: 0.94,
        metalness: 0,
      }),
    [palette.wall, wallMap],
  );

  useEffect(() => () => wallMaterial.dispose(), [wallMaterial]);

  const panels = useMemo(() => sideWallPanels(window), [window]);
  const windowX = SIDE_WALL_INNER_X - WINDOW_PROTRUDE + window.depth / 2;

  return (
    <>
      <color attach="background" args={["#05040a"]} />

      {/* The room floats inside one large starfield, so every opening reveals
          the same sky from a different angle. */}
      <Starfield />

      {/* One soft top light is the source for the whole room, so every surface
          reads the same way and no corner falls into a dark pocket. */}
      <ambientLight color={palette.light} intensity={0.58} />
      <hemisphereLight
        args={[palette.light, palette.floor, 0.55]}
        position={[0, ROOM_DIMENSIONS.height, 0]}
      />
      <directionalLight
        position={[0, 6.5, 0.8]}
        color={palette.light}
        intensity={1.05}
      />
      <pointLight
        position={[0, 3.3, 0.3]}
        color={palette.light}
        intensity={7}
        distance={18}
        decay={1.5}
      />

      <Suspense
        fallback={
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[ROOM_DIMENSIONS.width, ROOM_DIMENSIONS.depth]} />
            <meshStandardMaterial
              color={palette.floor}
              roughness={0.72}
              metalness={0.04}
            />
          </mesh>
        }
      >
        <TiledFloor fallback={palette.floor} />
      </Suspense>

      <Model
        url="/modles/rug.glb"
        fit="width"
        size={4.4}
        position={[0, 0.006, 0.2]}
        tint="#d3b995"
        shadows={false}
      />

      {/* Side walls, rebuilt as panels around real window holes. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          {panels.map((panel, index) => (
            <PlasterMesh
              key={index}
              position={[side * HALF_WIDTH, panel.y, panel.z]}
              width={panel.width}
              height={panel.height}
              depth={WALL_THICKNESS}
              material={wallMaterial}
            />
          ))}
        </group>
      ))}

      {/* Both walls carry the same window, mirrored, seated in the hole. */}
      {[-1, 1].map((side) =>
        WINDOW_Z.map((z) => (
          <Model
            key={`${side}-${z}`}
            url={window.model}
            fit="height"
            size={window.height}
            position={[side * windowX, window.sill, z]}
            rotation={[
              0,
              (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (window.yaw ?? 0),
              0,
            ]}
            hide={window.hide ? new RegExp(window.hide) : undefined}
            merge
            shadows={false}
          />
        )),
      )}

      {/* The wall the photos hang on stays solid plaster. */}
      <PlasterMesh
        position={[0, ROOM_DIMENSIONS.height / 2, BACK_WALL_Z]}
        width={ROOM_DIMENSIONS.width}
        height={ROOM_DIMENSIONS.height}
        depth={WALL_THICKNESS}
        along="x"
        material={wallMaterial}
      />

      {/* The wall at the visitor's back is glass, so the room opens onto the
          space. Trim holds the pane in, and the railing runs outside it. */}
      <mesh position={[0, ROOM_DIMENSIONS.height / 2, HALF_DEPTH]}>
        <boxGeometry args={[9.1, ROOM_DIMENSIONS.height - 0.1, 0.02]} />
        <meshStandardMaterial
          color={palette.light}
          transparent
          opacity={0.14}
          roughness={0.08}
          metalness={0}
          depthWrite={false}
        />
      </mesh>

      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 4.65, ROOM_DIMENSIONS.height / 2, HALF_DEPTH]}
          material={trimMaterial}
        >
          <boxGeometry args={[0.4, ROOM_DIMENSIONS.height, 0.28]} />
        </mesh>
      ))}
      <mesh
        position={[0, ROOM_DIMENSIONS.height - 0.12, HALF_DEPTH]}
        material={trimMaterial}
      >
        <boxGeometry args={[9.7, 0.24, 0.28]} />
      </mesh>
      <mesh position={[0, 0.04, HALF_DEPTH]} material={trimMaterial}>
        <boxGeometry args={[9.7, 0.12, 0.28]} />
      </mesh>

      {/* The railing stands inside the room, against the glass, so it reads as
          a balcony rail you could rest on. Repeating it keeps its proportions. */}
      {RAILING_REPEATS.map((x) => (
        <Model
          key={x}
          url={RAILING_MODEL}
          fit="width"
          size={2.45}
          position={[x, 0, HALF_DEPTH - 0.2]}
          shadows={false}
        />
      ))}

      <mesh position={[0, ROOM_DIMENSIONS.height, 0]} receiveShadow>
        <boxGeometry args={[ROOM_DIMENSIONS.width, 0.2, ROOM_DIMENSIONS.depth]} />
        <meshStandardMaterial color={palette.ceiling} roughness={0.95} />
      </mesh>

      {/* A tiled inset and a linear pendant carry the ceiling without more lights. */}
      <Model
        url="/modles/ceiling_tiles_texture.glb"
        fit="width"
        size={ROOM_DIMENSIONS.width}
        stretch={[1, 1, 2.4]}
        repeat={[1, 2.4]}
        rotation={[Math.PI, 0, 0]}
        position={[0, 4.37, 0]}
      />

      <Model
        url="/modles/ceiling_lamp_-_11mb.glb"
        fit="width"
        size={3.4}
        position={[0, 3.5, 0.4]}
        shadows={false}
      />

      {/* Baseboards and crown keep the blockout from reading as bare planes. */}
      <mesh position={[0, 0.11, BACK_WALL_INNER_Z + 0.04]} material={trimMaterial}>
        <boxGeometry args={[ROOM_DIMENSIONS.width, 0.22, 0.08]} />
      </mesh>
      <mesh position={[-SIDE_WALL_INNER_X, 0.11, 0]} material={trimMaterial}>
        <boxGeometry args={[0.08, 0.22, ROOM_DIMENSIONS.depth]} />
      </mesh>
      <mesh position={[SIDE_WALL_INNER_X, 0.11, 0]} material={trimMaterial}>
        <boxGeometry args={[0.08, 0.22, ROOM_DIMENSIONS.depth]} />
      </mesh>

      <mesh position={[0, CROWN_Y, BACK_WALL_INNER_Z + 0.06]} material={trimMaterial}>
        <boxGeometry args={[ROOM_DIMENSIONS.width, 0.14, 0.12]} />
      </mesh>
      <mesh position={[-SIDE_WALL_INNER_X, CROWN_Y, 0]} material={trimMaterial}>
        <boxGeometry args={[0.12, 0.14, ROOM_DIMENSIONS.depth]} />
      </mesh>
      <mesh position={[SIDE_WALL_INNER_X, CROWN_Y, 0]} material={trimMaterial}>
        <boxGeometry args={[0.12, 0.14, ROOM_DIMENSIONS.depth]} />
      </mesh>

      <mesh position={[0, 0.12, HALF_DEPTH - 0.04]} material={trimMaterial}>
        <boxGeometry args={[ROOM_DIMENSIONS.width, 0.24, 0.08]} />
      </mesh>

      {children}
    </>
  );
}

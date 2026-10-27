"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import {
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Points,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Group,
  type Object3D,
  type Texture,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { RoomPalette, WindowSpec } from "@/content/rooms";
import { MODELS, type SpaceId } from "@/content/models";
import { SOFA } from "@/content/layout";
import {
  getImageTexture,
  getModelScene,
  getPreparedModel,
} from "@/scene/assets";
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

const SPACE_SIZE = 280;
/** A visible, continuous drift: the stars are the only ambient motion left. */
const STARFIELD_SPIN_SPEED = 0.14;
/**
 * The point cloud is cleared in a cylinder around the room. Its radius covers
 * the room's diagonal, so no point can swing through a wall as the sky turns.
 */
const SPACE_CLEAR_RADIUS = 8.7;
const SPACE_CLEAR_BOTTOM = -1.5;
const SPACE_CLEAR_TOP = ROOM_DIMENSIONS.height + 2.5;

/** Drop the points that would sit inside the room, keeping the rest of the cloud. */
function clearPointsInsideRoom(model: Object3D) {
  model.updateMatrixWorld(true);
  const world = new Vector3();

  model.traverse((node) => {
    const points = node as Points;
    if (!points.isPoints) return;

    const source = points.geometry;
    const position = source.getAttribute("position");
    if (!position) return;

    const color = source.getAttribute("color");
    const positions: number[] = [];
    const colors: number[] = [];

    for (let index = 0; index < position.count; index += 1) {
      world
        .fromBufferAttribute(position, index)
        .applyMatrix4(points.matrixWorld);

      const inside =
        world.y > SPACE_CLEAR_BOTTOM &&
        world.y < SPACE_CLEAR_TOP &&
        Math.hypot(world.x, world.z) < SPACE_CLEAR_RADIUS;
      if (inside) continue;

      positions.push(
        position.getX(index),
        position.getY(index),
        position.getZ(index),
      );
      if (color) {
        for (let channel = 0; channel < color.itemSize; channel += 1) {
          colors.push(color.getComponent(index, channel));
        }
      }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(positions, 3),
    );
    if (color) {
      geometry.setAttribute(
        "color",
        new Float32BufferAttribute(colors, color.itemSize),
      );
    }
    geometry.computeBoundingSphere();
    points.geometry = geometry;
  });
}

/**
 * Each room gets its own space. The point cloud is trimmed around the room;
 * the skybox exports already surround it from a distance. All three turn on
 * their own axis, without a reduced-motion branch: this is slow ambient
 * scenery, and stopping it made the room look frozen.
 */
function Starfield({ space }: { space: SpaceId }) {
  const groupRef = useRef<Group>(null);
  const backdrop = useMemo(() => {
    const model = getPreparedModel(MODELS[space], {
      size: SPACE_SIZE,
      fit: "height",
      shadows: false,
    });

    if (!model) return null;

    model.position.y -= SPACE_SIZE / 2;
    if (space === "space1") clearPointsInsideRoom(model);
    return model;
  }, [space]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    group.rotation.y += Math.min(delta, 0.05) * STARFIELD_SPIN_SPEED;
  });

  if (!backdrop) return null;

  return (
    <group ref={groupRef}>
      <primitive object={backdrop} dispose={null} />
    </group>
  );
}

type RoomShellProps = {
  palette: RoomPalette;
  wallTexture: string;
  window: WindowSpec;
  space: SpaceId;
  children: ReactNode;
};

/**
 * The floor asset's index buffer cannot be used, so only its tiled texture
 * survives: the room builds its own plane and repeats that map.
 */
function TiledFloor({ fallback }: { fallback: string }) {
  const material = useMemo(() => {
    let map: Texture | null = null;

    try {
      const scene = getModelScene(MODELS.floor);
      if (!scene) throw new Error("no floor scene");
      scene.traverse((node) => {
        const mesh = node as Mesh;
        if (map || !mesh.isMesh) return;

        const mat = mesh.material as MeshStandardMaterial;
        const source = mat.map;
        if (!source) return;

        map = source.clone();
        map.wrapS = RepeatWrapping;
        map.wrapT = RepeatWrapping;
        map.repeat.set(6, 7);
        map.anisotropy = 1;
        map.needsUpdate = true;
      });
    } catch {
      map = null;
    }

    return new MeshStandardMaterial({
      map: map ?? null,
      color: map ? "#ffffff" : fallback,
      roughness: 0.82,
      metalness: 0,
    });
  }, [fallback]);

  useEffect(
    () => () => {
      if (material.map) material.map.dispose();
      material.dispose();
    },
    [material],
  );

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={material}>
      <planeGeometry args={[ROOM_DIMENSIONS.width, ROOM_DIMENSIONS.depth]} />
    </mesh>
  );
}

/** The wall map is preloaded with everything else, so no state or loader here. */
function usePlasterTexture(url: string) {
  return useMemo(() => {
    try {
      const texture = getImageTexture(url);
      if (!texture) return null;
      texture.wrapS = RepeatWrapping;
      texture.wrapT = RepeatWrapping;
      texture.repeat.set(1, 1);
      texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
      return texture;
    } catch {
      return null;
    }
  }, [url]);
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

/**
 * A handful of boxes merged into one draw preserves the window silhouette at a
 * fraction of the geometry and texture cost of a custom window export.
 */
function useWindowGeometry(window: WindowSpec) {
  return useMemo(() => {
    const { width, height, depth } = window;
    const frame = Math.min(0.075, width * 0.06);
    const bars = Math.max(0.026, width * 0.025);
    const parts: BufferGeometry[] = [];

    const add = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z = 0,
    ) => {
      const box = new BoxGeometry(w, h, d);
      box.translate(x, y, z);
      parts.push(box);
    };

    add(width, frame, depth, 0, frame / 2);
    add(width, frame, depth, 0, height - frame / 2);
    add(frame, height - frame * 2, depth, -width / 2 + frame / 2, height / 2);
    add(frame, height - frame * 2, depth, width / 2 - frame / 2, height / 2);

    add(bars, height - frame * 2, depth * 0.55, 0, height / 2);
    add(width - frame * 2, bars, depth * 0.55, 0, height * 0.52);

    add(width + 0.14, 0.06, depth * 1.7, 0, -0.03, depth * 0.2);

    const geometry = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();

    if (!geometry) return new BoxGeometry(width, height, depth);

    geometry.computeBoundingSphere();
    return geometry;
  }, [window]);
}

export function RoomShell({
  palette,
  wallTexture,
  window,
  space,
  children,
}: RoomShellProps) {
  const wallMap = usePlasterTexture(wallTexture);
  const windowGeometry = useWindowGeometry(window);

  useEffect(() => () => windowGeometry.dispose(), [windowGeometry]);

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
        map: wallMap ?? undefined,
        roughness: 0.94,
        metalness: 0,
      }),
    [palette.wall, wallMap],
  );

  useEffect(() => () => wallMaterial.dispose(), [wallMaterial]);

  const glassMaterial = useMemo(
    () =>
      new MeshBasicMaterial({
        color: palette.light,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
        side: DoubleSide,
      }),
    [palette.light],
  );

  useEffect(() => () => glassMaterial.dispose(), [glassMaterial]);

  const panels = useMemo(() => sideWallPanels(window), [window]);
  const windowX = HALF_WIDTH - WINDOW_PROTRUDE;

  return (
    <>
      <color attach="background" args={["#05040a"]} />

      {/* The room floats inside one space, so every opening reveals the same
          sky from a different angle. */}
      <Starfield space={space} />

      {/* A soft top light is the source for the whole room. Drop the extra
          hemisphere pass: ambient + directional + pendant is enough. */}
      <ambientLight color={palette.light} intensity={0.66} />
      <directionalLight
        position={[0, 6.5, 0.8]}
        color={palette.light}
        intensity={1.05}
      />
      <pointLight
        position={[0, 3.3, 0.3]}
        color={palette.light}
        intensity={6}
        distance={18}
        decay={1.5}
      />

      <TiledFloor fallback={palette.floor} />

      <Model
        url={MODELS.rug}
        fit="width"
        size={4.4}
        position={[0, 0.006, 0.2]}
        tint="#d3b995"
        shadows={false}
      />

      {/* The same sofa in every room, facing the glass wall and the space. */}
      <Model
        url={MODELS.sofa}
        fit="height"
        size={SOFA.height}
        position={[SOFA.x, 0, SOFA.z]}
        rotation={[0, Math.PI / 2, 0]}
        merge
        shadows={false}
      />

      {/* Side walls, rebuilt as panels around real window holes. */}
      {[-1, 1].map((side) => (
        <group key={`wall-${side}`}>
          {panels.map((panel, index) => (
            <PlasterMesh
              key={`panel-${side}-${index}`}
              position={[side * HALF_WIDTH, panel.y, panel.z]}
              width={panel.width}
              height={panel.height}
              depth={WALL_THICKNESS}
              material={wallMaterial}
            />
          ))}
        </group>
      ))}

      {/* Both walls carry the same simple window, mirrored, seated in the hole. */}
      {[-1, 1].map((side) =>
        WINDOW_Z.map((z) => (
          <group
            key={`${side}-${z}`}
            position={[side * windowX, window.sill, z]}
            rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          >
            <mesh geometry={windowGeometry} material={trimMaterial} />
            <mesh position={[0, window.height / 2, 0]} material={glassMaterial}>
              <planeGeometry
                args={[window.width - 0.16, window.height - 0.16]}
              />
            </mesh>
          </group>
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
          key={`glass-trim-${side}`}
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
          key={`railing-${x}`}
          url={MODELS.railing}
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
        url={MODELS.ceilingTiles}
        fit="width"
        size={ROOM_DIMENSIONS.width}
        stretch={[1, 1, 2.4]}
        repeat={[1, 2.4]}
        rotation={[Math.PI, 0, 0]}
        position={[0, 4.37, 0]}
      />

      <Model
        url={MODELS.ceilingLamp}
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

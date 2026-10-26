"use client";

import { Html, useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ExtrudeGeometry,
  Shape,
  Vector3,
  type PointLight,
} from "three";
import { CakeBurst } from "./CakeBurst";
import { Candle } from "./Candle";
import { prepareModel } from "./Model";
import { sliceCake } from "./cakeSlices";

export const SLICE_COUNT = 8;

/** The cake model and the cake table it stands on, shared with the birthday room. */
export const CAKE_MODEL = "/modles/cake.glb";
export const CAKE_TABLE_MODEL = "/modles/cake table.glb";
export const CAKE_X = -3.55;
export const CAKE_Z = -2.9;
export const CAKE_TABLE_HEIGHT = 0.87;
const CAKE_WIDTH = 0.72;

/** The candles burn, then one press of F cuts the cake into slices. */
export type CakeStage = "lit" | "cut";

export type CakeControl = {
  stage: CakeStage;
  /** Indices of the slices still on the stand. */
  remaining: readonly number[];
  /** Bumped each time a whole cake is eaten; also refreshes the emoji burst. */
  celebrations: number;
  onFocusChange: (focused: boolean) => void;
  onEat: (slice: number) => void;
  onSummon: () => void;
};

type CakeProps = {
  cake: CakeControl;
  accent: string;
};

const INTERACT_RANGE = 3.2;
const INTERACT_AIM_THRESHOLD = 0.86;
/**
 * The cake keeps the model's shape while it is eaten: the wedges stay exactly
 * where the model had them, so only the slices that are actually gone leave a
 * gap. A spread-out ring of slices read as a second cake under the first.
 */
const SLICE_GAP = 0;
const CANDLE_COUNT = 3;

function sliceShape(radius: number) {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.absarc(
    0,
    0,
    radius,
    -Math.PI / SLICE_COUNT,
    Math.PI / SLICE_COUNT,
    false,
  );
  shape.lineTo(0, 0);
  return shape;
}

type CakeBodyProps = {
  stage: CakeStage;
  remaining: readonly number[];
  onEat: (slice: number) => void;
};

/**
 * The cake is a real model, so its slices are cut out of the loaded geometry.
 * A solid wedge of sponge sits behind each shell piece: the model's cut faces
 * are open, and this keeps them from reading as hollow.
 */
function CakeBody({ stage, remaining, onEat }: CakeBodyProps) {
  const { scene } = useGLTF(CAKE_MODEL);
  const [hoveredSlice, setHoveredSlice] = useState<number | null>(null);

  const prepared = useMemo(
    () => prepareModel(scene, { size: CAKE_WIDTH, fit: "width" }),
    [scene],
  );

  const sliced = useMemo(() => sliceCake(prepared, SLICE_COUNT), [prepared]);

  const fillingGeometry = useMemo(() => {
    if (!sliced) return null;
    const { radius, bottom, top: fillingTop } = sliced.filling;
    const geometry = new ExtrudeGeometry(sliceShape(radius), {
      depth: Math.max(fillingTop - bottom, 0.05),
      bevelEnabled: false,
      curveSegments: 14,
    });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, [sliced]);

  useEffect(
    () => () => {
      fillingGeometry?.dispose();
    },
    [fillingGeometry],
  );

  const cut = stage === "cut" && sliced && fillingGeometry;
  const candleY = sliced ? sliced.filling.top - 0.01 : 0;
  const candleRadius = sliced ? sliced.filling.radius * 0.7 : 0;

  return (
    <>
      {!cut ? <primitive object={prepared} /> : null}

      {cut
        ? sliced.base.map((part, index) => (
            <mesh
              key={`board-${index}`}
              geometry={part.geometry}
              material={part.material}
              castShadow
              receiveShadow
            />
          ))
        : null}

      {cut
        ? sliced.slices.map((slice, index) => {
            if (!remaining.includes(index)) return null;

            const [dx, dz] = slice.direction;
            const hovered = hoveredSlice === index;

            return (
              <group
                key={index}
                position={[dx * SLICE_GAP, 0, dz * SLICE_GAP]}
                onPointerDown={(event) => {
                  if (event.nativeEvent.button !== 2) return;
                  event.stopPropagation();
                  onEat(index);
                }}
                onPointerOver={(event) => {
                  event.stopPropagation();
                  setHoveredSlice(index);
                }}
                onPointerOut={() => setHoveredSlice(null)}
              >
                {slice.parts.map((part, partIndex) => (
                  <mesh
                    key={partIndex}
                    geometry={part.geometry}
                    material={part.material}
                    castShadow
                    receiveShadow
                  />
                ))}

                <mesh
                  geometry={fillingGeometry}
                  position={[0, sliced.filling.bottom, 0]}
                  castShadow
                  receiveShadow
                >
                  <meshStandardMaterial
                    color={hovered ? "#e9c9a3" : "#f1dcc0"}
                    roughness={0.92}
                  />
                </mesh>
              </group>
            );
          })
        : null}

      {stage === "lit" && sliced
        ? Array.from({ length: CANDLE_COUNT }, (_, index) => {
            const angle = (index / CANDLE_COUNT) * Math.PI * 2;
            return (
              <group
                key={`candle-${index}`}
                position={[
                  Math.cos(angle) * candleRadius,
                  candleY,
                  Math.sin(angle) * candleRadius,
                ]}
              >
                <Candle height={0.11} radius={0.018} phase={index * 1.7} />
              </group>
            );
          })
        : null}
    </>
  );
}

export function Cake({ cake, accent }: CakeProps) {
  const { stage, remaining, celebrations, onFocusChange, onEat, onSummon } = cake;
  const camera = useThree((state) => state.camera);
  const [hovered, setHovered] = useState(false);
  const [near, setNear] = useState(false);
  const [aimed, setAimed] = useState(false);
  const nearRef = useRef(false);
  const aimedRef = useRef(false);
  const reduceMotion = useRef(false);
  const lightRef = useRef<PointLight>(null);

  const cakeCenter = useMemo(
    () => new Vector3(CAKE_X, CAKE_TABLE_HEIGHT + 0.35, CAKE_Z),
    [],
  );
  const lookDirection = useMemo(() => new Vector3(), []);
  const toCake = useMemo(() => new Vector3(), []);

  useEffect(() => {
    reduceMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useEffect(() => {
    onFocusChange(near && (hovered || aimed));
  }, [hovered, near, aimed, onFocusChange]);

  useEffect(() => () => onFocusChange(false), [onFocusChange]);

  const checkDistance = () => {
    const nextNear = camera.position.distanceTo(cakeCenter) < INTERACT_RANGE;
    if (nextNear !== nearRef.current) {
      nearRef.current = nextNear;
      setNear(nextNear);
    }

    // Aiming counts as hovering: in first person the crosshair is the cursor,
    // so keyboard-only visitors can reach the cake without a pointer move.
    toCake.subVectors(cakeCenter, camera.position).normalize();
    camera.getWorldDirection(lookDirection);
    const nextAimed =
      nearRef.current && lookDirection.dot(toCake) > INTERACT_AIM_THRESHOLD;
    if (nextAimed !== aimedRef.current) {
      aimedRef.current = nextAimed;
      setAimed(nextAimed);
    }
  };

  useFrame(({ clock }) => {
    // Walking up to the cake has to arm the prompt even without a pointer move.
    checkDistance();

    if (stage !== "lit" || reduceMotion.current) return;

    const time = clock.elapsedTime;

    if (lightRef.current) {
      // Layered sines give a candle-like flicker without hard random jumps.
      lightRef.current.intensity =
        1.15 +
        Math.sin(time * 13.2) * 0.22 +
        Math.sin(time * 7.4 + 1.3) * 0.16 +
        Math.sin(time * 21.7 + 2.4) * 0.1;
    }
  });

  const empty = remaining.length === 0;
  const prompt =
    stage === "lit"
      ? "Press F to blow out the candles"
      : empty
        ? "Click to summon a new cake"
        : "Right-click a slice to eat it";

  return (
    <group
      position={[CAKE_X, CAKE_TABLE_HEIGHT, CAKE_Z]}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        checkDistance();
      }}
      onPointerMove={checkDistance}
      onPointerOut={() => setHovered(false)}
    >
      <Suspense fallback={null}>
        <CakeBody stage={stage} remaining={remaining} onEat={onEat} />
      </Suspense>

      {stage === "lit" ? (
        <pointLight
          ref={lightRef}
          position={[0, 0.72, 0]}
          color="#ffb45a"
          intensity={1.4}
          distance={2.8}
        />
      ) : null}

      {empty ? (
        <group position={[0, 0.1, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.24, 0]}>
            <ringGeometry args={[0.24, 0.32, 32]} />
            <meshBasicMaterial color={accent} transparent opacity={0.5} />
          </mesh>
          <mesh
            position={[0, 0.2, 0]}
            onClick={(event) => {
              if (!nearRef.current) return;
              event.stopPropagation();
              onSummon();
            }}
            onPointerOver={(event) => {
              event.stopPropagation();
              setHovered(true);
              checkDistance();
            }}
            onPointerOut={() => setHovered(false)}
          >
            <cylinderGeometry args={[0.34, 0.34, 0.42, 20]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ) : null}

      {celebrations > 0 ? <CakeBurst key={celebrations} y={1.1} /> : null}

      {near && (hovered || aimed) ? (
        <Html
          position={[0, 1.15, 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div className="glass-chip whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium tracking-wide text-[#f6ebdd]">
            {prompt}
          </div>
        </Html>
      ) : null}
    </group>
  );
}

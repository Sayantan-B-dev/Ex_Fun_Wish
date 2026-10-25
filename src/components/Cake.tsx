"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ExtrudeGeometry,
  Shape,
  Vector3,
  type PointLight,
} from "three";
import { CakeBurst } from "./CakeBurst";
import { Candle } from "./Candle";

export const SLICE_COUNT = 8;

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
  trim: string;
  accent: string;
};

const CAKE_X = -3.55;
const CAKE_Z = -2.9;
const PEDESTAL_TOP = 0.87;
const SLICE_RADIUS = 0.4;
const SLICE_HEIGHT = 0.18;
const CANDLE_Y = PEDESTAL_TOP + SLICE_HEIGHT;
const INTERACT_RANGE = 3.2;
const INTERACT_AIM_THRESHOLD = 0.86;
/** How far each cut slice slides outward, so the cuts read at a glance. */
const SLICE_GAP = 0.05;

const CANDLE_OFFSETS: [number, number][] = [
  [0.16, 0],
  [-0.08, 0.14],
  [-0.08, -0.14],
];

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

export function Cake({ cake, trim, accent }: CakeProps) {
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
    () => new Vector3(CAKE_X, PEDESTAL_TOP, CAKE_Z),
    [],
  );
  const lookDirection = useMemo(() => new Vector3(), []);
  const toCake = useMemo(() => new Vector3(), []);

  const sliceGeometry = useMemo(() => {
    const geometry = new ExtrudeGeometry(sliceShape(SLICE_RADIUS), {
      depth: SLICE_HEIGHT,
      bevelEnabled: false,
      curveSegments: 12,
    });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, []);

  const frostingGeometry = useMemo(() => {
    const geometry = new ExtrudeGeometry(sliceShape(SLICE_RADIUS - 0.015), {
      depth: 0.025,
      bevelEnabled: false,
      curveSegments: 12,
    });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, []);

  useEffect(() => {
    reduceMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useEffect(() => {
    onFocusChange(near && (hovered || aimed));
  }, [hovered, near, aimed, onFocusChange]);

  useEffect(() => () => onFocusChange(false), [onFocusChange]);

  useEffect(
    () => () => {
      sliceGeometry.dispose();
      frostingGeometry.dispose();
    },
    [sliceGeometry, frostingGeometry],
  );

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
      position={[CAKE_X, 0, CAKE_Z]}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        checkDistance();
      }}
      onPointerMove={checkDistance}
      onPointerOut={() => setHovered(false)}
    >
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.36, 0.84, 24]} />
        <meshStandardMaterial color={trim} roughness={0.5} metalness={0.24} />
      </mesh>

      <mesh position={[0, 0.855, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.46, 0.46, 0.03, 32]} />
        <meshStandardMaterial color={trim} roughness={0.45} metalness={0.3} />
      </mesh>

      {remaining.map((slice) => {
        const angle = (slice * Math.PI * 2) / SLICE_COUNT;
        const cut = stage === "cut";
        // Small per-slice offsets keep the cut pieces from looking stamped out.
        const spread = cut ? Math.sin(slice * 12.9898) * 0.045 : 0;
        const wobble = cut ? Math.sin(slice * 7.13) * 0.06 : 0;

        return (
          <group
            key={slice}
            position={[0, PEDESTAL_TOP, 0]}
            rotation={[0, angle + wobble, 0]}
          >
            <group position={[cut ? SLICE_GAP : 0, 0, spread]}>
              <mesh
                geometry={sliceGeometry}
                castShadow
                receiveShadow
                onPointerDown={(event) => {
                  if (stage !== "cut" || event.nativeEvent.button !== 2) return;
                  if (!nearRef.current) return;
                  event.stopPropagation();
                  onEat(slice);
                }}
              >
                <meshStandardMaterial color="#f1ddc4" roughness={0.86} />
              </mesh>
              <mesh
                geometry={frostingGeometry}
                position={[0, SLICE_HEIGHT, 0]}
                castShadow
              >
                <meshStandardMaterial color={accent} roughness={0.66} />
              </mesh>
            </group>
          </group>
        );
      })}

      {stage === "lit"
        ? CANDLE_OFFSETS.map(([x, z], index) => (
            <group key={index} position={[x, CANDLE_Y, z]}>
              <Candle height={0.18} radius={0.028} phase={index * 1.9} />
            </group>
          ))
        : null}

      {stage === "lit" ? (
        <pointLight
          ref={lightRef}
          position={[0, 1.35, 0]}
          color="#ffb45a"
          intensity={1.4}
          distance={2.8}
        />
      ) : null}

      {empty ? (
        <group position={[0, PEDESTAL_TOP + 0.02, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.3, 0.4, 32]} />
            <meshBasicMaterial color={accent} transparent opacity={0.5} />
          </mesh>
          <mesh
            position={[0, 0.1, 0]}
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
            <cylinderGeometry args={[0.46, 0.46, 0.24, 20]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ) : null}

      {celebrations > 0 ? (
        <CakeBurst key={celebrations} y={CANDLE_Y} />
      ) : null}

      {near && (hovered || aimed) ? (
        <Html
          position={[0, 1.5, 0]}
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

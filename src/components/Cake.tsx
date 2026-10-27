"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Vector3, type Group, type Material, type Mesh } from "three";
import { CakeBurst } from "./CakeBurst";
import { SparkleBurst } from "./SparkleBurst";
import { getPreparedModel } from "@/scene/assets";
import { MODELS } from "@/content/models";
import { BIRTHDAY_CAKE } from "@/content/layout";

/** The cake model and the cake table it stands on, shared with the birthday room. */
export const CAKE_MODEL = MODELS.cake;
export const CAKE_TABLE_MODEL = MODELS.cakeTable;
export const CAKE_X = BIRTHDAY_CAKE.x;
export const CAKE_Z = BIRTHDAY_CAKE.z;
export const CAKE_TABLE_HEIGHT = BIRTHDAY_CAKE.height;
const CAKE_WIDTH = 0.72;

/** One click picks up and eats the whole cake; the bare table summons another. */
export type CakeStage = "ready" | "empty";

export type CakeControl = {
  stage: CakeStage;
  /** Bumped each time a cake is eaten; also refreshes the emoji burst. */
  celebrations: number;
  onEatStart: () => void;
  onEat: () => void;
  onSummon: () => void;
};

type CakeProps = {
  cake: CakeControl;
};

const INTERACT_RANGE = 3.2;
const INTERACT_AIM_THRESHOLD = 0.82;
const EAT_SECONDS = 1.68;
const EAT_MS = EAT_SECONDS * 1000;
// A drag across the room should not eat the cake by accident.
const TAP_TOLERANCE = 6;

function smoothstep(start: number, end: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/**
 * The whole cake lifts toward the visitor's view, tips, then fades out. The
 * room only swaps to the empty table after the eat beat, so the score and emoji
 * burst land after it.
 */
function CakeBody({ stage, eating }: { stage: CakeStage; eating: boolean }) {
  const prepared = useMemo(() => {
    try {
      return getPreparedModel(CAKE_MODEL, {
        size: CAKE_WIDTH,
        fit: "width",
        merge: true,
      });
    } catch {
      return null;
    }
  }, []);
  const materials = useMemo(() => {
    if (!prepared) return [];

    const clones = new Map<Material, Material>();
    prepared.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh || !mesh.material) return;

      const source = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      const next = source.map((material) => {
        let clone = clones.get(material);
        if (!clone) {
          clone = material.clone();
          clones.set(material, clone);
        }
        return clone;
      });

      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    });

    return [...clones.values()];
  }, [prepared]);
  const groupRef = useRef<Group>(null);
  const camera = useThree((state) => state.camera);
  const reducedMotion = useRef(false);
  const progress = useRef(0);
  const towardCamera = useMemo(() => new Vector3(), []);

  useEffect(() => {
    reducedMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useEffect(
    () => () => {
      for (const material of materials) material.dispose();
    },
    [materials],
  );

  const setOpacity = (value: number) => {
    const transparent = value < 0.999;
    for (const material of materials) {
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.needsUpdate = true;
      }
      material.opacity = value;
      material.depthWrite = value > 0.99;
    }
  };

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    if (!eating) {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      group.scale.setScalar(1);
      setOpacity(1);
      progress.current = 0;
      return;
    }

    progress.current = Math.min(
      1,
      progress.current + Math.min(delta, 0.1) / EAT_SECONDS,
    );

    const t = progress.current;
    const lift = smoothstep(0, 0.45, t);
    const bite = smoothstep(0.42, 1, t);

    if (reducedMotion.current) {
      setOpacity(1 - smoothstep(0.02, 1, t));
      return;
    }

    towardCamera.set(
      camera.position.x - CAKE_X,
      camera.position.y - (CAKE_TABLE_HEIGHT + 0.35),
      camera.position.z - CAKE_Z,
    );
    if (towardCamera.lengthSq() > 0.0001) towardCamera.normalize();

    group.position.set(
      towardCamera.x * 0.48 * lift,
      0.58 * lift,
      towardCamera.z * 0.48 * lift,
    );
    group.rotation.x =
      -0.28 * lift + Math.sin(t * Math.PI * 2) * 0.07 * bite;
    group.rotation.y = 0.34 * lift;
    group.rotation.z = Math.sin(t * Math.PI * 3) * 0.1 * bite;
    group.scale.setScalar(1 - 0.12 * lift);

    setOpacity(1 - smoothstep(0.02, 1, t));
  });

  if (!prepared || stage === "empty") return null;

  return (
    <group ref={groupRef}>
      <primitive object={prepared} dispose={null} />
    </group>
  );
}

export function Cake({ cake }: CakeProps) {
  const { stage, celebrations, onEatStart, onEat, onSummon } = cake;
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const [hovered, setHovered] = useState(false);
  const [near, setNear] = useState(false);
  const [aimed, setAimed] = useState(false);
  const [eating, setEating] = useState(false);
  const [summonBurst, setSummonBurst] = useState(0);
  const previousStage = useRef(stage);
  const nearRef = useRef(false);
  const aimedRef = useRef(false);
  const eatingRef = useRef(false);
  const eatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cakeCenter = useMemo(
    () => new Vector3(CAKE_X, CAKE_TABLE_HEIGHT + 0.35, CAKE_Z),
    [],
  );
  const lookDirection = useMemo(() => new Vector3(), []);
  const toCake = useMemo(() => new Vector3(), []);

  const beginEat = useCallback(() => {
    if (stage !== "ready" || eatingRef.current) return;

    eatingRef.current = true;
    setEating(true);
    onEatStart();
    eatTimer.current = setTimeout(() => {
      eatTimer.current = null;
      onEat();
      eatingRef.current = false;
      setEating(false);
    }, EAT_MS);
  }, [onEat, onEatStart, stage]);

  useEffect(
    () => () => {
      if (eatTimer.current) clearTimeout(eatTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (previousStage.current === "empty" && stage === "ready") {
      setSummonBurst((current) => current + 1);
    }
    previousStage.current = stage;
  }, [stage]);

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

  useFrame(checkDistance);

  // While the pointer is locked, mouse clicks keep their last screen position,
  // so the crosshair decides: if the visitor is aiming at the cake, the click
  // eats or summons it.
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (window.matchMedia("(pointer: coarse)").matches) return;
      if (!document.pointerLockElement) return;
      if (!nearRef.current || !aimedRef.current) return;

      const target = event.target;
      const onRoom =
        target instanceof Element &&
        (target === gl.domElement || target.contains(gl.domElement));
      if (!onRoom) return;

      if (stage === "ready") beginEat();
      else if (stage === "empty") onSummon();
    };

    window.addEventListener("click", handleClick);
    return () => window.removeEventListener("click", handleClick);
  }, [beginEat, gl, stage, onSummon]);

  const empty = stage === "empty";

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
      onClick={(event) => {
        if (event.delta > TAP_TOLERANCE) return;
        if (document.pointerLockElement) return;
        if (!nearRef.current) return;

        event.stopPropagation();
        if (stage === "ready") beginEat();
        else if (stage === "empty") onSummon();
      }}
    >
      {empty ? null : <CakeBody stage={stage} eating={eating} />}

      {empty ? (
        <group position={[0, 0.1, 0]}>
          {/* Invisible target: the bare table is summonable without a marker. */}
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.45, 0.45, 0.5, 16]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ) : null}

      {summonBurst > 0 ? (
        <SparkleBurst
          key={`summon-${summonBurst}`}
          position={[0, 0.78, 0]}
          color="#ffe4a0"
          count={72}
          life={1.45}
          size={0.085}
          spread={1.5}
          lift={2.2}
          gravity={1.7}
        />
      ) : null}

      {celebrations > 0 ? (
        <CakeBurst key={`cake-${celebrations}`} y={1.1} seed={celebrations} />
      ) : null}

      {near && (hovered || aimed) ? (
        <Html
          position={empty ? [0, 0.1, 0.08] : [0, 0.34, 0.24]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div className="whitespace-nowrap rounded-md border border-[#ffc7d4]/60 bg-[#c23b5c]/90 px-3 py-1.5 text-xs font-medium tracking-wide text-[#fff2f5] shadow-lg backdrop-blur-sm">
            {eating ? (
              "Picking it up..."
            ) : stage === "ready" ? (
              <>
                <span className="pointer-coarse:hidden">
                  Click to eat the cake
                </span>
                <span className="hidden pointer-coarse:inline">
                  Tap to eat the cake
                </span>
              </>
            ) : (
              <>
                <span className="pointer-coarse:hidden">
                  Click to summon a new cake
                </span>
                <span className="hidden pointer-coarse:inline">
                  Tap to summon a new cake
                </span>
              </>
            )}
          </div>
        </Html>
      ) : null}
    </group>
  );
}

"use client";

import { useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CanvasTexture,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
  type Texture,
} from "three";
import { Model } from "./Model";
import { WallText } from "./WallText";

type PictureFrameProps = {
  position: [number, number, number];
  tone: string;
  trim: string;
  size?: [number, number];
  image?: string;
  caption?: string;
};

/** Captions only appear once the visitor is close enough to read them. */
const CAPTION_RANGE = 4.2;
// A drag across the frame (touch look) should not toggle the caption.
const TAP_TOLERANCE = 6;

const FRAME_MODEL = "/modles/frame_1default.glb";

/**
 * Neighbouring frames butt up against each other on the gallery wall. Fading
 * each photo out at its own border stops the seam between two pictures from
 * reading as one joined image.
 */
let edgeFade: CanvasTexture | null = null;

function getEdgeFade() {
  if (edgeFade) return edgeFade;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext("2d");
  if (!context) return null;

  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.22,
    size / 2,
    size / 2,
    size * 0.5,
  );
  gradient.addColorStop(0, "rgba(24, 16, 26, 0)");
  gradient.addColorStop(0.72, "rgba(24, 16, 26, 0.16)");
  gradient.addColorStop(1, "rgba(24, 16, 26, 0.34)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);

  edgeFade = new CanvasTexture(canvas);
  edgeFade.colorSpace = SRGBColorSpace;
  return edgeFade;
}

type PhotoBoundaryProps = {
  children: ReactNode;
};

/**
 * A failed photo must not take the room down with it: the boundary drops the
 * photo and the frame keeps showing its flat placeholder colour.
 */
class PhotoBoundary extends Component<PhotoBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function preparePhotoTexture(texture: Texture) {
  // TextureLoader leaves colour space unset; photos are colour data.
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
}

function FramePhoto({
  url,
  width,
  height,
}: {
  url: string;
  width: number;
  height: number;
}) {
  const texture = useTexture(url, preparePhotoTexture);

  // Cover-fit through UVs so the shared loader texture is never mutated and
  // the photo fills the opening instead of stretching.
  const geometry = useMemo(() => {
    const next = new PlaneGeometry(width, height);
    const image = texture.image as { width?: number; height?: number } | null;
    const imageWidth = image?.width ?? 0;
    const imageHeight = image?.height ?? 0;

    if (imageWidth > 0 && imageHeight > 0) {
      const imageAspect = imageWidth / imageHeight;
      const frameAspect = width / height;
      const uv = next.attributes.uv;

      let repeatX = 1;
      let repeatY = 1;

      if (imageAspect > frameAspect) {
        repeatX = frameAspect / imageAspect;
      } else {
        repeatY = imageAspect / frameAspect;
      }

      if (repeatX !== 1 || repeatY !== 1) {
        const offsetX = (1 - repeatX) / 2;
        const offsetY = (1 - repeatY) / 2;

        for (let index = 0; index < uv.count; index += 1) {
          uv.setXY(
            index,
            uv.getX(index) * repeatX + offsetX,
            uv.getY(index) * repeatY + offsetY,
          );
        }
        uv.needsUpdate = true;
      }
    }

    return next;
  }, [texture, width, height]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const edge = useMemo(() => getEdgeFade(), []);

  return (
    <>
      <mesh geometry={geometry} position={[0, 0, 0.08]}>
        <meshStandardMaterial map={texture} roughness={0.74} metalness={0} />
      </mesh>

      {edge ? (
        <mesh position={[0, 0, 0.085]}>
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial
            map={edge}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ) : null}
    </>
  );
}

export function PictureFrame({
  position,
  tone,
  trim,
  size = [1.1, 1.35],
  image,
  caption,
}: PictureFrameProps) {
  const [width, height] = size;
  const camera = useThree((state) => state.camera);
  const framePosition = useMemo(() => new Vector3(...position), [position]);
  const [hovered, setHovered] = useState(false);
  const [near, setNear] = useState(false);
  const [pinned, setPinned] = useState(false);
  const nearRef = useRef(false);

  // Distance is re-checked on pointer movement instead of every frame, so the
  // scene never pushes React state from the render loop. Pointer movement fires
  // far more often than the answer changes, so only a real change updates state.
  const checkDistance = () => {
    const closeBy =
      camera.position.distanceTo(framePosition) < CAPTION_RANGE;
    if (closeBy === nearRef.current) return;
    nearRef.current = closeBy;
    setNear(closeBy);
  };

  const showCaption = Boolean(caption) && near && (hovered || pinned);
  const captionHeight = height * 0.32;
  const mouldingWidth = width + 0.3;
  const mouldingHeight = height + 0.3;

  return (
    <group position={position}>
      {/* The imported moulding sits behind an inner trim box: the custom frame
          gives the silhouette, the box keeps the photo edge crisp. */}
      <Model
        url={FRAME_MODEL}
        fit="height"
        size={mouldingHeight}
        stretch={[mouldingWidth / (0.88 * (mouldingHeight / 0.605)), 1, 1]}
        paint={trim}
        position={[0, -mouldingHeight / 2, -0.03]}
        shadows={false}
      />

      <mesh castShadow>
        <boxGeometry args={[width + 0.18, height + 0.18, 0.1]} />
        <meshStandardMaterial
          color={trim}
          emissive={hovered ? trim : "#000000"}
          emissiveIntensity={hovered ? 0.14 : 0}
          roughness={0.48}
          metalness={0.26}
        />
      </mesh>

      <mesh position={[0, 0, 0.072]}>
        <planeGeometry args={[width + 0.04, height + 0.04]} />
        <meshStandardMaterial color="#f4e9d8" roughness={0.92} />
      </mesh>

      <mesh position={[0, 0, 0.076]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color={tone} roughness={0.88} />
      </mesh>

      {image ? (
        <PhotoBoundary>
          <Suspense fallback={null}>
            <FramePhoto url={image} width={width} height={height} />
          </Suspense>
        </PhotoBoundary>
      ) : (
        <mesh position={[0, 0, 0.078]}>
          <circleGeometry args={[Math.min(width, height) * 0.16, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
        </mesh>
      )}

      <group position={[0, -height / 2 + captionHeight / 2, 0]}>
        <mesh position={[0, 0, 0.086]}>
          <planeGeometry args={[width, captionHeight]} />
          <meshBasicMaterial
            color="#0d0d16"
            transparent
            opacity={showCaption ? 0.7 : 0}
            depthWrite={false}
          />
        </mesh>

        <WallText
          text={caption ?? ""}
          position={[0, 0, 0.088]}
          size={[width * 0.9, height * 0.2]}
          fontSize={24}
          fontWeight={500}
          color="#f6ebdd"
          opacity={showCaption ? 0.96 : 0}
        />
      </group>

      {/* Invisible hit plane so the whole frame is one hover target. */}
      <mesh
        position={[0, 0, 0.09]}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
          checkDistance();
        }}
        onPointerMove={checkDistance}
        onPointerOut={() => setHovered(false)}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta > TAP_TOLERANCE) return;
          const closeBy =
            camera.position.distanceTo(framePosition) < CAPTION_RANGE;
          nearRef.current = closeBy;
          setNear(closeBy);
          if (closeBy) setPinned((shown) => !shown);
        }}
      >
        <planeGeometry args={[width + 0.22, height + 0.22]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

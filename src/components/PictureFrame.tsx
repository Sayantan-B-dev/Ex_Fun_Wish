"use client";

import { useFrame, useThree } from "@react-three/fiber";
import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CanvasTexture,
  LinearFilter,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Vector3,
  type Mesh,
} from "three";
import { Model } from "./Model";
import { WallText } from "./WallText";
import { getImageTexture } from "@/scene/assets";
import { MODELS } from "@/content/models";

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
// The caption sheet takes the lower half of the photo.
const CAPTION_HEIGHT_RATIO = 0.5;
// GIF frames are re-uploaded at 30 fps from a small canvas, not decoded into
// the scene as a giant still.
const GIF_FRAME_MS = 1000 / 30;
const GIF_TEXTURE_SIZE = 512;

const FRAME_MODEL = MODELS.frame;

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

function isGifUrl(url: string) {
  return url.toLowerCase().split("?")[0].endsWith(".gif");
}

/** Minimal WebCodecs shape, kept local so the app still typechecks without it. */
type GifFrame = {
  image: { duration: number | null; close: () => void };
};
type GifDecoder = {
  tracks: {
    ready: Promise<void>;
    selectedTrack: { frameCount: number } | null;
  };
  decode: (options: { frameIndex: number }) => Promise<GifFrame>;
  close: () => void;
};

function getImageDecoder() {
  return (
    globalThis as unknown as {
      ImageDecoder?: new (init: {
        data: ArrayBuffer;
        type: string;
      }) => GifDecoder;
    }
  ).ImageDecoder;
}

/**
 * TextureLoader hands back an HTMLImageElement, and some browsers stop
 * advancing its frames once it is only used as a texture source. Blitting that
 * image into a small canvas on a timer and re-uploading the canvas keeps every
 * GIF moving, at a predictable cost no matter how large the source animation is.
 */
function usePhotoTexture(url: string) {
  const source = getImageTexture(url);

  return useMemo(() => {
    const image = source?.image as HTMLImageElement | null | undefined;
    const ready = Boolean(image?.complete && image.naturalWidth > 0);

    if (isGifUrl(url) && image && ready) {
      const scale = Math.min(
        1,
        GIF_TEXTURE_SIZE /
          Math.max(image.naturalWidth, image.naturalHeight),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      context?.drawImage(image, 0, 0, canvas.width, canvas.height);

      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 1;
      // Mipmaps would be rebuilt on every animated upload; linear filtering is
      // enough at the distance the gallery is viewed from.
      texture.generateMipmaps = false;
      texture.minFilter = LinearFilter;
      texture.needsUpdate = true;

      return { texture, canvas, context, image };
    }

    return { texture: source, canvas: null, context: null, image: null };
  }, [source, url]);
}

/**
 * Browsers pause GIF frames for images they never render, and a plain LAN
 * address has no WebCodecs decoder. Parking a 1px copy in the document keeps
 * the source image advancing while the fallback blits it into the texture.
 */
function parkGifInDocument(image: HTMLImageElement) {
  const previousStyle = image.getAttribute("style");
  image.style.cssText =
    "position: fixed; left: 0; top: 0; width: 1px; height: 1px; opacity: 0.01; pointer-events: none;";
  document.body.appendChild(image);

  return () => {
    image.remove();
    if (previousStyle === null) image.removeAttribute("style");
    else image.setAttribute("style", previousStyle);
  };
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
  const photo = usePhotoTexture(url);
  const texture = photo.texture;
  const elapsed = useRef(0);
  const decoderRef = useRef<GifDecoder | null>(null);

  // An HTMLImageElement can stop advancing once it is only used as a texture
  // source. Decode the GIF explicitly instead, then paint each frame into the
  // canvas texture at its authored delay.
  useEffect(() => {
    const canvas = photo.canvas;
    const context = photo.context;
    const canvasTexture = photo.texture;
    const Decoder = getImageDecoder();
    if (!canvas || !context || !canvasTexture || !isGifUrl(url) || !Decoder) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let decoder: GifDecoder | null = null;
    let pending: Promise<GifFrame> | null = null;

    // Every decode is marked handled at creation: closing the decoder during
    // a room change rejects the in-flight frame and would otherwise surface as
    // an unhandled AbortError.
    const decodeFrame = (target: GifDecoder, index: number) => {
      const request = target.decode({ frameIndex: index });
      request.catch(() => undefined);
      return request;
    };

    const play = async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.arrayBuffer();
        if (cancelled) return;

        const active = new Decoder({ data, type: "image/gif" });
        decoder = active;
        if (!cancelled) decoderRef.current = active;
        await active.tracks.ready;
        if (cancelled) return;

        const track = active.tracks.selectedTrack;
        const frameCount = track?.frameCount ?? 0;
        if (!track || frameCount < 2) throw new Error("Not an animation");

        let index = 0;
        pending = decodeFrame(active, index);

        while (!cancelled) {
          const { image } = await pending;
          if (cancelled) {
            try {
              image.close();
            } catch {
              // ignore
            }
            break;
          }

          try {
            context.drawImage(
              image as unknown as CanvasImageSource,
              0,
              0,
              canvas.width,
              canvas.height,
            );
            canvasTexture.needsUpdate = true;
          } catch {
            // ignore draw errors
          }

          // Clip absurd delays so a broken GIF cannot freeze the frame.
          const delay = Math.max(
            20,
            Math.min(1000, (image.duration ?? 100000) / 1000),
          );
          try {
            image.close();
          } catch {
            // ignore
          }
          if (cancelled) break;
          index = (index + 1) % frameCount;
          pending = decodeFrame(active, index);

          await new Promise<void>((resolve) => {
            if (cancelled) {
              resolve();
              return;
            }
            // The timer is cleared on unmount, so the wait still ends there.
            timer = setTimeout(() => {
              timer = null;
              resolve();
            }, delay);
          });
        }
      } catch {
        // Fall back to copying the image element below.
        try {
          decoder?.close();
        } catch {
          // ignore
        }
        decoder = null;
        if (!cancelled) decoderRef.current = null;
      } finally {
        try {
          pending?.then(({ image }) => {
            try {
              image.close();
            } catch {
              // ignore
            }
          }).catch(() => undefined);
        } catch {
          // ignore
        }
        pending = null;
      }
    };

    void play();

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      try {
        decoder?.close();
      } catch {
        // ignore
      }
      decoderRef.current = null;
    };
  }, [photo, url]);

  // The fallback path can only blit frames the browser keeps advancing, and
  // WebCodecs is missing on a plain LAN address or can refuse an authored GIF.
  // Parking the image covers both cases; the decoder path ignores it.
  useEffect(() => {
    const image = photo.image;
    if (!image || !photo.canvas) return;
    return parkGifInDocument(image);
  }, [photo]);

  useFrame((_, delta) => {
    // The decoder owns the canvas while it runs; this path is the fallback.
    if (decoderRef.current) return;
    if (!texture || !photo.context || !photo.canvas || !photo.image) return;

    elapsed.current += delta * 1000;
    if (elapsed.current < GIF_FRAME_MS) return;
    elapsed.current %= GIF_FRAME_MS;

    try {
      photo.context.drawImage(
        photo.image,
        0,
        0,
        photo.canvas.width,
        photo.canvas.height,
      );
      texture.needsUpdate = true;
    } catch {
      // A frame decoded late simply waits for the next tick.
    }
  });

  // Only the local GIF canvas belongs to this frame; the shared loader texture
  // is cached for the whole session and must not be disposed here.
  useEffect(() => () => {
    if (photo.canvas) photo.texture.dispose();
  }, [photo]);

  // Cover-fit through UVs so the shared loader texture is never mutated and
  // the photo fills the opening instead of stretching.
  const geometry = useMemo(() => {
    const next = new PlaneGeometry(width, height);
    const image = texture?.image as
      | { width?: number; height?: number }
      | null
      | undefined;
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

  if (!texture) return null;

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
  const [aimed, setAimed] = useState(false);
  const nearRef = useRef(false);
  const hitRef = useRef<Mesh>(null);
  const aimRay = useRef(new Raycaster());
  const aimDirection = useRef(new Vector3());
  const aimedRef = useRef(false);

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

  // Hover is mouse-only, so the crosshair also reveals a frame's caption when
  // the visitor is close enough to read it.
  useFrame(() => {
    const hit = hitRef.current;
    if (!hit) return;

    const closeBy =
      camera.position.distanceTo(framePosition) < CAPTION_RANGE;
    let next = false;

    if (closeBy) {
      camera.getWorldDirection(aimDirection.current);
      aimRay.current.set(camera.position, aimDirection.current);
      next = aimRay.current.intersectObject(hit, false).length > 0;
    }

    if (next === aimedRef.current) return;
    aimedRef.current = next;
    setAimed(next);
  });

  const showCaption = Boolean(caption) && (pinned || aimed || (near && hovered));
  const captionHeight = height * CAPTION_HEIGHT_RATIO;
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
        tint={trim}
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
          <FramePhoto url={image} width={width} height={height} />
        </PhotoBoundary>
      ) : (
        <mesh position={[0, 0, 0.078]}>
          <circleGeometry args={[Math.min(width, height) * 0.16, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
        </mesh>
      )}

      <group
        position={[0, -height / 2 + captionHeight / 2, 0]}
        visible={showCaption}
      >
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
          size={[width * 0.92, captionHeight * 0.84]}
          fontSize={72}
          fontWeight={500}
          color="#f6ebdd"
          opacity={showCaption ? 0.96 : 0}
        />
      </group>

      {/* Invisible hit plane so the whole frame is one hover target. */}
      <mesh
        ref={hitRef}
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

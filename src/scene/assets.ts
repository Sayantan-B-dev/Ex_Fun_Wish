"use client";

import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import {
  CanvasTexture,
  Mesh,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  type AnimationClip,
  type Material,
  type Object3D,
} from "three";
import { MODEL_URLS } from "@/content/models";
import { ROOMS, ROOM_ORDER } from "@/content/rooms";
import {
  mergeModelByMaterial,
  prepareModel,
  type PrepareOptions,
} from "@/components/modelUtils";

export type AssetState = {
  ready: boolean;
  /** 0–100, based on bytes when the server reports lengths. */
  percent: number;
  loadedBytes: number;
  totalBytes: number;
  completed: number;
  count: number;
  current: string;
  failed: number;
};

const FRAME_URLS: readonly string[] = [
  ...new Set(
    ROOM_ORDER.flatMap((id) =>
      ROOMS[id].frames.flatMap((frame) => (frame.image ? [frame.image] : [])),
    ),
  ),
];

/**
 * A still frame is a texture; an animated one is a short clip that the loader
 * downloads like a track. Both keep their authored name in `rooms.ts`/`config`.
 */
const VIDEO_EXTENSIONS = /\.(mp4|webm|m4v|mov)$/i;

export function isVideoUrl(url: string) {
  return VIDEO_EXTENSIONS.test(url.split("?")[0]);
}

const VIDEO_URLS = FRAME_URLS.filter(isVideoUrl);

const IMAGE_URLS: readonly string[] = [
  ...new Set([
    ...ROOM_ORDER.map((id) => ROOMS[id].wallTexture),
    ...FRAME_URLS.filter((url) => !isVideoUrl(url)),
  ]),
];

const ASSET_URLS = [...MODEL_URLS, ...IMAGE_URLS, ...VIDEO_URLS];

/** 1024² source textures are capped here so huge skyboxes stay affordable. */
export const MODEL_TEXTURE_SIZE = 1024;
const IMAGE_TEXTURE_SIZE = 1024;

const modelCache = new Map<string, Object3D>();
const animationCache = new Map<string, readonly AnimationClip[]>();
const imageCache = new Map<string, Texture>();
/** Downloaded tracks and clips: the blob URL is what actually plays. */
const mediaCache = new Map<string, string>();
const mediaRequests = new Map<string, Promise<void>>();
const preparedCache = new Map<string, Object3D>();
const mergedCache = new Map<string, Object3D>();
const optimisedTextures = new WeakMap<Texture, Texture>();

let assetState: AssetState = {
  ready: false,
  percent: 0,
  loadedBytes: 0,
  totalBytes: 0,
  completed: 0,
  count: ASSET_URLS.length,
  current: "",
  failed: 0,
};

const listeners = new Set<(state: AssetState) => void>();
let preloadPromise: Promise<void> | null = null;

export function getAssetState() {
  return assetState;
}

export function subscribeAssets(listener: (state: AssetState) => void) {
  listeners.add(listener);
  listener(assetState);
  return () => {
    listeners.delete(listener);
  };
}

function publish(patch: Partial<AssetState>) {
  assetState = { ...assetState, ...patch };
  for (const listener of listeners) listener(assetState);
}

function baseName(url: string) {
  const clean = url.split("?")[0];
  return clean.slice(clean.lastIndexOf("/") + 1);
}

/** Keep the decode peak low: all-at-once GLB loads hold several textures at once. */
async function runLimited(tasks: (() => Promise<void>)[], limit: number) {
  let next = 0;

  const workers = Array.from(
    { length: Math.min(limit, tasks.length) },
    async () => {
      while (next < tasks.length) {
        const index = next;
        next += 1;
        await tasks[index]();
      }
    },
  );

  await Promise.all(workers);
}

/** HEAD is cheap and gives the progress bar a stable denominator. */
async function measure(urls: readonly string[]) {
  const sizes = await Promise.all(
    urls.map(async (url) => {
      try {
        const response = await fetch(url, { method: "HEAD" });
        const length = Number(response.headers.get("content-length"));
        return Number.isFinite(length) && length > 0 ? length : 0;
      } catch {
        return 0;
      }
    }),
  );

  return sizes;
}

export function preloadAssets(
  musicUrls: readonly string[] = [],
): Promise<void> {
  for (const url of musicUrls) {
    if (!ASSET_URLS.includes(url)) ASSET_URLS.push(url);
  }
  publish({ count: ASSET_URLS.length });

  if (preloadPromise) return preloadPromise;

  if (assetState.ready) {
    preloadPromise = Promise.resolve();
    return preloadPromise;
  }

  preloadPromise = runPreload(musicUrls).catch((error) => {
    console.error("Asset preload failed", error);
    publish({ ready: true, percent: 100 });
  });

  return preloadPromise;
}

async function runPreload(musicUrls: readonly string[]) {
  const sizes = await measure(ASSET_URLS);
  const totalBytes = sizes.reduce((total, size) => total + size, 0);
  const loadedByUrl = new Map<string, number>();
  const cores = navigator.hardwareConcurrency ?? 4;
  const limit = cores >= 8 ? 4 : 3;
  let completed = 0;
  let failed = 0;
  let lastPublish = 0;
  let lastPercent = 0;

  const report = (url: string, loaded: number, done = false) => {
    const known = sizes[ASSET_URLS.indexOf(url)];
    loadedByUrl.set(url, done && known ? known : loaded);

    if (done) completed += 1;

    const now = performance.now();
    const final = completed === ASSET_URLS.length;
    if (!final && now - lastPublish < 90) return;
    lastPublish = now;

    const loadedBytes = [...loadedByUrl.values()].reduce(
      (total, value) => total + value,
      0,
    );
    const bytePercent =
      totalBytes > 0
        ? (loadedBytes / totalBytes) * 100
        : (completed / ASSET_URLS.length) * 100;
    lastPercent = Math.max(lastPercent, Math.min(final ? 100 : 99, bytePercent));

    publish({
      percent: final ? 100 : lastPercent,
      loadedBytes,
      totalBytes,
      completed,
      count: ASSET_URLS.length,
      current: baseName(url),
      failed,
    });
  };

  const loadModel = async (url: string) => {
    try {
      const gltf: GLTF = await new GLTFLoader().loadAsync(url, (event) => {
        report(url, event.loaded);
      });

      try {
        optimiseScene(gltf.scene);
      } catch (error) {
        // A texture that refuses to re-encode must not cost the whole model.
        console.warn(`Could not optimise ${url}`, error);
      }
      modelCache.set(url, gltf.scene);
      animationCache.set(url, gltf.animations ?? []);
    } catch (error) {
      failed += 1;
      console.warn(`Could not load ${url}`, error);
    } finally {
      report(url, sizes[ASSET_URLS.indexOf(url)] || 0, true);
    }
  };

  const loadImage = async (url: string) => {
    try {
      const texture = await new TextureLoader().loadAsync(url, (event) => {
        report(url, event.loaded);
      });

      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 1;
      const optimised = optimiseTexture(texture, IMAGE_TEXTURE_SIZE);
      if (optimised !== texture) disposeTexture(texture);
      imageCache.set(url, optimised);
    } catch (error) {
      failed += 1;
      console.warn(`Could not load ${url}`, error);
    } finally {
      report(url, sizes[ASSET_URLS.indexOf(url)] || 0, true);
    }
  };

  const loadMedia = async (url: string) => {
    try {
      await cacheMediaFile(url, (loaded) => report(url, loaded));
    } catch (error) {
      failed += 1;
      console.warn(`Could not load ${url}`, error);
    } finally {
      report(url, sizes[ASSET_URLS.indexOf(url)] || 0, true);
    }
  };

  await runLimited(
    [
      ...MODEL_URLS.map((url) => () => loadModel(url)),
      ...IMAGE_URLS.map((url) => () => loadImage(url)),
      ...VIDEO_URLS.map((url) => () => loadMedia(url)),
      ...musicUrls.map((url) => () => loadMedia(url)),
    ],
    limit,
  );

  publish({
    ready: true,
    percent: 100,
    completed: ASSET_URLS.length,
    count: ASSET_URLS.length,
    failed,
    current: "",
  });
}

/** Throws when the file failed; the model/frame boundary turns that into a gap. */
/** Null while the cache is empty (HMR re-evaluates this module mid-scene). */
export function getModelScene(url: string) {
  const scene = modelCache.get(url);
  if (!scene) return null;
  return scene;
}

export function getModelAnimations(url: string) {
  return animationCache.get(url) ?? [];
}

/** Null while the cache is empty (HMR re-evaluates this module mid-scene). */
export function getImageTexture(url: string) {
  const texture = imageCache.get(url);
  if (!texture) return null;
  return texture;
}

async function cacheMediaFile(
  url: string,
  onProgress?: (loaded: number) => void,
) {
  if (mediaCache.has(url)) return;

  const pending = mediaRequests.get(url);
  if (pending) {
    await pending;
    return;
  }

  const request = (async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const type = response.headers.get("content-type") || "audio/mpeg";
    const reader = response.body?.getReader();
    const chunks: BlobPart[] = [];
    let loaded = 0;

    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(new Uint8Array(value));
        loaded += value.byteLength;
        onProgress?.(loaded);
      }
    }

    const blob = reader ? new Blob(chunks, { type }) : await response.blob();
    mediaCache.set(url, URL.createObjectURL(blob));
  })();

  mediaRequests.set(url, request);
  try {
    await request;
  } finally {
    mediaRequests.delete(url);
  }
}

/** Fetch the next tracks quietly, outside the intro's progress total. */
export async function preloadMusic(urls: readonly string[]) {
  await Promise.all(
    urls.map(async (url) => {
      try {
        await cacheMediaFile(url);
      } catch (error) {
        console.warn(`Could not preload music ${url}`, error);
      }
    }),
  );
}

/** Prefer the already-downloaded blob; fall back to the network URL on failure. */
function getMediaUrl(url: string) {
  return mediaCache.get(url) ?? url;
}

export function getMusicPlaybackUrl(url: string) {
  return getMediaUrl(url);
}

export function getVideoUrl(url: string) {
  return getMediaUrl(url);
}

function prepareKey(url: string, options: PrepareOptions) {
  return JSON.stringify([
    url,
    options.size,
    options.fit ?? "height",
    options.stretch ?? null,
    options.repeat ?? null,
    options.tint ?? null,
    options.emissive ?? null,
    options.emissiveIntensity ?? null,
    options.hide ? [options.hide.source, options.hide.flags] : null,
    Boolean(options.merge),
    options.shadows !== false,
  ]);
}

/**
 * The prepared template is built once per option set and then cloned. Clones
 * share geometry and materials, so four windows or eight frames cost one copy
 * of the data instead of four or eight.
 */
export function getPreparedModel(url: string, options: PrepareOptions) {
  const scene = getModelScene(url);
  if (!scene) return null;

  const key = prepareKey(url, options);
  let template = preparedCache.get(key);

  if (!template) {
    template = prepareModel(scene, options);
    preparedCache.set(key, template);
  }

  return template.clone(true);
}

/** The avatar's many meshes are merged once and cloned into each preview. */
export function getMergedModel(url: string) {
  const scene = getModelScene(url);
  if (!scene) return null;

  let template = mergedCache.get(url);

  if (!template) {
    template = scene.clone(true);
    template.updateMatrixWorld(true);
    mergeModelByMaterial(template);
    mergedCache.set(url, template);
  }

  return template.clone(true);
}

function optimiseScene(root: Object3D) {
  const materials = new Set<Material>();

  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;

    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) materials.add(material);
  });

  const replaced = new Set<Texture>();

  const optimiseValue = (value: unknown): unknown => {
    if (value instanceof Texture) {
      const optimised = optimiseTexture(value, MODEL_TEXTURE_SIZE);
      if (optimised !== value) replaced.add(value);
      return optimised;
    }

    if (
      Array.isArray(value) &&
      value.some((item) => item instanceof Texture)
    ) {
      return value.map(optimiseValue);
    }

    return value;
  };

  for (const material of materials) {
    const fields = material as unknown as Record<string, unknown>;
    for (const key of Object.keys(fields)) {
      const current = fields[key];
      const optimised = optimiseValue(current);
      if (optimised !== current) fields[key] = optimised;
    }
    material.needsUpdate = true;
  }

  // Two texture slots can point at the same decoded image. Never close an
  // image that a surviving texture still needs.
  const liveImages = new Set<unknown>();
  const collectLive = (value: unknown) => {
    if (value instanceof Texture) {
      if (value.image) liveImages.add(value.image);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) collectLive(item);
    }
  };

  for (const material of materials) {
    const fields = material as unknown as Record<string, unknown>;
    for (const key of Object.keys(fields)) collectLive(fields[key]);
  }

  const closedImages = new Set<unknown>();
  for (const texture of replaced) {
    const image = texture.image as unknown;
    if (image && liveImages.has(image)) {
      texture.dispose();
      continue;
    }
    if (image && closedImages.has(image)) {
      texture.dispose();
      continue;
    }
    if (image) closedImages.add(image);
    disposeTexture(texture);
  }
}

function optimiseTexture(source: Texture, maxSize: number) {
  const cached = optimisedTextures.get(source);
  if (cached) return cached;

  const image = source.image as
    | (CanvasImageSource & { width?: number; height?: number })
    | null;
  const width = image?.width ?? 0;
  const height = image?.height ?? 0;

  source.anisotropy = 1;

  if (!image || !width || !height || Math.max(width, height) <= maxSize) {
    optimisedTextures.set(source, source);
    return source;
  }

  const scale = maxSize / Math.max(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));

  const context = canvas.getContext("2d");
  if (!context) {
    optimisedTextures.set(source, source);
    return source;
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const optimised = new CanvasTexture(canvas);
  optimised.colorSpace = source.colorSpace;
  optimised.wrapS = source.wrapS;
  optimised.wrapT = source.wrapT;
  optimised.magFilter = source.magFilter;
  optimised.minFilter = source.minFilter;
  optimised.flipY = source.flipY;
  optimised.repeat.copy(source.repeat);
  optimised.offset.copy(source.offset);
  optimised.center.copy(source.center);
  optimised.rotation = source.rotation;
  optimised.premultiplyAlpha = source.premultiplyAlpha;
  optimised.anisotropy = 1;
  optimised.needsUpdate = true;

  optimisedTextures.set(source, optimised);
  return optimised;
}

function disposeTexture(texture: Texture) {
  const image = texture.image as { close?: () => void } | null;
  image?.close?.();
  texture.dispose();
}

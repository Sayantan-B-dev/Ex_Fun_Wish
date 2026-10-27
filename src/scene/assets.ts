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
import {
  mergeModelByMaterial,
  prepareModel,
  type PrepareOptions,
} from "@/components/modelUtils";

export type AssetState = {
  ready: boolean;
  /** 0–100, divided into one equal section per file in the index. */
  percent: number;
  completed: number;
  count: number;
  current: string;
  failed: number;
};

export type FileIndexEntry = {
  index: number;
  type: "model" | "image" | "video" | "music";
  url: string;
  size: number;
  niceName: string;
};

export type FileIndex = {
  version: number;
  totalFiles: number;
  files: FileIndexEntry[];
};

export type AssetLoadStats = {
  totalFiles: number;
  completed: number;
  failed: number;
  currentFile: string;
  percent: number;
};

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

let fileIndex: FileIndex | null = null;
let preloadFileList: FileIndexEntry[] = [];

let assetState: AssetState = {
  ready: false,
  percent: 0,
  completed: 0,
  count: 0,
  current: "",
  failed: 0,
};

const listeners = new Set<(state: AssetState) => void>();
let preloadPromise: Promise<void> | null = null;

/**
 * Resolve the public folder root at runtime so the JSON index can be fetched
 * from the same origin as the other assets without a hard-coded base path.
 */
function publicUrl(path: string): string {
  if (typeof window === "undefined") return path;
  const base = window.location.origin;
  return `${base}${path}`;
}

async function loadFileIndex(): Promise<FileIndexEntry[]> {
  const response = await fetch(publicUrl("/fetch_file_index.json"));
  if (!response.ok) throw new Error(`HTTP ${response.status} loading file index`);
  const index: FileIndex = await response.json();
  fileIndex = index;
  preloadFileList = index.files;
  return index.files;
}

/** Smallest-file-first dispatch so the progress bar fills from the quick wins. */
function dispatchOrder(files: FileIndexEntry[]): FileIndexEntry[] {
  return [...files].sort((a, b) => a.size - b.size);
}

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

export function preloadAssets(
  extraMusicUrls: readonly string[] = [],
): Promise<void> {
  if (preloadPromise) return preloadPromise;

  if (assetState.ready) {
    preloadPromise = Promise.resolve();
    return preloadPromise;
  }

  preloadPromise = runPreload(extraMusicUrls).catch((error) => {
    console.error("Asset preload failed", error);
    publish({ ready: true, percent: 100 });
  });

  return preloadPromise;
}

async function runPreload(extraMusicUrls: readonly string[]) {
  const files = await loadFileIndex();
  const totalFiles = files.length;

  // Merge any extra music URLs (the opening track comes from the index already;
  // later tracks are warmed outside the intro via preloadMusic, so this branch
  // is really here for forwards-compatibility rather than the current call site).
  const loadingList = extraMusicUrls.length > 0
    ? [...files, ...extraMusicUrls.map((url, i) => ({
        index: files.length + i,
        type: "music" as const,
        url,
        size: 0,
        niceName: url.split("/").pop() ?? "music",
      }))]
    : files;

  const dispatch = dispatchOrder(loadingList);
  const sectionSize = 100 / dispatch.length;

  // Concurrency scales down for huge files so one 19 MB skybox does not starve
  // the dozens of tiny frames and wall textures that can render the room usable.
  const cores = navigator.hardwareConcurrency ?? 4;
  const heavyCount = dispatch.filter((f) => f.size > 5_000_000).length;
  const lightCount = dispatch.length - heavyCount;
  const limit = Math.max(
    2,
    Math.min(cores, lightCount > heavyCount * 2 ? 6 : 4),
  );

  const completedSet = new Set<number>();
  let completed = 0;
  let failed = 0;
  let lastPublish = 0;

  const reportDone = (entry: FileIndexEntry) => {
    completed += 1;
    completedSet.add(entry.index);

    const now = performance.now();
    const shouldThrottle = now - lastPublish < 80;
    lastPublish = now;

    const percent = Math.min(100, Math.round((completed / dispatch.length) * 100));

    if (!shouldThrottle || completed === dispatch.length) {
      publish({
        percent,
        completed,
        count: dispatch.length,
        current: entry.niceName,
        failed,
      });
    }
  };

  const loadModel = async (entry: FileIndexEntry) => {
    try {
      const gltf: GLTF = await new GLTFLoader().loadAsync(entry.url, (event) => {
        // Per-file progress tick during GLB download (optional; the section
        // mark happens on completion so the bar reads as clean blocks).
      });

      try {
        optimiseScene(gltf.scene);
      } catch (error) {
        console.warn(`Could not optimise ${entry.url}`, error);
      }
      modelCache.set(entry.url, gltf.scene);
      animationCache.set(entry.url, gltf.animations ?? []);
    } catch (error) {
      failed += 1;
      console.warn(`Could not load ${entry.url}`, error);
    } finally {
      reportDone(entry);
    }
  };

  const loadImage = async (entry: FileIndexEntry) => {
    try {
      const texture = await new TextureLoader().loadAsync(entry.url, () => {
        // Per-file progress tick during image download.
      });

      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 1;
      const optimised = optimiseTexture(texture, IMAGE_TEXTURE_SIZE);
      if (optimised !== texture) disposeTexture(texture);
      imageCache.set(entry.url, optimised);
    } catch (error) {
      failed += 1;
      console.warn(`Could not load ${entry.url}`, error);
    } finally {
      reportDone(entry);
    }
  };

  const loadMedia = async (entry: FileIndexEntry) => {
    try {
      await cacheMediaFile(entry.url);
    } catch (error) {
      failed += 1;
      console.warn(`Could not load ${entry.url}`, error);
    } finally {
      reportDone(entry);
    }
  };

  const classify = (entry: FileIndexEntry): "model" | "image" | "media" => {
    if (entry.type === "model") return "model";
    if (entry.type === "image") return "image";
    return "media";
  };

  const tasks: (() => Promise<void>)[] = dispatch.map((entry) => {
    const kind = classify(entry);
    if (kind === "model") return () => loadModel(entry);
    if (kind === "image") return () => loadImage(entry);
    return () => loadMedia(entry);
  });

  await runLimited(tasks, limit);

  publish({
    ready: true,
    percent: 100,
    completed: dispatch.length,
    count: dispatch.length,
    current: "",
    failed,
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

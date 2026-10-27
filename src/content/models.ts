/**
 * Every model the experience loads, in one place. Rooms reference these keys,
 * and the loader resolves each URL through the active tier, so an asset can
 * never be preloaded under one URL and requested under another.
 */
export const MODELS = {
  frame: "/modles/frame.glb",
  floor: "/modles/floor.glb",
  rug: "/modles/rug.glb",
  sofa: "/modles/sofa.glb",
  ceilingTiles: "/modles/ceiling-tiles.glb",
  ceilingLamp: "/modles/ceiling-lamp.glb",
  space1: "/modles/space1.glb",
  space2: "/modles/space2.glb",
  space3: "/modles/space3.glb",
  railing: "/modles/railing.glb",
  bookcase: "/modles/bookcase.glb",
  classicTable: "/modles/classic-table.glb",
  chair: "/modles/chair.glb",
  books: "/modles/books.glb",
  cakeTable: "/modles/cake-table.glb",
  cake: "/modles/cake.glb",
  victorianTable: "/modles/victorian-table.glb",
  candle: "/modles/candle.glb",
  candleCluster: "/modles/candle-cluster.glb",
  player: "/modles/player.glb",
  cat: "/modles/cat.glb",
  catBox: "/modles/cat-box.glb",
  limcaCat: "/modles/limca-cat.glb",
} as const;

export type ModelKey = keyof typeof MODELS;

/**
 * Smaller exports for slow connections and touch devices. Every URL must also
 * exist on disk; the file index gives these entries the `low` tier.
 * `candle` and `candleCluster` may share one reduced file.
 */
export const LOW_MODEL_VARIANTS = {
  books: "/modles/books-low.glb",
  candle: "/modles/candle-low.glb",
  candleCluster: "/modles/candle-low.glb",
  classicTable: "/modles/classic-table-low.glb",
  player: "/modles/player-low.glb",
  victorianTable: "/modles/victorian-table-low.glb",
} as const satisfies Partial<Record<ModelKey, string>>;

const LOW_BY_MODEL = new Map<string, string>(
  Object.entries(LOW_MODEL_VARIANTS).map(([key, url]) => [
    MODELS[key as ModelKey],
    url,
  ]),
);

export const LOW_MODEL_URLS: readonly string[] = [
  ...new Set(Object.values(LOW_MODEL_VARIANTS)),
];

/** Maps a logical model URL to its reduced file when the tier asks for one. */
export function getModelUrlForTier(url: string, low: boolean) {
  return low ? (LOW_BY_MODEL.get(url) ?? url) : url;
}

/** Each room carries one of the prepared space backdrops. */
export type SpaceId = "space1" | "space2" | "space3";

export const MODEL_URLS: readonly string[] = Object.values(MODELS);

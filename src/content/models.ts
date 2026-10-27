/**
 * Every model the experience loads, in one place. The asset loader warms this
 * whole list during the intro, and the rooms reference the same keys, so an
 * asset can never be preloaded under one URL and requested under another.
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

/** Each room carries one of the prepared space backdrops. */
export type SpaceId = "space1" | "space2" | "space3";

export const MODEL_URLS: readonly string[] = Object.values(MODELS);

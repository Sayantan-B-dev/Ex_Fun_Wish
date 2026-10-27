/**
 * Every model the experience loads, in one place. The asset loader warms this
 * whole list during the intro, and the rooms reference the same keys, so an
 * asset can never be preloaded under one URL and requested under another.
 */
export const MODELS = {
  frame: "/modles/frame_1default.glb",
  floor: "/modles/floor.glb",
  rug: "/modles/rug.glb",
  sofa: "/modles/sofa-lowres.glb",
  ceilingTiles: "/modles/ceiling_tiles_texture.glb",
  ceilingLamp: "/modles/ceiling_lamp_-_11mb.glb",
  space1: "/modles/space1.glb",
  space2: "/modles/space2.glb",
  space3: "/modles/space3.glb",
  railing: "/modles/railing_01.glb",
  bookcase: "/modles/antique_wooden_bookcase_-_game_model.glb",
  classicTable: "/modles/classic_table.glb",
  chair: "/modles/chair.glb",
  books: "/modles/books_and_magazines.glb",
  cakeTable: "/modles/cake table.glb",
  cake: "/modles/cake.glb",
  victorianTable: "/modles/victorian_coffee_table for room 1.glb",
  candle: "/modles/candle_not_for_cake.glb",
  candleCluster: "/modles/candle.glb",
  player: "/modles/player_model.glb",
  cat: "/modles/oiiaioooooiai_cat.glb",
  catBox: "/modles/cat_box_meme.glb",
  limcaCat: "/modles/limca_cat.glb",
} as const;

/** Each room carries one of the prepared space backdrops. */
export type SpaceId = "space1" | "space2" | "space3";

export const MODEL_URLS: readonly string[] = Object.values(MODELS);

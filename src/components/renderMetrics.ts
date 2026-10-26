/**
 * The renderer's per-frame counters, published by a bridge inside the canvas
 * and read by the stats card outside it. A plain object keeps this off React's
 * render path: the numbers change every frame and no component should re-render
 * for them.
 */
export type RenderMetrics = {
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
};

export const renderMetrics: RenderMetrics = {
  calls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
};

"use client";

import { useEffect, useState } from "react";
import {
  getAssetState,
  preloadAssets,
  subscribeAssets,
  type AssetState,
} from "./assets";

/** One preload pass for the whole app, with progress shared through a store. */
export function useAssets(
  enabled = true,
  extraMusicUrls: readonly string[] = [],
) {
  const [state, setState] = useState<AssetState>(getAssetState);

  useEffect(() => subscribeAssets(setState), []);

  useEffect(() => {
    if (enabled) void preloadAssets(extraMusicUrls);
  }, [enabled, extraMusicUrls]);

  return state;
}

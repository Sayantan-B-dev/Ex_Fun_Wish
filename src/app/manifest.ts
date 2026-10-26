import type { MetadataRoute } from "next";
import { CONTENT } from "@/content/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: CONTENT.site.name,
    short_name: CONTENT.site.name,
    description: CONTENT.site.description,
    start_url: "/",
    display: "standalone",
    background_color: CONTENT.site.backgroundColor,
    theme_color: CONTENT.site.themeColor,
    icons: CONTENT.site.manifestIcons.map((icon) => ({ ...icon })),
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "لُقطة | سوق المستعمل في الكويت", short_name: "لُقطة", lang: "ar", dir: "rtl",
    start_url: "/", display: "standalone", background_color: "#F7F5F0", theme_color: "#172A36",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
  };
}

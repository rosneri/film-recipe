import { fileURLToPath } from "node:url";
import { folderWorld } from "../src/index.mjs";

export default {
  worlds: { shop: folderWorld(fileURLToPath(new URL("site", import.meta.url))) },
  theme: {
    colors: { background: "#0f1a10", glow: "#3f7a45", "glow-low": "#1c3a20", accent: "#b9dc8f", edge: "#5d7a5a" },
  },
};

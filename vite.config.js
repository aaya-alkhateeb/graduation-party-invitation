import { defineConfig } from "vite";
import { readFileSync } from "node:fs";

const webConfig = readFileSync(new URL("./web.config", import.meta.url), "utf8");

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "emit-web-config",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "web.config", source: webConfig });
      },
    },
  ],
  server: {
    host: "0.0.0.0",
    allowedHosts: ["terminal.local"],
  },
});

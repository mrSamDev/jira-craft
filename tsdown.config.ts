import { readFileSync } from "node:fs";
import { defineConfig } from "tsdown";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));

export default defineConfig({
  entry: ["src/cli.ts"],
  format: "esm",
  target: "node20",
  clean: true,
  fixedExtension: false,
  shims: true,
  deps: {
    onlyBundle: false,
  },
  define: {
    "process.env.JC_VERSION": JSON.stringify(pkg.version),
  },
});

import { resolve } from "node:path";
import { build } from "esbuild";

const root = resolve(import.meta.dirname, "..");

await build({
	entryPoints: [resolve(root, "src", "server.ts")],
	outfile: resolve(root, "dist", "server.mjs"),
	bundle: true,
	platform: "node",
	target: "node24",
	format: "esm",
	sourcemap: true,
	external: ["@electric-sql/pglite"],
	banner: {
		js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
	},
	logLevel: "warning",
});

console.log("Built api/dist/server.mjs");

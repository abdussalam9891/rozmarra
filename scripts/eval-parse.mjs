// npm run eval:parse -- --provider gemini|anthropic
// Calls the real AI. Keys and models come from .env.local and are never printed.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createViteServer } from "vitest/node";

const { values } = parseArgs({ options: { provider: { type: "string" } } });
if (values.provider !== "gemini" && values.provider !== "anthropic") {
  console.error("Usage: npm run eval:parse -- --provider gemini|anthropic");
  process.exit(1);
}

const root = fileURLToPath(new URL("../", import.meta.url));
if (existsSync(`${root}.env.local`)) process.loadEnvFile(`${root}.env.local`);

// Vite only to load the TypeScript with its "@/" paths: no web server is started.
const vite = await createViteServer({
  root,
  configFile: false,
  logLevel: "error",
  appType: "custom",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  resolve: { alias: { "@": root.replace(/[\\/]$/, "") } },
});
try {
  const { run } = await vite.ssrLoadModule("/evals/run.ts");
  process.exitCode = await run(values.provider);
} finally {
  await vite.close();
}

#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const index = path.join(dist, "client", "index.html");
const worker = path.join(root, "worker", "index.js");
const genericGeneration = path.join(root, "worker", "genericGeneration.js");
const toolTemplates = path.join(root, "worker", "toolTemplates.generated.js");
const hosting = path.join(root, ".openai", "hosting.json");

for (const file of [index, worker, genericGeneration, toolTemplates, hosting]) {
  if (!existsSync(file)) throw new Error("Missing Sites build input: " + file);
}

mkdirSync(path.join(dist, "server"), { recursive: true });
mkdirSync(path.join(dist, ".openai"), { recursive: true });
copyFileSync(worker, path.join(dist, "server", "index.js"));
copyFileSync(genericGeneration, path.join(dist, "server", "genericGeneration.js"));
copyFileSync(toolTemplates, path.join(dist, "server", "toolTemplates.generated.js"));
copyFileSync(hosting, path.join(dist, ".openai", "hosting.json"));

console.log("Prepared Sites build: generation worker modules and dist/.openai/hosting.json");

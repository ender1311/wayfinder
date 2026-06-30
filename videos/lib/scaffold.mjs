#!/usr/bin/env node
// Scaffold a tutorial feature's landscape + portrait compositions from the shared engine
// template. Every feature reuses the SAME validated engine + layout; only the per-feature
// CONTENT object (videos/<feature>/content.js) and beats.json differ.
//
// Usage: node lib/scaffold.mjs <feature>
// Requires: videos/<feature>/content.js  (a file defining `window.__CONTENT = {...};`)
// Produces: videos/<feature>/{landscape,portrait}/{index.html,hyperframes.json,package.json}

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const LIB = dirname(fileURLToPath(import.meta.url));
const VIDEOS = resolve(LIB, "..");

const feature = process.argv[2];
if (!feature) { console.error("Usage: scaffold.mjs <feature>"); process.exit(1); }

const featureDir = join(VIDEOS, feature);
const template = readFileSync(join(LIB, "tutorial.template.html"), "utf8");
const portraitCss = readFileSync(join(LIB, "portrait.css"), "utf8").replace(/\s+$/, "");
const content = readFileSync(join(featureDir, "content.js"), "utf8").trim();

// Inject the feature content between the engine template's content markers.
const START = "/* __CONTENT_START__ */";
const END = "/* __CONTENT_END__ */";
const s = template.indexOf(START), e = template.indexOf(END);
if (s < 0 || e < 0) { console.error("template missing content markers"); process.exit(1); }
const landscape =
  template.slice(0, s + START.length) + "\n      " + content + "\n      " + template.slice(e);

// Portrait: swap the <style> block + canvas dimensions, keep engine + content identical.
let portrait = landscape
  .replace(/<style>[\s\S]*?<\/style>/, "<style>\n" + portraitCss + "\n    </style>")
  .replace('content="width=1920, height=1080"', 'content="width=1080, height=1920"')
  .replace('data-width="1920" data-height="1080"', 'data-width="1080" data-height="1920"');

const hyperframes = JSON.stringify({
  $schema: "https://hyperframes.heygen.com/schema/hyperframes.json",
  registry: "https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry",
  paths: { blocks: "compositions", components: "compositions/components", assets: "assets" },
}, null, 2);

for (const [orient, html] of [["landscape", landscape], ["portrait", portrait]]) {
  const dir = join(featureDir, orient);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), html);
  writeFileSync(join(dir, "hyperframes.json"), hyperframes + "\n");
  writeFileSync(join(dir, "package.json"), JSON.stringify({
    name: `${feature}-${orient}`, private: true, type: "module",
    scripts: {
      dev: "npx --yes hyperframes@0.6.112 preview",
      check: "npx --yes hyperframes@0.6.112 lint && npx --yes hyperframes@0.6.112 validate",
      render: "npx --yes hyperframes@0.6.112 render",
    },
  }, null, 2) + "\n");
}
console.log(`scaffolded ${feature}: landscape + portrait`);

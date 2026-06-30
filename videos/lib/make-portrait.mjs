#!/usr/bin/env node
// Derive a portrait (1080x1920) composition from a landscape index.html by swapping the
// <style> block and the canvas dimensions, keeping the engine + content script identical.
//
// Usage: node make-portrait.mjs <landscapeIndex.html> <portrait.css> <outPortraitIndex.html>
import { readFileSync, writeFileSync } from "node:fs";

const [, , srcArg, cssArg, outArg] = process.argv;
if (!srcArg || !cssArg || !outArg) {
  console.error("Usage: make-portrait.mjs <landscapeIndex> <portrait.css> <outPortraitIndex>");
  process.exit(1);
}
let html = readFileSync(srcArg, "utf8");
const css = readFileSync(cssArg, "utf8").replace(/\s+$/, "");

// Replace the first <style>...</style> block with portrait CSS.
html = html.replace(/<style>[\s\S]*?<\/style>/, "<style>\n" + css + "\n    </style>");
// Swap canvas dimensions.
html = html.replace('content="width=1920, height=1080"', 'content="width=1080, height=1920"');
html = html.replace('data-width="1920" data-height="1080"', 'data-width="1080" data-height="1920"');

writeFileSync(outArg, html);
console.log("wrote " + outArg);

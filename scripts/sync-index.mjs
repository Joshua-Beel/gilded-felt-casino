// Copies the app from GildedFeltCasino.jsx into index.html's inline <script>, keeping the page's own
// header (React globals + glyph icons in place of lucide-react) and its render call.
//   node scripts/sync-index.mjs          rewrite index.html
//   node scripts/sync-index.mjs --check  exit 1 if index.html is out of date
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const jsx = readFileSync(root + "GildedFeltCasino.jsx", "utf8");
const html = readFileSync(root + "index.html", "utf8");

export function buildIndex(jsxSrc, htmlSrc) {
  const headEnd = htmlSrc.indexOf("\n", htmlSrc.indexOf('const Diamond = mkIcon('));
  const tailStart = htmlSrc.indexOf("\nReactDOM.createRoot(");
  if (headEnd < 0 || tailStart < 0) throw new Error("index.html markers not found");
  const marker = '} from "lucide-react";';
  const bodyStart = jsxSrc.indexOf(marker);
  if (bodyStart < 0) throw new Error("lucide-react import not found in GildedFeltCasino.jsx");
  let body = jsxSrc.slice(bodyStart + marker.length).replace("export default function GildedFeltCasino(", "function GildedFeltCasino(");
  if (!body.endsWith("\n")) body += "\n";
  return htmlSrc.slice(0, headEnd + 1) + body + htmlSrc.slice(tailStart);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const next = buildIndex(jsx, html);
  if (process.argv.includes("--check")) {
    if (next !== html) { console.error("index.html is out of sync with GildedFeltCasino.jsx. Run: node scripts/sync-index.mjs"); process.exit(1); }
    console.log("index.html is in sync.");
  } else {
    writeFileSync(root + "index.html", next);
    console.log("index.html updated.");
  }
}

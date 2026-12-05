// Loads the pure game logic out of GildedFeltCasino.jsx for Node tests (no browser, no build step).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const Babel = require("@babel/standalone");

const EXPORTS = [
  "handValue", "buildShoe", "rouletteWins", "roulettePayout", "evaluateSlots", "SYMBOLS", "PAYLINES", "randReel",
  "evaluateCritter", "smLineWins", "smCascade", "smHoldSpin", "MACHINE_MATH", "crapsRoll", "crapsTakeDown",
  "CRAPS_EMPTY", "bacTotal", "bankerDraws", "evalPoker", "VP_PAYTABLE", "cents",
];

export function loadApp() {
  const src = readFileSync(fileURLToPath(new URL("../GildedFeltCasino.jsx", import.meta.url)), "utf8");
  const code = Babel.transform(src + `\nexport { ${EXPORTS.join(", ")} };\n`, {
    presets: [["react", { runtime: "classic" }]],
    plugins: ["transform-modules-commonjs"],
  }).code;
  const stubIcon = new Proxy({}, { get: () => () => null });
  const fakeRequire = (name) => (name === "react" ? { default: {}, useState() {}, useEffect() {}, useRef() {}, useMemo() {}, useCallback() {} } : stubIcon);
  const module = { exports: {} };
  new Function("require", "module", "exports", "React", code)(fakeRequire, module, module.exports, {});
  return module.exports;
}

// Small seeded PRNG so simulations are repeatable
export function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

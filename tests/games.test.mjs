import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadApp, seeded } from "./load-app.mjs";

const app = loadApp();
const card = (r, s = "♠") => ({ r, s });
const bets = (over = {}) => ({ ...app.CRAPS_EMPTY, place: {}, comePoints: {}, ...over });

test("index.html carries the same app as GildedFeltCasino.jsx", async () => {
  const { buildIndex } = await import("../scripts/sync-index.mjs");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const jsx = readFileSync(new URL("../GildedFeltCasino.jsx", import.meta.url), "utf8");
  assert.equal(buildIndex(jsx, html), html);
});

test("blackjack hand values count aces soft and hard", () => {
  assert.deepEqual(app.handValue([card("A"), card("K")]), { total: 21, soft: true });
  assert.deepEqual(app.handValue([card("A"), card("9"), card("5")]), { total: 15, soft: false });
  assert.deepEqual(app.handValue([card("A"), card("A"), card("9")]), { total: 21, soft: true });
});

test("roulette pays stakes plus winnings and zero beats outside bets", () => {
  assert.equal(app.roulettePayout({ red: 25 }, 1), 50);
  assert.equal(app.roulettePayout({ "n:17": 10 }, 17), 360);
  assert.equal(app.roulettePayout({ red: 25, black: 25, d1: 10, "n:0": 5 }, 0), 180);
  assert.equal(app.roulettePayout({ c3: 10, even: 10 }, 36), 50);
});

test("craps: come points lose to a come-out 7 and win when their number rolls on the come-out", () => {
  const seven = app.crapsRoll(bets({ pass: 10, comePoints: { 6: 5, 9: 5 } }), null, 7);
  assert.deepEqual(seven.bets.comePoints, {});
  assert.equal(seven.wager, 20); // pass 10 won, two come points of 5 lost
  assert.equal(seven.payout, 20);

  const six = app.crapsRoll(bets({ comePoints: { 6: 5, 9: 5 } }), null, 6);
  assert.deepEqual(six.bets.comePoints, { 9: 5 });
  assert.equal(six.payout, 10);
  assert.equal(six.point, 6);
});

test("craps: place bets are off on the come-out and stay up after they win", () => {
  const off = app.crapsRoll(bets({ place: { 6: 12 } }), null, 7);
  assert.deepEqual(off.bets.place, { 6: 12 });
  assert.equal(off.wager + off.payout, 0);

  const hit = app.crapsRoll(bets({ pass: 10, place: { 6: 12 } }), 8, 6);
  assert.deepEqual(hit.bets.place, { 6: 12 });
  assert.equal(hit.payout, 14);
  assert.equal(hit.wager, 0);

  const odd = app.crapsRoll(bets({ place: { 6: 5 } }), 4, 6);
  assert.equal(odd.payout, 5.83);

  const out = app.crapsRoll(bets({ pass: 10, place: { 6: 12 }, comePoints: { 5: 5 } }), 8, 7);
  assert.deepEqual(out.bets.place, {});
  assert.deepEqual(out.bets.comePoints, {});
  assert.equal(out.wager, 27);
  assert.equal(out.payout, 0);
  assert.equal(out.point, null);
});

test("craps: a come bet moves to its number and the point is made", () => {
  const r = app.crapsRoll(bets({ pass: 10, come: 5 }), 8, 5);
  assert.deepEqual(r.bets.comePoints, { 5: 5 });
  const made = app.crapsRoll(r.bets, 8, 8);
  assert.equal(made.point, null);
  assert.equal(made.payout, 20);
  assert.deepEqual(made.bets.comePoints, { 5: 5 });
});

test("craps: take down leaves Pass and Come points once the point is on", () => {
  const b = bets({ pass: 10, dontPass: 0, come: 5, field: 5, place: { 6: 12 }, comePoints: { 9: 5 } });
  const on = app.crapsTakeDown(b, 6);
  assert.equal(on.refund, 22);
  assert.equal(on.keep.pass, 10);
  assert.deepEqual(on.keep.comePoints, { 9: 5 });
  const off = app.crapsTakeDown(bets({ pass: 10 }), null);
  assert.equal(off.refund, 10);
  assert.equal(off.keep.pass, 0);
});

test("baccarat totals and banker third-card tableau", () => {
  assert.equal(app.bacTotal([card("9"), card("8")]), 7);
  assert.equal(app.bacTotal([card("K"), card("A")]), 1);
  assert.equal(app.bankerDraws(5, null), true);
  assert.equal(app.bankerDraws(6, null), false);
  assert.equal(app.bankerDraws(3, card("8")), false);
  assert.equal(app.bankerDraws(4, card("A")), false);
  assert.equal(app.bankerDraws(6, card("7")), true);
});

test("video poker hand ranking", () => {
  const h = (s) => s.split(" ").map((x) => card(x.slice(0, -1), x.slice(-1)));
  assert.equal(app.evalPoker(h("10♥ J♥ Q♥ K♥ A♥")), "royal");
  assert.equal(app.evalPoker(h("A♣ 2♦ 3♥ 4♠ 5♣")), "straight");
  assert.equal(app.evalPoker(h("J♣ J♦ 3♥ 4♠ 9♣")), "jacks");
  assert.equal(app.evalPoker(h("10♣ 10♦ 3♥ 4♠ 9♣")), null);
  assert.equal(app.evalPoker(h("9♣ 9♦ 9♥ 4♠ 4♣")), "full");
});

test("Gilded Reels pays the better of the wild run and the symbol it completes", () => {
  const S = Object.fromEntries(app.SYMBOLS.map((s) => [s.id, s]));
  const grid = [S.W, S.W, S.W, S.K, S.K].map((s) => [S.A, s, S.Q]); // middle row is payline 0
  const { wins } = app.evaluateSlots(grid, 1);
  const mid = wins.find((w) => w.line === 0);
  assert.equal(mid.symbol.id, "W");
  assert.equal(mid.amount, 80);
});

test("Gilded Reels payback stays near the 95% target", () => {
  const rnd = Math.random;
  Math.random = seeded(42);
  try {
    let line = 0, trig = 0;
    const N = 300000;
    for (let i = 0; i < N; i++) {
      const r = app.evaluateSlots(Array.from({ length: 5 }, app.randReel), 1 / 9);
      line += r.wins.reduce((a, w) => a + w.amount, 0);
      if (r.scatters >= 3) trig++;
    }
    const rtp = line / N / (1 - (10 * trig) / N);
    assert.ok(rtp > 0.9 && rtp < 1.0, `RTP ${rtp}`);
  } finally {
    Math.random = rnd;
  }
});

test("cents rounding", () => {
  assert.equal(app.cents(0.1 + 0.2), 0.3);
  assert.equal(app.cents(1029.1666666), 1029.17);
});

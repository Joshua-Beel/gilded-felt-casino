import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Wallet, Spade, CircleDot, Cherry, Dices, Plus, History, TrendingUp, Trophy,
  Coins, RotateCcw, Play, Volume2, VolumeX, X, Sparkles, ChevronRight, Lock, Diamond, Crown,
} from "lucide-react";

/* ═══════════════════════════════════════════════════════════════
   AUDIO ENGINE — Web Audio API synthesis, no external assets
   ═══════════════════════════════════════════════════════════════ */
let audioCtx = null;
let audioEnabled = true;
const getCtx = () => {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
};
const tone = (freq, dur, type = "sine", gain = 0.15, when = 0, decay = true) => {
  if (!audioEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + when);
  g.gain.setValueAtTime(gain, ctx.currentTime + when);
  if (decay) g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + when);
  o.stop(ctx.currentTime + when + dur + 0.02);
};
const noise = (dur, gain = 0.08, when = 0, hp = 2000) => {
  if (!audioEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = hp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime + when);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(ctx.currentTime + when);
};
const SFX = {
  chip: () => { tone(2800 + Math.random() * 600, 0.06, "triangle", 0.12); tone(4200, 0.04, "sine", 0.05, 0.02); },
  flip: () => noise(0.09, 0.12, 0, 1200),
  tick: () => tone(1800, 0.025, "square", 0.04),
  reel: () => { noise(0.05, 0.05, 0, 3000); tone(600, 0.04, "square", 0.03); },
  dice: () => { for (let i = 0; i < 4; i++) noise(0.05, 0.1, i * 0.06, 800); },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, "triangle", 0.14, i * 0.09)); tone(1319, 0.6, "sine", 0.1, 0.4); },
  bigWin: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(f, 0.5, "triangle", 0.14, i * 0.1); tone(f / 2, 0.5, "sine", 0.07, i * 0.1); }); },
  lose: () => { tone(280, 0.35, "sawtooth", 0.06); tone(200, 0.45, "sawtooth", 0.06, 0.18); },
  push: () => tone(660, 0.15, "sine", 0.1),
  boing: (i = 0) => { const ctx = getCtx(); if (!ctx || !audioEnabled) return; const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime; o.type = "sine"; o.frequency.setValueAtTime(220 + i * 40, t); o.frequency.exponentialRampToValueAtTime(520 + i * 60, t + 0.12); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2); },
  pop: () => { noise(0.18, 0.25, 0, 400); tone(140, 0.25, "square", 0.08); },
};

/* ═══════════════════════════════════════════════════════════════
   SHARED CONSTANTS & HELPERS
   ═══════════════════════════════════════════════════════════════ */
const CHIPS = [1, 5, 25, 100, 500];
const CHIP_STYLE = {
  1: "from-slate-100 to-slate-300 text-slate-900 border-slate-400",
  5: "from-red-500 to-red-700 text-white border-red-300",
  25: "from-emerald-500 to-emerald-700 text-white border-emerald-300",
  100: "from-slate-800 to-black text-yellow-300 border-slate-500",
  500: "from-purple-600 to-purple-900 text-yellow-200 border-purple-300",
};
const cents = (x) => Math.round(x * 100) / 100;
const fmt = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function Chip({ value, size = "md", onClick, active, disabled }) {
  const sz = size === "sm" ? "w-9 h-9 text-[10px]" : "w-12 h-12 text-xs";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`${sz} rounded-full bg-gradient-to-br ${CHIP_STYLE[value]} border-4 border-dashed font-bold shadow-lg transition-transform
        ${active ? "ring-4 ring-yellow-400 scale-110" : "hover:scale-105"} ${disabled ? "opacity-40 cursor-not-allowed" : ""} focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow-300`}
      aria-label={`${value} chip`}
    >
      {value}
    </button>
  );
}

function Glass({ children, className = "" }) {
  return (
    <div className={`rounded-2xl border border-yellow-500/20 bg-slate-900/80 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.45)] ${className}`}>
      {children}
    </div>
  );
}

function GoldButton({ children, onClick, disabled, className = "", variant = "gold" }) {
  const styles = {
    gold: "bg-gradient-to-b from-yellow-300 via-yellow-500 to-amber-600 text-slate-950 hover:from-yellow-200",
    dark: "bg-slate-800/80 text-yellow-200 border border-yellow-500/30 hover:bg-slate-700",
    red: "bg-gradient-to-b from-red-500 to-red-800 text-white hover:from-red-400",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2 rounded-lg font-semibold tracking-wide text-sm shadow-md transition
        ${styles[variant]} ${disabled ? "opacity-40 cursor-not-allowed" : "active:scale-95"} focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 ${className}`}
    >
      {children}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BLACKJACK
   ═══════════════════════════════════════════════════════════════ */
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
function buildShoe(decks = 6) {
  const cards = [];
  for (let d = 0; d < decks; d++) for (const s of SUITS) for (const r of RANKS) cards.push({ r, s });
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
function handValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) {
    if (c.r === "A") { aces++; total += 11; }
    else if (["K", "Q", "J"].includes(c.r)) total += 10;
    else total += parseInt(c.r, 10);
  }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}

function PlayingCard({ card, hidden, delay = 0 }) {
  const red = card && (card.s === "♥" || card.s === "♦");
  return (
    <div
      className="w-14 h-20 sm:w-16 sm:h-24 rounded-lg shadow-xl relative flex-shrink-0 animate-[dealIn_.35s_ease-out_both]"
      style={{ animationDelay: `${delay}ms` }}
    >
      {hidden ? (
        <div className="w-full h-full rounded-lg bg-gradient-to-br from-slate-800 to-slate-950 border-2 border-yellow-500/60 flex items-center justify-center">
          <div className="w-8 h-12 rounded border border-yellow-500/40 bg-[repeating-linear-gradient(45deg,#eab30833_0_3px,transparent_3px_6px)]" />
        </div>
      ) : (
        <div className={`w-full h-full rounded-lg bg-gradient-to-br from-white to-slate-200 border border-slate-300 p-1 flex flex-col justify-between ${red ? "text-red-600" : "text-slate-900"}`}>
          <div className="text-sm font-bold leading-none">{card.r}<div className="text-xs">{card.s}</div></div>
          <div className="text-2xl text-center leading-none">{card.s}</div>
          <div className="text-sm font-bold leading-none rotate-180 self-end">{card.r}<div className="text-xs">{card.s}</div></div>
        </div>
      )}
    </div>
  );
}

function Blackjack({ wallet, chip, setBusy }) {
  const shoeRef = useRef(buildShoe());
  const [dealer, setDealer] = useState([]);
  const [hands, setHands] = useState([]); // [{cards, bet, done, doubled, result}]
  const [active, setActive] = useState(0);
  const [phase, setPhase] = useState("bet"); // bet | play | dealer | done
  const [bet, setBet] = useState(0);
  const [msg, setMsg] = useState("Place your wager to be dealt in.");

  const draw = () => {
    if (shoeRef.current.length < 60) shoeRef.current = buildShoe();
    return shoeRef.current.pop();
  };

  useEffect(() => { setBusy(phase === "play" || phase === "dealer"); }, [phase, setBusy]);

  const addBet = () => {
    if (wallet.balance < bet + chip) return;
    SFX.chip();
    setBet((b) => b + chip);
  };

  const deal = () => {
    if (bet <= 0 || wallet.balance < bet) return;
    wallet.stake(bet);
    const p = [draw(), draw()];
    const d = [draw(), draw()];
    SFX.flip(); setTimeout(SFX.flip, 120); setTimeout(SFX.flip, 240);
    setDealer(d);
    setHands([{ cards: p, bet, done: false, doubled: false, result: null }]);
    setActive(0);
    const pv = handValue(p).total, dv = handValue(d).total;
    if (pv === 21 || dv === 21) {
      const hs = [{ cards: p, bet, done: true, doubled: false, result: null }];
      setPhase("done");
      settle(hs, d);
      return;
    }
    setPhase("play");
    setMsg("Hit, stand, double, or split.");
  };

  const settle = (finalHands, dealerCards) => {
    const dv = handValue(dealerCards).total;
    const dNatural = dealerCards.length === 2 && dv === 21;
    let total = 0;
    let wager = 0;
    const settled = finalHands.map((h) => {
      const pv = handValue(h.cards).total;
      const natural = h.cards.length === 2 && pv === 21 && finalHands.length === 1;
      let payout = 0, result;
      wager += h.bet;
      if (pv > 21) { result = "Bust"; }
      else if (natural && !dNatural) { payout = h.bet * 2.5; result = "Blackjack 3:2"; }
      else if (dv > 21) { payout = h.bet * 2; result = "Dealer busts"; }
      else if (pv > dv) { payout = h.bet * 2; result = "Win"; }
      else if (pv === dv) { payout = h.bet; result = "Push"; }
      else result = "Lose";
      total += payout;
      return { ...h, result, done: true };
    });
    setHands(settled);
    wallet.resolve("Blackjack", wager, total);
    const net = total - wager;
    setMsg(net > 0 ? `You win ${fmt(net)} chips.` : net === 0 ? "Push — wager returned." : `House takes ${fmt(-net)} chips.`);
    if (net > 0) (net >= wager * 1.5 ? SFX.bigWin : SFX.win)(); else if (net === 0) SFX.push(); else SFX.lose();
    setPhase("done");
  };

  const advance = (hs, idx) => {
    let next = idx + 1;
    while (next < hs.length && hs[next].done) next++;
    if (next < hs.length) { setActive(next); setHands(hs); }
    else runDealer(hs);
  };

  const runDealer = (hs) => {
    setHands(hs);
    setPhase("dealer");
    setMsg("Dealer reveals.");
    const allBust = hs.every((h) => handValue(h.cards).total > 21);
    let d = [...dealer];
    let steps = 0;
    const step = () => {
      const v = handValue(d);
      if (!allBust && (v.total < 17 || (v.total === 17 && v.soft))) {
        d = [...d, draw()];
        SFX.flip();
        setDealer([...d]);
        steps++;
        setTimeout(step, 600);
      } else settle(hs, d);
    };
    setTimeout(step, 500);
  };

  const hit = () => {
    const hs = hands.map((h) => ({ ...h, cards: [...h.cards] }));
    hs[active].cards.push(draw());
    SFX.flip();
    const v = handValue(hs[active].cards).total;
    if (v >= 21) { hs[active].done = true; advance(hs, active); } else setHands(hs);
  };
  const stand = () => {
    const hs = hands.map((h) => ({ ...h }));
    hs[active].done = true;
    advance(hs, active);
  };
  const canDouble = phase === "play" && hands[active]?.cards.length === 2 && wallet.balance >= hands[active]?.bet;
  const doubleDown = () => {
    if (!canDouble) return;
    const hs = hands.map((h) => ({ ...h, cards: [...h.cards] }));
    wallet.stake(hs[active].bet);
    SFX.chip();
    hs[active].bet *= 2;
    hs[active].doubled = true;
    hs[active].cards.push(draw());
    SFX.flip();
    hs[active].done = true;
    advance(hs, active);
  };
  const canSplit = phase === "play" && hands[active]?.cards.length === 2 &&
    handValue([hands[active].cards[0]]).total === handValue([hands[active].cards[1]]).total &&
    hands.length < 4 && wallet.balance >= hands[active]?.bet;
  const split = () => {
    if (!canSplit) return;
    const hs = hands.map((h) => ({ ...h, cards: [...h.cards] }));
    const h = hs[active];
    wallet.stake(h.bet);
    SFX.chip();
    const second = { cards: [h.cards[1], draw()], bet: h.bet, done: false, doubled: false, result: null };
    h.cards = [h.cards[0], draw()];
    hs.splice(active + 1, 0, second);
    SFX.flip();
    setHands(hs);
  };
  const reset = () => { setHands([]); setDealer([]); setPhase("bet"); setMsg("Place your wager to be dealt in."); setBet(0); };

  const dv = handValue(dealer);
  return (
    <div className="space-y-4">
      <div className="rounded-3xl p-4 sm:p-6 min-h-[420px] bg-[radial-gradient(ellipse_at_top,#0b6b4f,#064e3b_55%,#03302a)] border-4 border-yellow-600/50 shadow-inner relative">
        <div className="absolute top-3 left-1/2 -translate-x-1/2 text-[10px] sm:text-xs tracking-[0.35em] uppercase text-amber-200">Blackjack pays 3 to 2 · Dealer hits soft 17</div>
        <div className="mt-6 text-center">
          <div className="text-amber-50 text-xs uppercase tracking-widest mb-2">
            Dealer {phase !== "bet" && (phase === "play" ? `· showing ${handValue([dealer[0]]).total}` : `· ${dv.total}`)}
          </div>
          <div className="flex justify-center gap-2 min-h-[6rem]">
            {dealer.map((c, i) => <PlayingCard key={i} card={c} hidden={phase === "play" && i === 1} delay={i * 120} />)}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          {hands.map((h, i) => {
            const v = handValue(h.cards);
            return (
              <div key={i} className={`p-2 rounded-xl transition ${i === active && phase === "play" ? "ring-2 ring-yellow-400 bg-yellow-400/10" : ""}`}>
                <div className="text-center text-amber-50 text-xs mb-1">
                  {v.total}{v.soft && v.total <= 21 ? " (soft)" : ""} · {h.bet}{h.doubled ? " ×2" : ""}
                  {h.result && <span className={`ml-2 font-bold ${/Win|Black|busts/.test(h.result) ? "text-yellow-300" : h.result === "Push" ? "text-slate-200" : "text-red-300"}`}>{h.result}</span>}
                </div>
                <div className="flex gap-2">{h.cards.map((c, j) => <PlayingCard key={j} card={c} delay={j * 120} />)}</div>
              </div>
            );
          })}
        </div>
        <div className="mt-6 text-center text-yellow-100 text-sm font-medium min-h-[1.5rem]">{msg}</div>
      </div>

      <Glass className="p-4 flex flex-wrap items-center justify-center gap-3">
        {phase === "bet" || phase === "done" ? (
          <>
            <div className="text-sm text-amber-50">Wager: <span className="font-mono font-bold text-yellow-300">{fmt(bet)}</span></div>
            <GoldButton variant="dark" onClick={addBet} disabled={wallet.balance < bet + chip}><Plus size={14} className="inline" /> {chip}</GoldButton>
            <GoldButton variant="dark" onClick={() => setBet(0)} disabled={bet === 0}>Clear</GoldButton>
            {phase === "done" && <GoldButton variant="dark" onClick={reset}><RotateCcw size={14} className="inline mr-1" />New hand</GoldButton>}
            <GoldButton onClick={() => { if (phase === "done") { setHands([]); setDealer([]); } deal(); }} disabled={bet <= 0 || wallet.balance < bet}>
              <Play size={14} className="inline mr-1" />Deal
            </GoldButton>
          </>
        ) : (
          <>
            <GoldButton onClick={hit} disabled={phase !== "play"}>Hit</GoldButton>
            <GoldButton variant="dark" onClick={stand} disabled={phase !== "play"}>Stand</GoldButton>
            <GoldButton variant="dark" onClick={doubleDown} disabled={!canDouble}>Double</GoldButton>
            <GoldButton variant="dark" onClick={split} disabled={!canSplit}>Split</GoldButton>
          </>
        )}
      </Glass>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EUROPEAN ROULETTE
   ═══════════════════════════════════════════════════════════════ */
const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const numColor = (n) => (n === 0 ? "green" : REDS.has(n) ? "red" : "black");
const easeOut = (t) => 1 - Math.pow(1 - t, 3.2);

function rouletteWins(betKey, n) {
  if (betKey.startsWith("n:")) return parseInt(betKey.slice(2), 10) === n ? 35 : -1;
  if (n === 0) return -1;
  switch (betKey) {
    case "red": return REDS.has(n) ? 1 : -1;
    case "black": return !REDS.has(n) ? 1 : -1;
    case "even": return n % 2 === 0 ? 1 : -1;
    case "odd": return n % 2 === 1 ? 1 : -1;
    case "low": return n <= 18 ? 1 : -1;
    case "high": return n >= 19 ? 1 : -1;
    case "d1": return n <= 12 ? 2 : -1;
    case "d2": return n > 12 && n <= 24 ? 2 : -1;
    case "d3": return n > 24 ? 2 : -1;
    case "c1": return n % 3 === 1 ? 2 : -1;
    case "c2": return n % 3 === 2 ? 2 : -1;
    case "c3": return n % 3 === 0 ? 2 : -1;
    default: return -1;
  }
}

function RouletteWheel({ spinning, winner, onDone }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({ wheel: 0, ball: 0, ballR: 1 });
  const rafRef = useRef(null);

  const drawWheel = useCallback((wheelAngle, ballAngle, ballRadiusFrac, highlight) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = W / 2 - 6;
    ctx.clearRect(0, 0, W, H);
    // outer rim
    const rim = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R);
    rim.addColorStop(0, "#7c5a12"); rim.addColorStop(0.5, "#eab308"); rim.addColorStop(1, "#5a3f0a");
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = rim; ctx.fill();
    // ball track
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, Math.PI * 2); ctx.fillStyle = "#1b1410"; ctx.fill();
    // pockets
    const seg = (Math.PI * 2) / WHEEL.length;
    const pr = R * 0.78;
    WHEEL.forEach((n, i) => {
      const a0 = wheelAngle + i * seg - Math.PI / 2 - seg / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, pr, a0, a0 + seg);
      ctx.closePath();
      const col = numColor(n);
      ctx.fillStyle = highlight === n ? "#fde047" : col === "red" ? "#b91c1c" : col === "black" ? "#111827" : "#047857";
      ctx.fill();
      ctx.strokeStyle = "#eab308"; ctx.lineWidth = 1; ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + seg / 2);
      ctx.fillStyle = highlight === n ? "#111" : "#fef3c7";
      ctx.font = `bold ${Math.round(R * 0.075)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.fillText(String(n), pr * 0.88, R * 0.028);
      ctx.restore();
    });
    // hub
    const hub = ctx.createRadialGradient(cx, cy, 0, cx, cy, pr * 0.55);
    hub.addColorStop(0, "#fde68a"); hub.addColorStop(0.6, "#a16207"); hub.addColorStop(1, "#3f2a05");
    ctx.beginPath(); ctx.arc(cx, cy, pr * 0.55, 0, Math.PI * 2); ctx.fillStyle = hub; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, pr * 0.5, 0, Math.PI * 2); ctx.fillStyle = "#064e3b"; ctx.fill();
    ctx.strokeStyle = "#eab308"; ctx.lineWidth = 2; ctx.stroke();
    // spokes
    for (let k = 0; k < 4; k++) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(wheelAngle + (k * Math.PI) / 2);
      ctx.fillStyle = "#eab308"; ctx.fillRect(-2, -pr * 0.5, 4, pr * 0.5); ctx.restore();
    }
    // ball
    const br = R * (0.86 - 0.08 * (1 - ballRadiusFrac));
    const bx = cx + Math.cos(ballAngle - Math.PI / 2) * br, by = cy + Math.sin(ballAngle - Math.PI / 2) * br;
    const bg = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, R * 0.03);
    bg.addColorStop(0, "#fff"); bg.addColorStop(1, "#9ca3af");
    ctx.beginPath(); ctx.arc(bx, by, R * 0.03, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();
    // pointer
    ctx.beginPath(); ctx.moveTo(cx - 8, 2); ctx.lineTo(cx + 8, 2); ctx.lineTo(cx, 18); ctx.closePath();
    ctx.fillStyle = "#fde047"; ctx.fill();
  }, []);

  useEffect(() => { drawWheel(stateRef.current.wheel, stateRef.current.ball, 1, spinning ? null : winner); }, [drawWheel, winner, spinning]);

  useEffect(() => {
    if (!spinning || winner == null) return;
    const seg = (Math.PI * 2) / WHEEL.length;
    const idx = WHEEL.indexOf(winner);
    const w0 = stateRef.current.wheel, b0 = stateRef.current.ball;
    const wheelDelta = Math.PI * 2 * (3 + Math.random() * 2);
    const wEnd = w0 + wheelDelta;
    // ball must end with (ball - wheel) ≡ idx*seg (pointer at top, pocket i centered at wheelAngle + i*seg)
    const targetRel = idx * seg;
    let bEnd = wEnd + targetRel;
    // ball travels backwards: pick bEnd = b0 - k*2π + offset
    while (bEnd > b0 - Math.PI * 2 * 7) bEnd -= Math.PI * 2;
    const dur = 6500;
    const start = performance.now();
    let lastTick = -1;
    const frame = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const e = easeOut(p);
      const wheel = w0 + (wEnd - w0) * e;
      const ball = b0 + (bEnd - b0) * easeOut(Math.min(1, p * 1.05));
      const drop = p > 0.7 ? (p - 0.7) / 0.3 : 0;
      stateRef.current = { wheel, ball, ballR: 1 - drop };
      const tickBucket = Math.floor(ball / seg);
      if (tickBucket !== lastTick && p < 0.98) { SFX.tick(); lastTick = tickBucket; }
      drawWheel(wheel, ball, 1 - drop, p >= 1 ? winner : null);
      if (p < 1) rafRef.current = requestAnimationFrame(frame);
      else onDone();
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [spinning, winner, drawWheel, onDone]);

  return <canvas ref={canvasRef} width={360} height={360} className="w-full max-w-[360px] mx-auto drop-shadow-2xl rounded-full" />;
}

// Total returned to the player (stakes included) for a set of bets on winning number n
function roulettePayout(bets, n) {
  let payout = 0;
  for (const [k, amt] of Object.entries(bets)) {
    const m = rouletteWins(k, n);
    if (m > 0) payout += amt * (m + 1);
  }
  return payout;
}

function Roulette({ wallet, chip, setBusy, save, setSave }) {
  // Chips on the layout and the recent numbers live in the app shell, so they survive leaving the table
  const { bets, last } = save;
  const setBets = (fn) => setSave((s) => ({ ...s, bets: typeof fn === "function" ? fn(s.bets) : fn }));
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);
  const [msg, setMsg] = useState("Tap the layout to place chips.");
  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);
  const spinRef = useRef(null); // { bets, total } locked in when the wheel starts

  useEffect(() => setBusy(spinning), [spinning, setBusy]);

  const place = (key) => {
    if (spinning || wallet.balance < chip) return;
    SFX.chip();
    wallet.stake(chip);
    setBets((b) => ({ ...b, [key]: (b[key] || 0) + chip }));
  };
  const clear = () => { if (spinning) return; wallet.refund(totalBet); setBets({}); };

  const spin = () => {
    if (spinning || totalBet === 0) return;
    const n = Math.floor(Math.random() * 37);
    spinRef.current = { bets, total: totalBet, n };
    setWinner(n);
    setSpinning(true);
    setMsg("No more bets.");
  };
  // Settles exactly once per spin: side effects run here, never inside a state updater
  const onDone = useCallback(() => {
    const round = spinRef.current;
    spinRef.current = null;
    setSpinning(false);
    if (!round) return;
    const { bets: placed, total, n } = round;
    const payout = roulettePayout(placed, n);
    wallet.resolve("Roulette", total, payout);
    const net = payout - total;
    setMsg(`${n} ${numColor(n)} · ${net > 0 ? `You win ${fmt(net)}` : net === 0 ? "Break even" : `Lost ${fmt(-net)}`}`);
    if (net > 0) (net >= total * 5 ? SFX.bigWin : SFX.win)(); else SFX.lose();
    setSave((s) => ({ ...s, bets: {}, last: [n, ...(s.last || [])].slice(0, 12) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const Cell = ({ k, label, cls = "", span = "" }) => (
    <button
      type="button"
      onClick={() => place(k)}
      className={`relative flex items-center justify-center font-bold border border-yellow-500/50 transition hover:brightness-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 ${cls} ${span}`}
      style={{ minHeight: 34 }}
    >
      {label}
      {bets[k] && (
        <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-gradient-to-br from-yellow-200 to-amber-500 text-slate-900 text-[10px] font-black flex items-center justify-center border border-dashed border-amber-800 shadow">
          {bets[k]}
        </span>
      )}
    </button>
  );

  const numCls = (n) => (numColor(n) === "red" ? "bg-red-700 text-white" : numColor(n) === "black" ? "bg-slate-900 text-white" : "bg-emerald-700 text-white");

  return (
    <div className="grid lg:grid-cols-[360px_1fr] gap-4 items-start">
      <div className="space-y-3">
        <RouletteWheel spinning={spinning} winner={winner} onDone={onDone} />
        <div className="flex justify-center gap-1 flex-wrap">
          {(last || []).map((n, i) => (
            <span key={i} className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ${numCls(n)} ${i === 0 ? "ring-2 ring-yellow-300" : "opacity-70"}`}>{n}</span>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <div className="rounded-2xl p-3 bg-[#064e3b] border-4 border-yellow-600/50 overflow-x-auto">
          <div className="min-w-[520px] text-xs sm:text-sm text-white">
            <div className="grid" style={{ gridTemplateColumns: "44px repeat(12, 1fr) 44px" }}>
              <Cell k="n:0" label="0" cls="bg-emerald-700 row-span-3" span="row-span-3" />
              {[3, 2, 1].map((row) => (
                <React.Fragment key={row}>
                  {Array.from({ length: 12 }, (_, i) => i * 3 + row).map((n) => (
                    <Cell key={n} k={`n:${n}`} label={n} cls={`${numCls(n)} ${!spinning && winner === n ? "ring-4 ring-inset ring-yellow-300 animate-pulse" : ""}`} />
                  ))}
                  <Cell k={`c${row}`} label="2:1" cls="bg-emerald-900 text-white" />
                </React.Fragment>
              ))}
            </div>
            <div className="grid mt-1" style={{ gridTemplateColumns: "44px repeat(3, 1fr) 44px" }}>
              <div />
              <Cell k="d1" label="1st 12" cls="bg-emerald-900 text-white" />
              <Cell k="d2" label="2nd 12" cls="bg-emerald-900 text-white" />
              <Cell k="d3" label="3rd 12" cls="bg-emerald-900 text-white" />
              <div />
            </div>
            <div className="grid mt-1" style={{ gridTemplateColumns: "44px repeat(6, 1fr) 44px" }}>
              <div />
              <Cell k="low" label="1–18" cls="bg-emerald-900 text-white" />
              <Cell k="even" label="Even" cls="bg-emerald-900 text-white" />
              <Cell k="red" label="Red" cls="bg-red-700" />
              <Cell k="black" label="Black" cls="bg-slate-900" />
              <Cell k="odd" label="Odd" cls="bg-emerald-900 text-white" />
              <Cell k="high" label="19–36" cls="bg-emerald-900 text-white" />
              <div />
            </div>
          </div>
        </div>
        <Glass className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-white">{msg}</div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-amber-50">On table: <b className="font-mono text-yellow-300">{fmt(totalBet)}</b></span>
            <GoldButton variant="dark" onClick={clear} disabled={spinning || totalBet === 0}>Clear</GoldButton>
            <GoldButton onClick={spin} disabled={spinning || totalBet === 0}><Play size={14} className="inline mr-1" />Spin</GoldButton>
          </div>
        </Glass>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   5-REEL SLOTS
   ═══════════════════════════════════════════════════════════════ */
// Pays tuned by simulation to ~95.5% payback (was ~56%).
const SYMBOLS = [
  { id: "W", glyph: "💎", name: "Wild", weight: 2, pay: [0, 0, 80, 350, 1500], wild: true },
  { id: "S", glyph: "⭐", name: "Scatter", weight: 3, pay: [0, 0, 0, 0, 0], scatter: true },
  { id: "7", glyph: "7️⃣", name: "Lucky 7", weight: 4, pay: [0, 0, 50, 200, 800] },
  { id: "B", glyph: "🎰", name: "Bar", weight: 6, pay: [0, 0, 35, 140, 500] },
  { id: "L", glyph: "🔔", name: "Bell", weight: 8, pay: [0, 0, 25, 85, 350] },
  { id: "C", glyph: "🍒", name: "Cherry", weight: 10, pay: [0, 8, 16, 50, 160] },
  { id: "A", glyph: "A", name: "Ace", weight: 14, pay: [0, 0, 8, 35, 100] },
  { id: "K", glyph: "K", name: "King", weight: 16, pay: [0, 0, 8, 25, 70] },
  { id: "Q", glyph: "Q", name: "Queen", weight: 18, pay: [0, 0, 6, 17, 50] },
];
const PAYLINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1], [1, 2, 2, 2, 1],
];
const WILD_SYM = SYMBOLS[0];
const totalWeight = SYMBOLS.reduce((a, s) => a + s.weight, 0);
const randSym = () => {
  let r = Math.random() * totalWeight;
  for (const s of SYMBOLS) { r -= s.weight; if (r <= 0) return s; }
  return SYMBOLS[SYMBOLS.length - 1];
};
const randReel = () => [randSym(), randSym(), randSym()];

function evaluateSlots(grid, lineBet) {
  // grid[col][row]
  const wins = [];
  PAYLINES.forEach((line, li) => {
    const syms = line.map((row, col) => grid[col][row]);
    let base = null;
    for (const s of syms) { if (!s.wild && !s.scatter) { base = s; break; } }
    if (!base) base = syms[0].wild ? syms[0] : null;
    if (!base || base.scatter) return;
    let count = 0;
    for (const s of syms) { if (s.id === base.id || s.wild) count++; else break; }
    let mult = base.pay[count - 1] || 0, sym = base, n = count;
    // A run of wilds at the start pays as wilds when that beats the symbol they substitute for
    let wildRun = 0;
    while (wildRun < syms.length && syms[wildRun].wild) wildRun++;
    const wildMult = wildRun ? WILD_SYM.pay[wildRun - 1] || 0 : 0;
    if (wildMult > mult) { mult = wildMult; sym = WILD_SYM; n = wildRun; }
    if (mult > 0) wins.push({ line: li, count: n, amount: mult * lineBet, symbol: sym });
  });
  const scatters = grid.flat().filter((s) => s.scatter).length;
  return { wins, scatters };
}

function Slots({ wallet, chip, setBusy, save, setSave }) {
  const [grid, setGrid] = useState(() => Array.from({ length: 5 }, randReel));
  const [spinning, setSpinning] = useState(false);
  const [stopped, setStopped] = useState([true, true, true, true, true]);
  const [winLines, setWinLines] = useState([]);
  // Free spins live in the app shell so they survive switching tables.
  const freeSpins = save.freeSpins;
  const setFreeSpins = (fn) => setSave((s) => ({ ...s, freeSpins: typeof fn === "function" ? fn(s.freeSpins) : fn }));
  const [msg, setMsg] = useState("Nine paylines. Three ⭐ scatters award 10 free spins.");
  const [lastWin, setLastWin] = useState(0);
  const [showPay, setShowPay] = useState(false);
  const intervals = useRef([]);

  useEffect(() => setBusy(spinning), [spinning, setBusy]);
  useEffect(() => () => intervals.current.forEach(clearInterval), []);

  const spin = () => {
    if (spinning) return;
    const isFree = freeSpins > 0;
    const bet = isFree ? save.bet : chip;
    if (!isFree) {
      if (wallet.balance < bet) return;
      wallet.stake(bet);
      setSave((s) => ({ ...s, bet }));
    } else setFreeSpins((f) => f - 1);
    setSpinning(true);
    setWinLines([]);
    setLastWin(0);
    setMsg(isFree ? `Free spin · ${freeSpins - 1} remaining` : "Spinning…");
    const final = Array.from({ length: 5 }, randReel);
    setStopped([false, false, false, false, false]);
    intervals.current = Array.from({ length: 5 }, (_, col) =>
      setInterval(() => {
        setGrid((g) => { const n = g.map((r) => [...r]); n[col] = randReel(); return n; });
        if (col === 0) SFX.reel();
      }, 70)
    );
    final.forEach((reel, col) => {
      setTimeout(() => {
        clearInterval(intervals.current[col]);
        SFX.tick();
        setGrid((g) => { const n = g.map((r) => [...r]); n[col] = reel; return n; });
        setStopped((s) => { const n = [...s]; n[col] = true; return n; });
        if (col === 4) finish(final, bet, isFree);
      }, 900 + col * 350);
    });
  };

  const finish = (final, bet, isFree) => {
    const lineBet = bet / PAYLINES.length;
    const { wins, scatters } = evaluateSlots(final, lineBet);
    const payout = wins.reduce((a, w) => a + w.amount, 0);
    wallet.resolve("Slots", isFree ? 0 : bet, payout);
    setWinLines(wins.map((w) => w.line));
    setLastWin(payout);
    let m = payout > 0 ? `Win ${fmt(payout)} on ${wins.length} line${wins.length > 1 ? "s" : ""}` : "No line hit";
    if (scatters >= 3) { setFreeSpins((f) => f + 10); m += " · 10 free spins awarded!"; SFX.bigWin(); }
    else if (payout >= bet * 5) SFX.bigWin(); else if (payout > 0) SFX.win(); else SFX.lose();
    setMsg(m);
    setSpinning(false);
  };

  const rowInWin = (col, row) => winLines.some((li) => PAYLINES[li][col] === row);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl p-4 sm:p-6 bg-gradient-to-b from-slate-900 via-[#0b1f1a] to-slate-950 border-4 border-yellow-600/60 shadow-[0_0_60px_rgba(234,179,8,0.15)]">
        <div className="flex items-center justify-between mb-3">
          <div className="font-serif text-xl sm:text-2xl text-yellow-300 tracking-widest">GILDED REELS</div>
          <div className="flex items-center gap-3 text-xs">
            {freeSpins > 0 && <span className="px-2 py-1 rounded bg-yellow-400 text-slate-900 font-bold animate-pulse">FREE SPINS {freeSpins}</span>}
            <button type="button" onClick={() => setShowPay((s) => !s)} className="text-amber-100 underline underline-offset-2">Paytable</button>
          </div>
        </div>
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {grid.map((reel, col) => (
            <div key={col} className={`rounded-xl bg-gradient-to-b from-slate-100 via-white to-slate-200 p-1 flex flex-col gap-1 ${!stopped[col] ? "blur-[1px]" : ""}`}>
              {reel.map((s, row) => (
                <div
                  key={row}
                  className={`aspect-square rounded-lg flex items-center justify-center text-2xl sm:text-4xl font-black font-serif border transition
                    ${rowInWin(col, row) ? "bg-yellow-300 border-amber-600 scale-105 shadow-[0_0_20px_#fde047]" : "bg-white border-slate-300"}
                    ${s.wild ? "text-cyan-600" : s.scatter ? "text-amber-500" : /[AKQ]/.test(s.id) ? "text-slate-700" : ""}`}
                >
                  {s.glyph}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-white">{msg}</div>
          <div className="flex items-center gap-3">
            <div className="text-xs text-amber-50">Last win <b className="font-mono text-yellow-300 text-base">{fmt(lastWin)}</b></div>
            <GoldButton onClick={spin} disabled={spinning || (freeSpins === 0 && wallet.balance < chip)} className="px-6 py-3 text-base">
              {freeSpins > 0 ? "Free spin" : `Spin · ${chip}`}
            </GoldButton>
          </div>
        </div>
      </div>
      {showPay && (
        <Glass className="p-4">
          <div className="text-xs uppercase tracking-widest text-amber-200 mb-2">Paytable · multiplier × line bet (bet ÷ 9)</div>
          <div className="grid sm:grid-cols-3 gap-2 text-sm">
            {SYMBOLS.map((s) => (
              <div key={s.id} className="flex items-center gap-2 text-white">
                <span className="text-xl w-8 text-center">{s.glyph}</span>
                <span className="w-16 text-amber-100">{s.name}</span>
                <span className="font-mono text-xs">{s.scatter ? "3+ anywhere → free spins" : s.pay.map((p, i) => (p ? `${i + 1}×${p}` : null)).filter(Boolean).join("  ")}</span>
              </div>
            ))}
          </div>
        </Glass>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CRITTER CARNIVAL — cartoon 5-reel slot with pick bonus
   ═══════════════════════════════════════════════════════════════ */
// Critter Carnival math (sim-tuned to ~95.5% payback; re-run a sim after changing weights or pays). Weights are per reel (index = reel 0..4).
const CC_SYMBOLS = [
  { id: "W", glyph: "🌈", name: "Rainbow Wild", wild: true, weights: [0, 3, 3, 3, 0], pay: [0, 0, 0, 0, 0] },
  { id: "S", glyph: "🎪", name: "Big Top", scatter: true, weights: [2, 2, 2, 2, 2], pay: [0, 0, 2, 10, 50] },
  { id: "G", glyph: "🎁", name: "Prize Box", bonus: true, weights: [4, 0, 4, 0, 4], pay: [0, 0, 0, 0, 0] },
  { id: "F", glyph: "🦊", name: "Fox", weights: [3, 3, 3, 3, 3], pay: [0, 0, 30, 120, 500] },
  { id: "P", glyph: "🐼", name: "Panda", weights: [4, 4, 4, 4, 4], pay: [0, 0, 20, 75, 250] },
  { id: "R", glyph: "🐸", name: "Frog", weights: [5, 5, 5, 5, 5], pay: [0, 0, 14, 50, 150] },
  { id: "H", glyph: "🐷", name: "Piggy", weights: [6, 6, 6, 6, 6], pay: [0, 0, 10, 30, 100] },
  { id: "M", glyph: "🍉", name: "Melon", weights: [9, 9, 9, 9, 9], pay: [0, 0, 8, 20, 60] },
  { id: "N", glyph: "🍋", name: "Lemon", weights: [10, 10, 10, 10, 10], pay: [0, 0, 6, 15, 50] },
  { id: "C", glyph: "🍒", name: "Cherry", weights: [11, 11, 11, 11, 11], pay: [0, 2, 4, 12, 40] },
];
const CC_FS_AWARD = { 3: 8, 4: 12, 5: 20 };
const CC_MULT_CAP = 5;
// Prize Box pick bonus: prizes are × total bet; 💥 ends the round. The first pick always wins.
const CC_PICK_TILES = [1, 1, 2, 2, 3, 3, 5, 8, 12, "POP", "POP", "POP"];
const ccReelTotals = [0, 1, 2, 3, 4].map((c) => CC_SYMBOLS.reduce((a, s) => a + s.weights[c], 0));
const ccSym = (col) => {
  let r = Math.random() * ccReelTotals[col];
  for (const s of CC_SYMBOLS) { r -= s.weights[col]; if (r < 0) return s; }
  return CC_SYMBOLS[CC_SYMBOLS.length - 1];
};
const ccReel = (col) => [ccSym(col), ccSym(col), ccSym(col)];
const ccGrid = () => [0, 1, 2, 3, 4].map(ccReel);
const ccShuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// grid[col][row]; returns line wins (in units of bet), scatter info and bonus trigger
function evaluateCritter(grid, bet) {
  const lineBet = bet / PAYLINES.length;
  const wins = [];
  PAYLINES.forEach((line, li) => {
    const syms = line.map((row, col) => grid[col][row]);
    if (syms[0].scatter || syms[0].bonus || syms[0].wild) return; // wilds never land on reel 1
    const base = syms[0];
    let count = 0;
    for (const s of syms) { if (s.id === base.id || s.wild) count++; else break; }
    const mult = base.pay[count - 1] || 0;
    if (mult > 0) wins.push({ line: li, count, amount: mult * lineBet, symbol: base });
  });
  const flat = grid.flat();
  const scatters = flat.filter((s) => s.scatter).length;
  const scatterPay = (CC_SYMBOLS[1].pay[Math.min(scatters, 5) - 1] || 0) * bet;
  const bonus = [0, 2, 4].every((c) => grid[c].some((s) => s.bonus));
  return { wins, scatters, scatterPay, freeSpins: CC_FS_AWARD[Math.min(scatters, 5)] || 0, bonus };
}

const CC_CELL_TINT = { W: "from-fuchsia-200 to-sky-200", S: "from-red-200 to-amber-200", G: "from-lime-200 to-emerald-200" };

function CritterCarnival({ wallet, chip, setBusy, save, setSave }) {
  const [grid, setGrid] = useState(ccGrid);
  const [spinning, setSpinning] = useState(false);
  const [stopped, setStopped] = useState([true, true, true, true, true]);
  const [winLines, setWinLines] = useState([]);
  const [msg, setMsg] = useState("Match critters left to right on 9 lines. 🎁 on reels 1, 3 and 5 opens the Prize Box bonus!");
  const [lastWin, setLastWin] = useState(0);
  const [showPay, setShowPay] = useState(false);
  const [bonus, setBonus] = useState(null); // { tiles, opened, total, done, bet }
  const [celebrate, setCelebrate] = useState(null);
  const timers = useRef([]);
  const { freeSpins, bet: freeBet, mult } = save;

  useEffect(() => setBusy(spinning || !!bonus), [spinning, bonus, setBusy]);
  useEffect(() => () => timers.current.forEach((t) => { clearInterval(t); clearTimeout(t); }), []);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const cheer = (text) => { setCelebrate(text); later(() => setCelebrate(null), 2200); };

  const spin = () => {
    if (spinning || bonus) return;
    const isFree = freeSpins > 0;
    const bet = isFree ? freeBet : chip;
    if (!isFree) {
      if (wallet.balance < bet) return;
      wallet.stake(bet);
      setSave({ freeSpins: 0, bet, mult: 1 });
    } else setSave((s) => ({ ...s, freeSpins: s.freeSpins - 1 }));
    getCtx();
    setSpinning(true);
    setWinLines([]);
    setLastWin(0);
    setMsg(isFree ? `Free spin at ×${mult} · ${freeSpins - 1} left` : "Round and round they go…");
    const final = ccGrid();
    setStopped([false, false, false, false, false]);
    const spinners = [0, 1, 2, 3, 4].map((col) =>
      setInterval(() => {
        setGrid((g) => { const n = g.map((r) => [...r]); n[col] = ccReel(col); return n; });
        if (col === 0) SFX.reel();
      }, 80)
    );
    timers.current.push(...spinners);
    final.forEach((reel, col) => {
      later(() => {
        clearInterval(spinners[col]);
        SFX.boing(col);
        setGrid((g) => { const n = g.map((r) => [...r]); n[col] = reel; return n; });
        setStopped((s) => { const n = [...s]; n[col] = true; return n; });
        if (col === 4) finish(final, bet, isFree, isFree ? mult : 1);
      }, 800 + col * 300);
    });
  };

  const finish = (final, bet, isFree, m) => {
    const r = evaluateCritter(final, bet);
    const linePay = r.wins.reduce((a, w) => a + w.amount, 0);
    const payout = (linePay + r.scatterPay) * m;
    wallet.resolve(isFree ? "Critter Carnival (free)" : "Critter Carnival", isFree ? 0 : bet, payout);
    setWinLines(r.wins.map((w) => w.line));
    setLastWin(payout);
    const parts = [];
    if (payout > 0) parts.push(`Win ${fmt(payout)}${m > 1 ? ` (×${m})` : ""}`);
    if (isFree && payout > 0 && m < CC_MULT_CAP) parts.push(`multiplier up to ×${m + 1}`);
    if (r.freeSpins) parts.push(`🎪 ${r.freeSpins} free spins!`);
    if (r.bonus) parts.push("🎁 Prize Box bonus!");
    setMsg(parts.length ? parts.join(" · ") : isFree ? "No win this time. Keep spinning!" : "So close! Spin again.");
    setSave((s) => ({
      ...s,
      freeSpins: s.freeSpins + r.freeSpins,
      mult: isFree && payout > 0 ? Math.min(s.mult + 1, CC_MULT_CAP) : s.mult,
    }));
    if (payout >= bet * 20) { SFX.bigWin(); cheer("MEGA WIN!"); }
    else if (r.freeSpins) { SFX.bigWin(); cheer("FREE SPINS!"); }
    else if (payout > 0) SFX.win();
    // Keep the machine locked (spinning) until the bonus is on screen, so it can't be skipped or overwritten
    if (r.bonus) later(() => { SFX.bigWin(); setBonus({ tiles: ccShuffle(CC_PICK_TILES), opened: [], total: 0, done: false, bet }); setSpinning(false); }, 700);
    else setSpinning(false);
  };

  const pick = (i) => {
    if (!bonus || bonus.done || bonus.opened.includes(i)) return;
    let tiles = bonus.tiles;
    if (tiles[i] === "POP" && bonus.opened.length === 0) {
      // First pick is always a prize: quietly swap the balloon with an unopened prize
      const j = tiles.findIndex((x) => x !== "POP");
      tiles = [...tiles]; [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
    const t = tiles[i];
    if (t === "POP") {
      SFX.pop();
      setBonus({ ...bonus, tiles, done: true, popped: i });
    } else {
      SFX.win();
      setBonus({ ...bonus, tiles, opened: [...bonus.opened, i], total: bonus.total + t });
    }
  };

  const collect = () => {
    const won = bonus.total * bonus.bet;
    wallet.resolve("Critter Carnival (bonus)", 0, won);
    setLastWin(won);
    setMsg(`Prize Box paid ${fmt(won)}!`);
    if (won >= bonus.bet * 10) cheer("BONUS BONANZA!");
    setBonus(null);
  };

  const rowInWin = (col, row) => winLines.some((li) => PAYLINES[li][col] === row);
  const isFree = freeSpins > 0;

  return (
    <div className="space-y-4 relative" style={{ fontFamily: "'Fredoka', ui-rounded, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@500;700&display=swap');
        @keyframes ccDrop { 0%{transform:translateY(-30%) scaleY(1.15)} 55%{transform:translateY(6%) scaleY(.88) scaleX(1.08)} 80%{transform:translateY(-3%)} 100%{transform:none} }
        @keyframes ccShake { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes ccWiggle { 0%,100%{transform:rotate(0) scale(1.08)} 25%{transform:rotate(-8deg) scale(1.15)} 75%{transform:rotate(8deg) scale(1.15)} }
        @keyframes ccPop { 0%{transform:scale(.2);opacity:0} 60%{transform:scale(1.25);opacity:1} 100%{transform:scale(1)} }
        @keyframes ccConfetti { 0%{transform:translateY(-10vh) rotate(0);opacity:1} 100%{transform:translateY(70vh) rotate(540deg);opacity:0} }
        @keyframes ccFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)} }
        .cc-outline { -webkit-text-stroke: 2px #4c1d95; paint-order: stroke fill; }
      `}</style>

      <div className="rounded-[2rem] p-4 sm:p-6 bg-gradient-to-b from-sky-400 via-fuchsia-400 to-amber-300 border-[6px] border-white shadow-[0_10px_0_#7c3aed,0_0_50px_rgba(217,70,239,0.35)] relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-6 flex">
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} className={`flex-1 rounded-b-full ${i % 2 ? "bg-red-500" : "bg-white"}`} />
          ))}
        </div>
        <div className="flex items-center justify-between mt-5 mb-3 gap-2">
          <div className="cc-outline text-2xl sm:text-4xl font-bold text-yellow-300 tracking-wide" style={{ animation: "ccFloat 2.4s ease-in-out infinite" }}>
            Critter Carnival
          </div>
          <div className="flex items-center gap-2 text-xs">
            {isFree && (
              <span className="px-3 py-1 rounded-full bg-yellow-300 text-violet-900 font-bold border-2 border-white shadow animate-pulse">
                🎪 {freeSpins} FREE · ×{mult}
              </span>
            )}
            <button type="button" onClick={() => setShowPay((s) => !s)} className="px-3 py-1 rounded-full bg-white/80 text-violet-900 font-bold border-2 border-violet-700 hover:bg-white">
              Paytable
            </button>
          </div>
        </div>

        <div className="rounded-3xl bg-violet-900/80 p-2 sm:p-3 border-4 border-yellow-300">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {grid.map((reel, col) => (
              <div key={col} className="rounded-2xl bg-white/90 p-1 flex flex-col gap-1 overflow-hidden">
                {reel.map((s, row) => {
                  const hit = rowInWin(col, row);
                  return (
                    <div
                      key={`${row}-${stopped[col] ? "s" : "m"}`}
                      className={`aspect-square rounded-xl flex items-center justify-center text-3xl sm:text-5xl border-[3px] bg-gradient-to-br
                        ${hit ? "from-yellow-200 to-orange-300 border-orange-500 shadow-[0_0_18px_#fb923c] z-10" : `${CC_CELL_TINT[s.id] || "from-white to-sky-50"} border-violet-200`}
                        ${!stopped[col] ? "blur-[1.5px]" : ""}`}
                      style={{ animation: !stopped[col] ? "ccShake .16s linear infinite" : hit ? "ccWiggle .6s ease-in-out infinite" : "ccDrop .35s ease-out" }}
                    >
                      <span className="drop-shadow-[0_3px_0_rgba(76,29,149,0.25)]">{s.glyph}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm sm:text-base font-bold text-violet-950 bg-white/70 rounded-full px-4 py-2 border-2 border-white">{msg}</div>
          <div className="flex items-center gap-3">
            <div className="text-xs text-violet-950 font-bold bg-white/70 rounded-full px-3 py-2">
              Win <span className="font-mono text-base text-fuchsia-700">{fmt(lastWin)}</span>
            </div>
            <button
              type="button"
              onClick={spin}
              disabled={spinning || !!bonus || (!isFree && wallet.balance < chip)}
              className={`px-7 py-3 rounded-full text-lg font-bold text-white border-4 border-white bg-gradient-to-b from-lime-400 to-emerald-600 shadow-[0_6px_0_#065f46] transition
                ${spinning || bonus || (!isFree && wallet.balance < chip) ? "opacity-50 cursor-not-allowed" : "hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#065f46]"}
                focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow-300`}
            >
              {isFree ? "Free spin!" : `Spin · ${chip}`}
            </button>
          </div>
        </div>
      </div>

      {showPay && (
        <div className="rounded-3xl p-4 bg-white text-violet-950 border-4 border-violet-600 shadow-[0_6px_0_#7c3aed]">
          <div className="text-xs uppercase tracking-widest font-bold text-fuchsia-600 mb-2">Paytable · line pays × line bet (bet ÷ 9), left to right</div>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            {CC_SYMBOLS.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <span className="text-2xl w-9 text-center">{s.glyph}</span>
                <span className="w-28 font-bold">{s.name}</span>
                <span className="font-mono text-xs">
                  {s.wild ? "Reels 2–4, stands in for critters & fruit"
                    : s.scatter ? "3/4/5 anywhere: 2×/10×/50× bet + 8/12/20 free spins"
                    : s.bonus ? "Reels 1, 3 & 5: Prize Box pick bonus"
                    : s.pay.map((p, i) => (p ? `${i + 1}×${p}` : null)).filter(Boolean).join("  ")}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 text-xs text-violet-800">
            Free spins: the multiplier climbs ×1 → ×{CC_MULT_CAP} with every winning free spin. Prize Box: pick gifts worth 1× to 12× your bet each until a balloon pops 💥. Your first pick always wins.
            Payback is about 95% over the long run. Unused free spins wait for you if you visit another table.
          </div>
        </div>
      )}

      {bonus && (
        <div className="fixed inset-0 z-50 bg-violet-950/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[2rem] bg-gradient-to-b from-amber-200 to-pink-300 border-[6px] border-white p-5 shadow-[0_10px_0_#7c3aed]" style={{ animation: "ccPop .4s ease-out" }}>
            <div className="cc-outline text-3xl font-bold text-yellow-300 text-center">Prize Box Bonus!</div>
            <div className="text-center text-violet-950 font-bold mt-1 text-sm">
              {bonus.done ? (bonus.popped !== undefined ? "💥 Pop! The bonus is over." : "") : "Pick gifts to win! Your first pick is always a prize. Find a balloon and it pops!"}
            </div>
            <div className="grid grid-cols-4 gap-2 sm:gap-3 my-4">
              {bonus.tiles.map((t, i) => {
                const picked = bonus.opened.includes(i) || i === bonus.popped;
                const open = picked || bonus.done;
                const isPop = t === "POP";
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pick(i)}
                    disabled={open || bonus.done}
                    aria-label={open ? (isPop ? "Balloon popped" : `${t} times bet`) : "Unopened gift"}
                    className={`aspect-square rounded-2xl border-4 flex flex-col items-center justify-center font-bold transition
                      ${open ? (isPop ? "bg-red-400 border-red-600 text-white" : "bg-yellow-200 border-orange-400 text-violet-900") : "bg-gradient-to-b from-lime-300 to-emerald-500 border-white hover:-translate-y-1 shadow-[0_4px_0_#065f46]"}
                      ${bonus.done && !picked ? "opacity-40 scale-90" : ""}`}
                    style={open ? { animation: "ccPop .3s ease-out" } : undefined}
                  >
                    {open ? (isPop ? <span className="text-3xl">{i === bonus.popped ? "💥" : "🎈"}</span> : <><span className="text-lg sm:text-2xl">{t}×</span><span className="text-[10px]">bet</span></>) : <span className="text-3xl sm:text-4xl">🎁</span>}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between">
              <div className="text-violet-950 font-bold">Total: <span className="font-mono text-xl text-fuchsia-700">{fmt(bonus.total * bonus.bet)}</span></div>
              <button type="button" onClick={collect} disabled={!bonus.done}
                className={`px-6 py-2 rounded-full font-bold text-white border-4 border-white bg-gradient-to-b from-fuchsia-500 to-violet-700 shadow-[0_5px_0_#4c1d95] ${!bonus.done ? "opacity-40 cursor-not-allowed" : "active:translate-y-1"}`}>
                Collect
              </button>
            </div>
          </div>
        </div>
      )}

      {celebrate && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden">
          {Array.from({ length: 28 }, (_, i) => (
            <span key={i} className="absolute top-0 text-2xl" style={{ left: `${(i * 37) % 100}%`, animation: `ccConfetti ${1.4 + (i % 5) * 0.2}s ease-in ${(i % 7) * 0.08}s forwards` }}>
              {["🎉", "⭐", "🎈", "🍬", "✨"][i % 5]}
            </span>
          ))}
          <div className="cc-outline text-5xl sm:text-7xl font-bold text-yellow-300" style={{ animation: "ccPop .5s ease-out", fontFamily: "'Fredoka', ui-rounded, sans-serif" }}>{celebrate}</div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   THEMED MACHINES & SLOT HALL — Sunken Treasure, Cosmic Coins, Candy Cascade
   ═══════════════════════════════════════════════════════════════ */
// Shared engine for the themed machines (Sunken Treasure, Cosmic Coins, Candy Cascade).
// Grids are grid[col][row], 5 reels × 3 rows, read on the 9 Gilded Reels PAYLINES. Each machine's
// pays and weights were tuned by Monte Carlo simulation to roughly 95% payback; re-run a sim if you change them.
const sym = (id, glyph, name, weights, pay, extra = {}) => ({ id, glyph, name, weights, pay, ...extra });
const MACHINE_MATH = {
  sunken: {
    symbols: [
      sym("W", "🔱", "Trident Wild", [0, 3, 3, 3, 0], [0, 0, 0, 0, 0], { wild: true }),
      sym("B", "🧭", "Compass", [5, 0, 5, 0, 5], [0, 0, 0, 0, 0], { bonus: true }),
      sym("O", "🐙", "Octopus", [3, 3, 3, 3, 3], [0, 0, 50, 200, 750]),
      sym("K", "🦈", "Shark", [4, 4, 4, 4, 4], [0, 0, 30, 120, 400]),
      sym("T", "🐢", "Turtle", [5, 5, 5, 5, 5], [0, 0, 20, 75, 250]),
      sym("F", "🐠", "Fish", [7, 7, 7, 7, 7], [0, 0, 12, 45, 150]),
      sym("S", "🐚", "Shell", [9, 9, 9, 9, 9], [0, 0, 10, 30, 90]),
      sym("A", "⚓", "Anchor", [10, 10, 10, 10, 10], [0, 0, 8, 20, 60]),
      sym("C", "🦀", "Crab", [11, 11, 11, 11, 11], [0, 2, 6, 18, 50]),
    ],
    // Treasure Wheel wedges, × total bet, all equally likely
    wheel: [2, 25, 4, 8, 3, 15, 5, 50, 6, 10, 4, 20],
  },
  cosmic: {
    symbols: [
      sym("W", "🌀", "Nebula Wild", [0, 3, 3, 3, 0], [0, 0, 0, 0, 0], { wild: true }),
      sym("$", "🪙", "Star Coin", [7, 7, 7, 7, 7], [0, 0, 0, 0, 0], { coin: true }),
      sym("A", "👽", "Alien", [3, 3, 3, 3, 3], [0, 0, 50, 200, 750]),
      sym("R", "🚀", "Rocket", [4, 4, 4, 4, 4], [0, 0, 30, 120, 400]),
      sym("U", "🛸", "UFO", [5, 5, 5, 5, 5], [0, 0, 20, 75, 250]),
      sym("P", "🪐", "Planet", [7, 7, 7, 7, 7], [0, 0, 12, 45, 150]),
      sym("C", "☄️", "Comet", [9, 9, 9, 9, 9], [0, 0, 10, 30, 90]),
      sym("M", "🌙", "Moon", [10, 10, 10, 10, 10], [0, 0, 8, 20, 60]),
      sym("S", "🌟", "Star", [11, 11, 11, 11, 11], [0, 2, 7, 18, 50]),
    ],
    coinValues: [[1, 40], [2, 25], [3, 15], [5, 10], [10, 6], [25, 3], [50, 1]], // [× bet, weight]
    holdTrigger: 6, // coins needed to start Hold & Spin
    holdHit: 0.13, // chance an empty cell lands a coin on each respin
    grand: 100, // × bet for filling all 15 cells
  },
  candy: {
    symbols: [
      sym("W", "🎂", "Cake Wild", [0, 3, 3, 3, 0], [0, 0, 0, 0, 0], { wild: true }),
      sym("L", "🍭", "Lollipop", [1.6, 1.6, 1.6, 1.6, 1.6], [0, 0, 0, 0, 0], { scatter: true }),
      sym("D", "🍩", "Donut", [3, 3, 3, 3, 3], [0, 0, 30, 120, 500]),
      sym("H", "🍫", "Chocolate", [4, 4, 4, 4, 4], [0, 0, 20, 70, 250]),
      sym("K", "🍪", "Cookie", [5, 5, 5, 5, 5], [0, 0, 12, 45, 150]),
      sym("I", "🍦", "Ice Cream", [7, 7, 7, 7, 7], [0, 0, 8, 25, 90]),
      sym("S", "🍓", "Strawberry", [9, 9, 9, 9, 9], [0, 0, 5, 15, 50]),
      sym("G", "🍇", "Grapes", [10, 10, 10, 10, 10], [0, 0, 4, 12, 40]),
      sym("C", "🍬", "Candy", [11, 11, 11, 11, 11], [0, 0, 4, 10, 30]),
    ],
    ladder: [1, 2, 3, 5, 8, 10], // cascade multipliers
    freeSpins: { 3: 10, 4: 15, 5: 20 },
  },
};
const smPickWeighted = (pairs) => {
  let r = Math.random() * pairs.reduce((a, p) => a + p[1], 0);
  for (const [v, w] of pairs) { r -= w; if (r < 0) return v; }
  return pairs[pairs.length - 1][0];
};
function smDraw(m, col) {
  const s = smPickWeighted(m.symbols.map((x) => [x, x.weights[col]]));
  return s.coin ? { ...s, value: smPickWeighted(m.coinValues) } : s;
}
const smGrid = (m) => [0, 1, 2, 3, 4].map((c) => [smDraw(m, c), smDraw(m, c), smDraw(m, c)]);

// Left-to-right line wins; wilds substitute but never start a line (no wilds on reel 1)
function smLineWins(grid, bet) {
  const lineBet = bet / PAYLINES.length;
  const wins = [];
  PAYLINES.forEach((line, li) => {
    const syms = line.map((row, col) => grid[col][row]);
    const base = syms[0];
    if (base.wild || base.scatter || base.bonus || base.coin) return;
    let count = 0;
    for (const s of syms) { if (s.id === base.id || s.wild) count++; else break; }
    const mult = base.pay[count - 1] || 0;
    if (mult > 0) wins.push({ line: li, count, amount: mult * lineBet, cells: line.slice(0, count).map((row, col) => [col, row]) });
  });
  return wins;
}
const smCount = (grid, flag) => grid.flat().filter((s) => s[flag]).length;

// Candy Cascade: winning symbols pop, the rest fall, new ones drop in, multiplier climbs each cascade
function smCascade(m, grid, bet, startLevel = 0) {
  const steps = [];
  let level = startLevel, cur = grid, total = 0;
  for (;;) {
    const wins = smLineWins(cur, bet);
    if (!wins.length) break;
    const mult = m.ladder[Math.min(level, m.ladder.length - 1)];
    const amount = wins.reduce((a, w) => a + w.amount, 0) * mult;
    total += amount;
    const gone = new Set(wins.flatMap((w) => w.cells.map(([c, r]) => `${c},${r}`)));
    const next = cur.map((reel, c) => {
      const keep = reel.filter((_, r) => !gone.has(`${c},${r}`));
      const fresh = Array.from({ length: 3 - keep.length }, () => smDraw(m, c));
      return [...fresh, ...keep];
    });
    steps.push({ grid: cur, wins, mult, amount, next });
    cur = next;
    level++;
  }
  return { steps, total, finalGrid: cur, level };
}

// Cosmic Coins Hold & Spin: coins stick, each new coin resets respins to 3
function smHoldSpin(m, grid) {
  let cells = grid.map((reel) => reel.map((s) => (s.coin ? s.value : 0)));
  const frames = [{ cells, respins: 3 }];
  let respins = 3;
  while (respins > 0 && cells.flat().some((v) => !v)) {
    let landed = false;
    cells = cells.map((reel) => reel.map((v) => {
      if (v) return v;
      if (Math.random() < m.holdHit) { landed = true; return smPickWeighted(m.coinValues); }
      return 0;
    }));
    respins = landed ? 3 : respins - 1;
    frames.push({ cells, respins });
  }
  const full = cells.flat().every((v) => v);
  const total = cells.flat().reduce((a, v) => a + v, 0) + (full ? m.grand : 0);
  return { frames, total, full };
}

const MACHINE_THEMES = {
  sunken: {
    name: "Sunken Treasure", font: "'Pirata One', Georgia, serif", fontUrl: "Pirata+One",
    frame: "bg-gradient-to-b from-cyan-400 via-sky-700 to-blue-950 border-[6px] border-teal-200 shadow-[0_10px_0_#134e4a,0_0_50px_rgba(34,211,238,0.3)]",
    title: "text-amber-300 drop-shadow-[0_3px_0_#0c4a6e]", well: "bg-blue-950/70 border-4 border-amber-400/80",
    cell: "from-cyan-50 to-sky-200 border-sky-300", hit: "from-amber-200 to-yellow-400 border-amber-500 shadow-[0_0_18px_#fbbf24]",
    button: "from-amber-300 to-orange-600 shadow-[0_6px_0_#7c2d12]", chipBg: "bg-sky-950/70 text-cyan-50 border-cyan-300/50",
    intro: "Match sea creatures left to right on 9 lines. 🧭 on reels 1, 3 and 5 spins the Treasure Wheel!",
    deco: "🫧",
  },
  cosmic: {
    name: "Cosmic Coins", font: "'Orbitron', 'Segoe UI', sans-serif", fontUrl: "Orbitron:wght@600;800",
    frame: "bg-gradient-to-b from-indigo-950 via-violet-950 to-black border-[6px] border-fuchsia-400 shadow-[0_10px_0_#581c87,0_0_60px_rgba(192,38,211,0.35)]",
    title: "text-cyan-300 drop-shadow-[0_0_12px_#22d3ee]", well: "bg-black/60 border-4 border-cyan-400/70",
    cell: "from-slate-900 to-indigo-900 border-indigo-500/60", hit: "from-cyan-300 to-fuchsia-400 border-white shadow-[0_0_20px_#22d3ee]",
    button: "from-fuchsia-500 to-indigo-700 shadow-[0_6px_0_#312e81]", chipBg: "bg-indigo-950/80 text-cyan-100 border-cyan-400/40",
    intro: "Land 6 or more 🪙 Star Coins anywhere to start Hold & Spin. Fill all 15 spots for the 100× Grand!",
    deco: "✦",
  },
  candy: {
    name: "Candy Cascade", font: "'Fredoka', ui-rounded, 'Arial Rounded MT Bold', sans-serif", fontUrl: "Fredoka:wght@500;700",
    frame: "bg-gradient-to-b from-pink-300 via-rose-300 to-fuchsia-400 border-[6px] border-white shadow-[0_10px_0_#be185d,0_0_50px_rgba(244,114,182,0.4)]",
    title: "text-white drop-shadow-[0_3px_0_#be185d]", well: "bg-white/40 border-4 border-pink-500",
    cell: "from-white to-pink-100 border-pink-200", hit: "from-yellow-200 to-pink-300 border-fuchsia-500 shadow-[0_0_18px_#f472b6]",
    button: "from-pink-500 to-fuchsia-600 shadow-[0_6px_0_#86198f]", chipBg: "bg-white/70 text-fuchsia-900 border-white",
    intro: "Wins pop and new sweets tumble in. Every cascade raises the multiplier! 3+ 🍭 start free spins where it never resets.",
    deco: "🍬",
  },
};

function TreasureWheel({ bonus, onDone }) {
  const wedges = MACHINE_MATH.sunken.wheel;
  const [rot, setRot] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => { SFX.reel(); setRot(360 * 6 - bonus.index * 30); }, 300);
    const b = setTimeout(() => { setDone(true); SFX.bigWin(); }, 4700);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [bonus.index]);
  const pt = (deg, r) => [100 + r * Math.sin((deg * Math.PI) / 180), 100 - r * Math.cos((deg * Math.PI) / 180)];
  const prize = wedges[bonus.index];
  return (
    <div className="text-center">
      <div className="text-3xl text-amber-300 drop-shadow-[0_3px_0_#0c4a6e]">Treasure Wheel!</div>
      <div className="relative mx-auto my-4 w-64 h-64 sm:w-72 sm:h-72">
        <div className="absolute left-1/2 -top-2 -translate-x-1/2 z-10 text-3xl drop-shadow">🔻</div>
        <svg viewBox="0 0 200 200" className="w-full h-full" style={{ transform: `rotate(${rot}deg)`, transition: "transform 4.2s cubic-bezier(.17,.67,.2,1)" }}>
          {wedges.map((v, i) => {
            const [x1, y1] = pt(i * 30 - 15, 96), [x2, y2] = pt(i * 30 + 15, 96), [tx, ty] = pt(i * 30, 70);
            return (
              <g key={i}>
                <path d={`M100,100 L${x1},${y1} A96,96 0 0,1 ${x2},${y2} Z`} fill={v >= 20 ? "#f59e0b" : i % 2 ? "#0e7490" : "#155e75"} stroke="#fde68a" strokeWidth="1.5" />
                <text x={tx} y={ty} fill="#fff" fontSize="15" fontWeight="bold" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${i * 30} ${tx} ${ty})`}>{v}×</text>
              </g>
            );
          })}
          <circle cx="100" cy="100" r="16" fill="#fbbf24" stroke="#78350f" strokeWidth="3" />
          <text x="100" y="101" fontSize="16" textAnchor="middle" dominantBaseline="middle">🧭</text>
        </svg>
      </div>
      <div className="h-8 text-xl text-amber-200">{done ? `${prize}× bet · ${fmt(prize * bonus.bet)}!` : "Spinning…"}</div>
      <button type="button" disabled={!done} onClick={() => onDone(prize * bonus.bet)}
        className={`mt-2 px-8 py-2 rounded-full text-white text-lg border-4 border-white bg-gradient-to-b from-amber-300 to-orange-600 ${done ? "" : "opacity-40 cursor-not-allowed"}`}>Collect</button>
    </div>
  );
}

function HoldAndSpin({ bonus, onDone }) {
  const { frames, total, full } = bonus.result;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (i >= frames.length - 1) { SFX.bigWin(); return; }
    const t = setTimeout(() => {
      const landed = frames[i + 1].cells.flat().filter(Boolean).length > frames[i].cells.flat().filter(Boolean).length;
      landed ? SFX.win() : SFX.tick();
      setI(i + 1);
    }, 900);
    return () => clearTimeout(t);
  }, [i, frames]);
  const f = frames[i];
  const done = i >= frames.length - 1;
  const sum = f.cells.flat().reduce((a, v) => a + v, 0);
  return (
    <div className="text-center">
      <div className="text-2xl sm:text-3xl text-cyan-300 drop-shadow-[0_0_12px_#22d3ee]">HOLD &amp; SPIN</div>
      <div className="text-fuchsia-200 text-sm mt-1">{done ? (full ? "ALL 15 FILLED · GRAND 100×!" : "Respins finished") : `Respins left: ${f.respins}`}</div>
      <div className="grid grid-cols-5 gap-1.5 my-4">
        {[0, 1, 2].flatMap((row) => [0, 1, 2, 3, 4].map((col) => {
          const v = f.cells[col][row];
          return (
            <div key={`${col}-${row}`} className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center ${v ? "bg-gradient-to-br from-amber-300 to-yellow-600 border-yellow-100 shadow-[0_0_14px_#facc15]" : "bg-indigo-950 border-indigo-700"}`}
              style={v ? { animation: "ccPop .35s ease-out" } : undefined}>
              {v ? <><span className="text-xl sm:text-2xl">🪙</span><span className="text-[10px] sm:text-xs font-bold text-indigo-950">{v}×</span></> : <span className="text-indigo-700">✦</span>}
            </div>
          );
        }))}
      </div>
      <div className="text-cyan-100">Total <span className="font-mono text-xl text-yellow-300">{fmt((done ? total : sum) * bonus.bet)}</span></div>
      <button type="button" disabled={!done} onClick={() => onDone(total * bonus.bet)}
        className={`mt-3 px-8 py-2 rounded-full text-white text-lg border-4 border-white bg-gradient-to-b from-fuchsia-500 to-indigo-700 ${done ? "" : "opacity-40 cursor-not-allowed"}`}>Collect</button>
    </div>
  );
}

function ThemedSlot({ id, wallet, chip, setBusy, save, setSave }) {
  const m = MACHINE_MATH[id];
  const T = MACHINE_THEMES[id];
  const [grid, setGrid] = useState(() => smGrid(m));
  const [gen, setGen] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [stopped, setStopped] = useState([true, true, true, true, true]);
  const [hits, setHits] = useState([]);
  const [msg, setMsg] = useState(T.intro);
  const [lastWin, setLastWin] = useState(0);
  const [showPay, setShowPay] = useState(false);
  const [bonus, setBonus] = useState(null);
  const [mult, setMult] = useState(null);
  const [celebrate, setCelebrate] = useState(null);
  const timers = useRef([]);
  const freeSpins = save ? save.freeSpins : 0;
  const isFree = freeSpins > 0;

  useEffect(() => setBusy(spinning || !!bonus), [spinning, bonus, setBusy]);
  useEffect(() => () => timers.current.forEach((t) => { clearInterval(t); clearTimeout(t); }), []);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const cheer = (text) => { setCelebrate(text); later(() => setCelebrate(null), 2200); };

  const spin = () => {
    if (spinning || bonus) return;
    const free = isFree;
    const bet = free ? save.bet : chip;
    if (!free) {
      if (wallet.balance < bet) return;
      wallet.stake(bet);
      if (setSave) setSave({ freeSpins: 0, bet, level: 0 });
    } else setSave((s) => ({ ...s, freeSpins: s.freeSpins - 1 }));
    getCtx();
    setSpinning(true); setHits([]); setLastWin(0); setMult(null);
    setMsg(free ? `Free spin · ${freeSpins - 1} left · multiplier ×${m.ladder[Math.min(save.level, m.ladder.length - 1)]}` : "Good luck!");
    const final = smGrid(m);
    setStopped([false, false, false, false, false]);
    const spinners = [0, 1, 2, 3, 4].map((col) => setInterval(() => {
      setGrid((g) => { const n = g.map((r) => [...r]); n[col] = [smDraw(m, col), smDraw(m, col), smDraw(m, col)]; return n; });
      if (col === 0) SFX.reel();
    }, 80));
    timers.current.push(...spinners);
    final.forEach((reel, col) => later(() => {
      clearInterval(spinners[col]);
      SFX.tick();
      setGrid((g) => { const n = g.map((r) => [...r]); n[col] = reel; return n; });
      setStopped((s) => { const n = [...s]; n[col] = true; return n; });
      if (col === 4) (id === "candy" ? finishCascade : finishLines)(final, bet, free);
    }, 800 + col * 300));
  };

  const settle = (bet, payout, free, extra) => {
    wallet.resolve(`${T.name}${free ? " (free)" : ""}`, free ? 0 : bet, payout);
    setLastWin(payout);
    if (payout >= bet * 20) { SFX.bigWin(); cheer("BIG WIN!"); } else if (payout > 0) SFX.win(); else if (!extra) SFX.lose();
  };

  const finishLines = (final, bet) => {
    const wins = smLineWins(final, bet);
    const payout = wins.reduce((a, w) => a + w.amount, 0);
    setHits(wins.flatMap((w) => w.cells.map(([c, r]) => `${c},${r}`)));
    let trigger = null;
    if (id === "sunken" && [0, 2, 4].every((c) => final[c].some((s) => s.bonus))) trigger = { type: "wheel", index: Math.floor(Math.random() * m.wheel.length), bet };
    if (id === "cosmic" && smCount(final, "coin") >= m.holdTrigger) trigger = { type: "hold", result: smHoldSpin(m, final), bet };
    settle(bet, payout, false, trigger);
    const parts = [];
    if (payout > 0) parts.push(`Win ${fmt(payout)} on ${wins.length} line${wins.length > 1 ? "s" : ""}`);
    if (trigger) parts.push(trigger.type === "wheel" ? "🧭 Treasure Wheel!" : "🪙 Hold & Spin!");
    setMsg(parts.length ? parts.join(" · ") : id === "cosmic" && smCount(final, "coin") >= 4 ? `${smCount(final, "coin")} coins… so close to Hold & Spin!` : "No win. Spin again!");
    // Keep the machine locked (spinning) until the bonus is on screen, so it can't be skipped or overwritten
    if (trigger) later(() => { SFX.bigWin(); setBonus(trigger); setSpinning(false); }, 700);
    else setSpinning(false);
  };

  const finishCascade = (final, bet, free) => {
    const res = smCascade(m, final, bet, free ? save.level : 0);
    res.steps.forEach((st, i) => {
      later(() => {
        setHits(st.wins.flatMap((w) => w.cells.map(([c, r]) => `${c},${r}`)));
        setMult(st.mult);
        setMsg(`${i ? "Cascade! " : ""}×${st.mult} · +${fmt(st.amount)}`);
        SFX.win();
      }, i * 1200);
      later(() => { SFX.pop(); setHits([]); setGrid(st.next); setGen((g) => g + 1); }, i * 1200 + 750);
    });
    later(() => {
      const scat = smCount(res.finalGrid, "scatter");
      const award = free ? (scat >= 3 ? 5 : 0) : m.freeSpins[Math.min(scat, 5)] || 0;
      settle(bet, res.total, free, award);
      setSave((s) => ({ ...s, freeSpins: s.freeSpins + award, level: free ? res.level : 0 }));
      const parts = [];
      if (res.total > 0) parts.push(`Win ${fmt(res.total)}${res.steps.length > 1 ? ` from ${res.steps.length} drops` : ""}`);
      if (award) { parts.push(`🍭 ${award} free spins!`); cheer("FREE SPINS!"); SFX.bigWin(); }
      if (!parts.length) parts.push("No win");
      if (free && res.level > 0) parts.push(`multiplier stays at ×${m.ladder[Math.min(res.level, m.ladder.length - 1)]}`);
      setMsg(parts.length === 1 && parts[0] === "No win" ? "No win. Spin again!" : parts.join(" · "));
      setSpinning(false);
    }, res.steps.length * 1200 + 100);
  };

  const collect = (won) => {
    wallet.resolve(`${T.name} (bonus)`, 0, won);
    setLastWin(won);
    setMsg(`Bonus paid ${fmt(won)}!`);
    if (won >= bonus.bet * 20) cheer("BONUS BONANZA!");
    setBonus(null);
  };

  const curLevel = id === "candy" && save ? m.ladder[Math.min(save.level, m.ladder.length - 1)] : 1;
  const disabled = spinning || !!bonus || (!isFree && wallet.balance < chip);

  return (
    <div className="space-y-4 relative" style={{ fontFamily: T.font }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=${T.fontUrl}&display=swap');
        @keyframes tsDrop { 0%{transform:translateY(-60%);opacity:.2} 70%{transform:translateY(6%)} 100%{transform:none;opacity:1} }
        @keyframes tsShake { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes tsPulse { 0%,100%{transform:scale(1.06)} 50%{transform:scale(1.16)} }
        @keyframes ccPop { 0%{transform:scale(.2);opacity:0} 60%{transform:scale(1.25);opacity:1} 100%{transform:scale(1)} }
        @keyframes ccConfetti { 0%{transform:translateY(-10vh) rotate(0);opacity:1} 100%{transform:translateY(70vh) rotate(540deg);opacity:0} }`}</style>
      <div className={`rounded-[2rem] p-4 sm:p-6 relative overflow-hidden ${T.frame}`}>
        <div className="flex items-center justify-between mb-3 gap-2">
          <div className={`text-2xl sm:text-4xl tracking-wide ${T.title}`}>{T.deco} {T.name}</div>
          <div className="flex items-center gap-2 text-xs">
            {id === "candy" && (isFree || mult) && (
              <span className="px-3 py-1 rounded-full bg-yellow-300 text-fuchsia-900 font-bold border-2 border-white animate-pulse">
                {isFree ? `🍭 ${freeSpins} FREE · ` : ""}×{isFree && !spinning ? curLevel : mult || curLevel}
              </span>
            )}
            <button type="button" onClick={() => setShowPay((s) => !s)} className={`px-3 py-1 rounded-full border-2 ${T.chipBg}`}>Paytable</button>
          </div>
        </div>
        <div className={`rounded-3xl p-2 sm:p-3 ${T.well}`}>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {grid.map((reel, col) => (
              <div key={col} className="flex flex-col gap-1.5 overflow-hidden rounded-2xl">
                {reel.map((s, row) => {
                  const hit = hits.includes(`${col},${row}`);
                  return (
                    <div key={`${row}-${stopped[col] ? "s" : "m"}-${gen}`}
                      className={`relative aspect-square rounded-xl flex items-center justify-center text-3xl sm:text-5xl border-[3px] bg-gradient-to-br ${hit ? T.hit : T.cell} ${!stopped[col] ? "blur-[1.5px]" : ""}`}
                      style={{ animation: !stopped[col] ? "tsShake .16s linear infinite" : hit ? "tsPulse .6s ease-in-out infinite" : "tsDrop .35s ease-out" }}>
                      <span>{s.glyph}</span>
                      {s.coin && <span className="absolute bottom-0.5 right-1 text-[10px] sm:text-xs font-bold text-yellow-300 drop-shadow">{s.value}×</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className={`text-sm sm:text-base rounded-full px-4 py-2 border-2 ${T.chipBg}`}>{msg}</div>
          <div className="flex items-center gap-3">
            <div className={`text-xs rounded-full px-3 py-2 border-2 ${T.chipBg}`}>Win <span className="font-mono text-base">{fmt(lastWin)}</span></div>
            <button type="button" onClick={spin} disabled={disabled}
              className={`px-7 py-3 rounded-full text-lg text-white border-4 border-white bg-gradient-to-b transition ${T.button} ${disabled ? "opacity-50 cursor-not-allowed" : "hover:-translate-y-0.5 active:translate-y-1"} focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow-300`}>
              {isFree ? "Free spin!" : `Spin · ${chip}`}
            </button>
          </div>
        </div>
      </div>

      {showPay && (
        <div className="rounded-3xl p-4 bg-white text-slate-900 border-4 border-slate-300">
          <div className="text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">Paytable · line pays × line bet (bet ÷ 9), left to right</div>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            {m.symbols.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <span className="text-2xl w-9 text-center">{s.glyph}</span>
                <span className="w-32 font-bold">{s.name}</span>
                <span className="font-mono text-xs">
                  {s.wild ? "Reels 2–4, substitutes for paying symbols"
                    : s.bonus ? "Reels 1, 3 & 5: Treasure Wheel (2× to 50× bet)"
                    : s.coin ? `${m.holdTrigger}+ anywhere: Hold & Spin. Coins are worth 1× to 50× bet`
                    : s.scatter ? "3/4/5 anywhere after the drops: 10/15/20 free spins"
                    : s.pay.map((p, i) => (p ? `${i + 1}×${p}` : null)).filter(Boolean).join("  ")}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 text-xs text-slate-600">
            {id === "sunken" && "Treasure Wheel: twelve equal wedges worth 2× to 50× your bet."}
            {id === "cosmic" && "Hold & Spin: coins lock in place and you get 3 respins. Every new coin resets the respins to 3. Fill all 15 spots to add the 100× Grand."}
            {id === "candy" && `Cascades: winning symbols pop and new ones fall in. Each drop raises the multiplier ${m.ladder.map((x) => "×" + x).join(" → ")}. During free spins the multiplier never resets, and 3+ 🍭 add 5 more spins.`}
            {" "}Payback is about 95% over the long run.
          </div>
        </div>
      )}

      {bonus && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-[2rem] p-5 ${T.frame}`} style={{ animation: "ccPop .4s ease-out", fontFamily: T.font }}>
            {bonus.type === "wheel" ? <TreasureWheel bonus={bonus} onDone={collect} /> : <HoldAndSpin bonus={bonus} onDone={collect} />}
          </div>
        </div>
      )}

      {celebrate && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden">
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} className="absolute top-0 text-2xl" style={{ left: `${(i * 37) % 100}%`, animation: `ccConfetti ${1.4 + (i % 5) * 0.2}s ease-in ${(i % 7) * 0.08}s forwards` }}>
              {m.symbols[2 + (i % 5)].glyph}
            </span>
          ))}
          <div className={`text-5xl sm:text-7xl ${T.title}`} style={{ animation: "ccPop .5s ease-out" }}>{celebrate}</div>
        </div>
      )}
    </div>
  );
}

const SLOT_MACHINES = [
  { id: "gilded", name: "Gilded Reels", glyph: "💎", feature: "Scatter free spins", blurb: "The classic: jewels, lucky 7s and diamond wilds.", card: "from-yellow-400 to-amber-700" },
  { id: "critters", name: "Critter Carnival", glyph: "🦊", feature: "Prize Box pick bonus", blurb: "Cartoon critters and free spins with a climbing multiplier.", card: "from-sky-400 to-fuchsia-500" },
  { id: "sunken", name: "Sunken Treasure", glyph: "🐙", feature: "Treasure Wheel", blurb: "Dive for sea creatures and spin the wheel for up to 50×.", card: "from-cyan-400 to-blue-800" },
  { id: "cosmic", name: "Cosmic Coins", glyph: "🚀", feature: "Hold & Spin", blurb: "Collect sticky Star Coins and chase the 100× Grand.", card: "from-fuchsia-600 to-indigo-950" },
  { id: "candy", name: "Candy Cascade", glyph: "🍭", feature: "Cascades + sticky multiplier", blurb: "Wins pop, sweets tumble, and the multiplier climbs.", card: "from-pink-300 to-rose-500" },
];

function SlotsHall({ wallet, chip, busy, setBusy, machine, setMachine, saves, saveFor }) {
  const pending = (id) => (saves[id] ? saves[id].freeSpins : 0);
  if (!machine) {
    return (
      <div className="space-y-4">
        <div>
          <div className="text-[10px] tracking-[0.4em] uppercase text-yellow-300">Slot hall</div>
          <h2 className="font-serif text-2xl sm:text-3xl text-yellow-100">Pick a machine</h2>
          <p className="text-sm text-amber-50">Five themed machines, each with its own bonus round. All pay back about 95% over the long run.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SLOT_MACHINES.map((g) => (
            <button key={g.id} type="button" onClick={() => { SFX.chip(); setMachine(g.id); }}
              className={`group text-left rounded-3xl p-5 bg-gradient-to-br ${g.card} border-4 border-white/70 shadow-xl hover:-translate-y-1 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow-300`}>
              <div className="flex items-center justify-between">
                <span className="text-5xl drop-shadow-lg group-hover:scale-110 transition">{g.glyph}</span>
                {pending(g.id) > 0 && <span className="px-2 py-1 rounded-full bg-yellow-300 text-slate-900 text-xs font-bold animate-pulse">{pending(g.id)} free spins waiting</span>}
              </div>
              <div className="mt-3 text-xl font-bold text-white drop-shadow">{g.name}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-white/90">Bonus: {g.feature}</div>
              <p className="mt-2 text-sm text-white/95">{g.blurb}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }
  const props = { wallet, chip, setBusy, save: saves[machine], setSave: saveFor(machine) };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => setMachine(null)}
          className={`px-3 py-1.5 rounded-full text-xs sm:text-sm border border-yellow-500/40 text-yellow-200 bg-white/5 hover:bg-white/10 ${busy ? "opacity-40 cursor-not-allowed" : ""}`}>‹ All machines</button>
        {SLOT_MACHINES.map((g) => (
          <button key={g.id} type="button" disabled={busy && g.id !== machine} onClick={() => setMachine(g.id)} title={g.name} aria-label={g.name}
            className={`w-9 h-9 rounded-full text-lg flex items-center justify-center bg-gradient-to-br ${g.card} border-2 ${g.id === machine ? "border-yellow-300 scale-110" : "border-transparent opacity-70 hover:opacity-100"} ${busy && g.id !== machine ? "cursor-not-allowed" : ""}`}>{g.glyph}</button>
        ))}
      </div>
      {machine === "gilded" && <Slots {...props} />}
      {machine === "critters" && <CritterCarnival {...props} />}
      {["sunken", "cosmic", "candy"].includes(machine) && <ThemedSlot key={machine} id={machine} {...props} />}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CRAPS
   ═══════════════════════════════════════════════════════════════ */
const PLACE_ODDS = { 4: 9 / 5, 5: 7 / 5, 6: 7 / 6, 8: 7 / 6, 9: 7 / 5, 10: 9 / 5 };
const FIELD_PAY = (t) => (t === 2 ? 2 : t === 12 ? 3 : [3, 4, 9, 10, 11].includes(t) ? 1 : 0);

function Die({ v, rolling }) {
  const pips = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return (
    <div className={`w-14 h-14 rounded-xl bg-gradient-to-br from-white to-slate-200 border border-slate-300 shadow-xl grid grid-cols-3 grid-rows-3 p-2 gap-0.5 ${rolling ? "animate-[tumble_.15s_linear_infinite]" : ""}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className="flex items-center justify-center">{pips[v].includes(i) && <div className="w-2.5 h-2.5 rounded-full bg-red-700" />}</div>
      ))}
    </div>
  );
}

const CRAPS_EMPTY = { pass: 0, dontPass: 0, come: 0, field: 0, place: {}, comePoints: {} };

// Settles one roll. Pure: returns the new bets and point plus what this roll paid.
// wager = money that left the table this roll (won or lost); payout = money returned to the player.
// Place bets are off on the come-out and stay up after they win (only the winnings are paid).
function crapsRoll(bets, point, t) {
  const b = { ...bets, place: { ...bets.place }, comePoints: { ...bets.comePoints } };
  let wager = 0, payout = 0;
  const notes = [];
  const win = (amt, mult, label) => { wager += amt; payout += amt * (1 + mult); notes.push(`${label} +${fmt(cents(amt * mult))}`); };
  const lose = (amt, label) => { wager += amt; notes.push(`${label} −${fmt(amt)}`); };
  const winStays = (amt, mult, label) => { payout += amt * mult; notes.push(`${label} +${fmt(cents(amt * mult))} (stays up)`); };

  // Field — one-roll
  if (b.field) { const m = FIELD_PAY(t); if (m) win(b.field, m, "Field"); else lose(b.field, "Field"); b.field = 0; }

  let newPoint = point;
  if (point === null) {
    // come-out: established Come bets work, place bets are off
    if (t === 7) {
      for (const [k, v] of Object.entries(b.comePoints)) if (v) lose(v, `Come ${k}`);
      b.comePoints = {};
    } else if (b.comePoints[t]) { win(b.comePoints[t], 1, `Come ${t}`); delete b.comePoints[t]; }
    if (t === 7 || t === 11) {
      if (b.pass) { win(b.pass, 1, "Pass"); b.pass = 0; }
      if (b.dontPass) { lose(b.dontPass, "Don't Pass"); b.dontPass = 0; }
      notes.unshift(`Natural ${t}`);
    } else if (t === 2 || t === 3 || t === 12) {
      if (b.pass) { lose(b.pass, "Pass"); b.pass = 0; }
      if (b.dontPass) {
        if (t === 12) { notes.push("Don't Pass pushes on 12"); }
        else { win(b.dontPass, 1, "Don't Pass"); b.dontPass = 0; }
      }
      notes.unshift(`Craps ${t}`);
    } else {
      newPoint = t;
      notes.unshift(`Point set: ${t}`);
    }
  } else {
    // point phase
    if (t === point) {
      if (b.pass) { win(b.pass, 1, "Pass"); b.pass = 0; }
      if (b.dontPass) { lose(b.dontPass, "Don't Pass"); b.dontPass = 0; }
      newPoint = null;
      notes.unshift(`Point ${t} made!`);
    } else if (t === 7) {
      if (b.pass) { lose(b.pass, "Pass"); b.pass = 0; }
      if (b.dontPass) { win(b.dontPass, 1, "Don't Pass"); b.dontPass = 0; }
      for (const [k, v] of Object.entries(b.place)) if (v) lose(v, `Place ${k}`);
      b.place = {};
      for (const [k, v] of Object.entries(b.comePoints)) if (v) lose(v, `Come ${k}`);
      b.comePoints = {};
      newPoint = null;
      notes.unshift("Seven out");
    }
    if (t !== 7) {
      if (b.place[t]) winStays(b.place[t], PLACE_ODDS[t], `Place ${t}`);
      if (b.comePoints[t]) { win(b.comePoints[t], 1, `Come ${t}`); delete b.comePoints[t]; }
    }
    // Come bet resolves like its own come-out
    if (b.come) {
      if (t === 7 || t === 11) { win(b.come, 1, "Come"); }
      else if (t === 2 || t === 3 || t === 12) { lose(b.come, "Come"); }
      else { b.comePoints[t] = (b.comePoints[t] || 0) + b.come; notes.push(`Come bet moves to ${t}`); }
      b.come = 0;
    }
  }
  return { bets: b, point: newPoint, wager, payout: cents(payout), notes };
}

// What "Take down" may return. Pass (once a point is set) and Come bets that have moved to a number
// are contract bets and stay until they win or lose.
function crapsTakeDown(bets, point) {
  const keep = { ...CRAPS_EMPTY, place: {}, comePoints: { ...bets.comePoints } };
  if (point !== null) keep.pass = bets.pass;
  const total = (x) => x.pass + x.dontPass + x.come + x.field +
    Object.values(x.place).reduce((a, v) => a + v, 0) + Object.values(x.comePoints).reduce((a, v) => a + v, 0);
  return { keep, refund: total(bets) - total(keep) };
}

function Craps({ wallet, chip, setBusy, save, setSave }) {
  const { bets, point, log } = save;
  const setTable = (patch) => setSave((s) => ({ ...s, ...(typeof patch === "function" ? patch(s) : patch) }));
  const [dice, setDice] = useState([3, 4]);
  const [rolling, setRolling] = useState(false);
  const [msg, setMsg] = useState(point ? `Point is ${point}.` : "Come-out roll. Pass Line wins on 7 or 11.");
  const onTable = bets.pass + bets.dontPass + bets.come + bets.field +
    Object.values(bets.place).reduce((a, b) => a + b, 0) + Object.values(bets.comePoints).reduce((a, b) => a + b, 0);
  const removable = crapsTakeDown(bets, point).refund;

  useEffect(() => setBusy(rolling), [rolling, setBusy]);

  const add = (key, sub) => {
    if (rolling || wallet.balance < chip) return;
    if (key === "pass" && point !== null) return;
    if (key === "dontPass" && point !== null) return;
    if (key === "come" && point === null) return;
    SFX.chip();
    wallet.stake(chip);
    setTable((s) => {
      const n = { ...s.bets, place: { ...s.bets.place }, comePoints: { ...s.bets.comePoints } };
      if (key === "place") n.place[sub] = (n.place[sub] || 0) + chip;
      else n[key] += chip;
      return { bets: n };
    });
  };

  const roll = () => {
    if (rolling || onTable === 0) return;
    setRolling(true);
    SFX.dice();
    const final = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    let n = 0;
    const iv = setInterval(() => {
      setDice([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]);
      if (++n >= 8) { clearInterval(iv); setDice(final); resolve(final[0] + final[1]); }
    }, 90);
  };

  const resolve = (t) => {
    const r = crapsRoll(bets, point, t);
    setTable((s) => ({ bets: r.bets, point: r.point, log: [t, ...(s.log || [])].slice(0, 10) }));
    if (r.wager > 0 || r.payout > 0) wallet.resolve("Craps", r.wager, r.payout);
    const net = r.payout - r.wager;
    if (r.wager > 0 || r.payout > 0) { if (net > 0) (net >= r.wager && r.wager > 0 ? SFX.bigWin : SFX.win)(); else if (net < 0) SFX.lose(); else SFX.push(); }
    setMsg(`Rolled ${t}. ${r.notes.join(" · ")}`);
    setRolling(false);
  };

  const clearAll = () => {
    if (rolling) return;
    const { keep, refund } = crapsTakeDown(bets, point);
    if (!refund) return;
    wallet.refund(refund);
    setTable({ bets: keep });
    setMsg(point !== null && (keep.pass || Object.keys(keep.comePoints).length) ? "Bets taken down. Pass and Come bets on a number stay until they win or lose." : "Bets taken down.");
  };

  const Spot = ({ label, amt, onClick, cls = "", disabled }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`relative rounded-lg border-2 border-yellow-400/60 px-2 py-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-yellow-50 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 ${disabled ? "opacity-40" : ""} ${cls}`}
    >
      {label}
      {amt > 0 && <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-gradient-to-br from-yellow-200 to-amber-500 text-slate-900 text-[10px] font-black flex items-center justify-center border border-dashed border-amber-800 shadow">{amt}</span>}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="rounded-3xl p-4 sm:p-6 bg-[radial-gradient(ellipse_at_center,#0b6b4f,#064e3b_60%,#03302a)] border-4 border-yellow-600/50">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-14 h-14 rounded-full flex items-center justify-center font-black text-sm border-4 shadow-lg transition ${point ? "bg-white text-slate-900 border-yellow-400" : "bg-slate-900 text-slate-400 border-slate-600"}`}>
              {point ? `ON ${point}` : "OFF"}
            </div>
            <div className="text-amber-50 text-xs uppercase tracking-widest">{point ? "Point phase" : "Come-out roll"}</div>
          </div>
          <div className="flex gap-3"><Die v={dice[0]} rolling={rolling} /><Die v={dice[1]} rolling={rolling} /></div>
        </div>

        <div className="grid grid-cols-6 gap-2 mb-2">
          {[4, 5, 6, 8, 9, 10].map((n) => (
            <Spot key={n} label={n === 6 ? "SIX" : n === 9 ? "NINE" : n} amt={bets.place[n] || 0} onClick={() => add("place", n)}
              cls={`${point === n ? "bg-yellow-400/20 ring-2 ring-yellow-300" : "bg-emerald-950/70"}`} />
          ))}
        </div>
        {Object.keys(bets.comePoints).length > 0 && (
          <div className="grid grid-cols-6 gap-2 mb-2 text-[10px] text-amber-100 text-center">
            {[4, 5, 6, 8, 9, 10].map((n) => <div key={n}>{bets.comePoints[n] ? `Come ${bets.comePoints[n]}` : ""}</div>)}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <Spot label="Come" amt={bets.come} onClick={() => add("come")} disabled={point === null} cls="bg-emerald-950/70" />
          <Spot label="Field · 2,3,4,9,10,11,12" amt={bets.field} onClick={() => add("field")} cls="bg-emerald-950/70" />
        </div>
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Spot label="Don't Pass" amt={bets.dontPass} onClick={() => add("dontPass")} disabled={point !== null} cls="bg-slate-900/50" />
          <Spot label="Pass Line" amt={bets.pass} onClick={() => add("pass")} disabled={point !== null} cls="bg-yellow-500/10" />
        </div>
        <div className="mt-4 text-sm text-yellow-100 min-h-[1.5rem]">{msg}</div>
        <div className="mt-2 flex gap-1 flex-wrap">
          {(log || []).map((t, i) => <span key={i} className={`w-7 h-7 rounded text-xs font-bold flex items-center justify-center ${t === 7 ? "bg-red-700 text-white" : "bg-white/10 text-yellow-100"}`}>{t}</span>)}
        </div>
      </div>
      <Glass className="p-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-amber-50">On table: <b className="font-mono text-yellow-300">{fmt(onTable)}</b></span>
        <div className="flex gap-2">
          <GoldButton variant="dark" onClick={clearAll} disabled={rolling || removable === 0}>Take down bets</GoldButton>
          <GoldButton onClick={roll} disabled={rolling || onTable === 0}><Dices size={14} className="inline mr-1" />Roll</GoldButton>
        </div>
      </Glass>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BACCARAT — Punto Banco, eight-deck shoe
   ═══════════════════════════════════════════════════════════════ */
const bacValue = (c) => (c.r === "A" ? 1 : ["10", "J", "Q", "K"].includes(c.r) ? 0 : parseInt(c.r, 10));
const bacTotal = (cards) => cards.reduce((a, c) => a + bacValue(c), 0) % 10;
const BAC_SPOTS = [
  { k: "ppair", label: "Player Pair", pays: "11:1", mult: 11, cls: "from-sky-800/80 to-sky-950/80" },
  { k: "player", label: "Player", pays: "1:1", mult: 1, cls: "from-sky-700/80 to-sky-900/80" },
  { k: "tie", label: "Tie", pays: "8:1", mult: 8, cls: "from-emerald-700/80 to-emerald-900/80" },
  { k: "banker", label: "Banker", pays: "0.95:1", mult: 0.95, cls: "from-red-700/80 to-red-900/80" },
  { k: "bpair", label: "Banker Pair", pays: "11:1", mult: 11, cls: "from-red-800/80 to-red-950/80" },
];

// Standard tableau: returns whether the banker draws, given banker total and player's third card (or null if player stood)
function bankerDraws(b, p3) {
  if (p3 === null) return b <= 5;
  const v = bacValue(p3);
  if (b <= 2) return true;
  if (b === 3) return v !== 8;
  if (b === 4) return v >= 2 && v <= 7;
  if (b === 5) return v >= 4 && v <= 7;
  if (b === 6) return v === 6 || v === 7;
  return false;
}

function Baccarat({ wallet, chip, setBusy }) {
  const shoeRef = useRef(buildShoe(8));
  const [bets, setBets] = useState({});
  const [lastBets, setLastBets] = useState(null);
  const [player, setPlayer] = useState([]);
  const [banker, setBanker] = useState([]);
  const [phase, setPhase] = useState("bet"); // bet | deal | done
  const [outcome, setOutcome] = useState(null); // player | banker | tie
  const [road, setRoad] = useState([]);
  const [msg, setMsg] = useState("Back the Player, the Banker, or a Tie.");
  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  useEffect(() => { setBusy(phase === "deal"); }, [phase, setBusy]);

  const draw = () => {
    if (shoeRef.current.length < 30) shoeRef.current = buildShoe(8);
    return shoeRef.current.pop();
  };

  const place = (k) => {
    if (phase === "deal" || wallet.balance < totalBet + chip) return;
    if (phase === "done") { setPlayer([]); setBanker([]); setOutcome(null); setPhase("bet"); }
    SFX.chip();
    setBets((b) => ({ ...b, [k]: (b[k] || 0) + chip }));
  };
  const clear = () => { if (phase !== "deal") setBets({}); };
  const rebet = () => {
    if (!lastBets) return;
    const amt = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (wallet.balance < amt) return;
    SFX.chip();
    setPlayer([]); setBanker([]); setOutcome(null); setPhase("bet");
    setBets(lastBets);
  };

  const deal = () => {
    if (phase === "deal" || totalBet <= 0 || wallet.balance < totalBet) return;
    const wager = totalBet;
    const placed = { ...bets };
    wallet.stake(wager);
    setLastBets(placed);
    setPhase("deal");
    setOutcome(null);
    setMsg("Cards out.");

    // Draw the whole coup up front, then reveal it card by card
    const p = [draw()], b = [draw()];
    p.push(draw()); b.push(draw());
    const natural = bacTotal(p) >= 8 || bacTotal(b) >= 8;
    let p3 = null;
    if (!natural) {
      if (bacTotal(p) <= 5) { p3 = draw(); p.push(p3); }
      if (bankerDraws(bacTotal(b), p3)) b.push(draw());
    }
    const seq = [["p", 0], ["b", 0], ["p", 1], ["b", 1]];
    if (p.length === 3) seq.push(["p", 2]);
    if (b.length === 3) seq.push(["b", 2]);

    setPlayer([]); setBanker([]);
    seq.forEach(([who, i], n) => {
      setTimeout(() => {
        SFX.flip();
        if (who === "p") setPlayer(p.slice(0, i + 1)); else setBanker(b.slice(0, i + 1));
      }, 250 + n * (n >= 4 ? 700 : 380));
    });
    const revealDone = 250 + (seq.length - 1) * (seq.length > 4 ? 700 : 380) + 450;
    setTimeout(() => settle(p, b, placed, wager, natural), revealDone);
  };

  const settle = (p, b, placed, wager, natural) => {
    const pt = bacTotal(p), bt = bacTotal(b);
    const result = pt > bt ? "player" : bt > pt ? "banker" : "tie";
    const pPair = p[0].r === p[1].r, bPair = b[0].r === b[1].r;
    let payout = 0;
    for (const [k, amt] of Object.entries(placed)) {
      const spot = BAC_SPOTS.find((s) => s.k === k);
      const won = (k === "player" && result === "player") || (k === "banker" && result === "banker") ||
        (k === "tie" && result === "tie") || (k === "ppair" && pPair) || (k === "bpair" && bPair);
      if (won) payout += amt * (1 + spot.mult);
      else if (result === "tie" && (k === "player" || k === "banker")) payout += amt; // main bets push on a tie
    }
    payout = Math.round(payout * 100) / 100;
    wallet.resolve("Baccarat", wager, payout);
    const net = payout - wager;
    const head = result === "tie" ? `Tie at ${pt}` : `${result === "player" ? "Player" : "Banker"} wins ${Math.max(pt, bt)} over ${Math.min(pt, bt)}${natural ? " (natural)" : ""}`;
    setMsg(`${head} · ${net > 0 ? `You win ${fmt(net)}` : net === 0 ? "Wager returned" : `Lost ${fmt(-net)}`}`);
    if (net > 0) (net >= wager * 5 ? SFX.bigWin : SFX.win)(); else if (net === 0) SFX.push(); else SFX.lose();
    setOutcome(result);
    setRoad((r) => [result, ...r].slice(0, 30));
    setBets({});
    setPhase("done");
  };

  const Hand = ({ label, cards, side }) => {
    const win = outcome === side || outcome === "tie";
    return (
      <div className={`flex-1 min-w-[150px] p-3 rounded-2xl border-2 transition ${win && phase === "done" ? "border-yellow-400 bg-yellow-400/10" : "border-yellow-500/20"}`}>
        <div className="flex items-center justify-between text-xs uppercase tracking-widest text-amber-100 mb-2">
          <span className={side === "player" ? "text-sky-300" : "text-red-300"}>{label}</span>
          {cards.length > 0 && <span className="font-mono text-lg font-bold text-yellow-200">{bacTotal(cards)}</span>}
        </div>
        <div className="flex gap-2 justify-center min-h-[6rem]">
          {cards.map((c, i) => (
            <div key={i} className={i === 2 ? "rotate-90 origin-center mx-3" : ""}><PlayingCard card={c} /></div>
          ))}
        </div>
      </div>
    );
  };

  const roadColor = { player: "bg-sky-500", banker: "bg-red-500", tie: "bg-emerald-500" };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl p-4 sm:p-6 min-h-[420px] bg-[radial-gradient(ellipse_at_top,#0b6b4f,#064e3b_55%,#03302a)] border-4 border-yellow-600/50 shadow-inner relative">
        <div className="text-center text-[10px] sm:text-xs tracking-[0.35em] uppercase text-amber-200">Punto Banco · Banker pays 19 to 20 · Tie pays 8 to 1</div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Hand label="Player" cards={player} side="player" />
          <Hand label="Banker" cards={banker} side="banker" />
        </div>
        <div className="mt-4 text-center text-yellow-100 text-sm font-medium min-h-[1.5rem]">{msg}</div>

        <div className="mt-4 grid grid-cols-5 gap-2">
          {BAC_SPOTS.map((s) => (
            <button key={s.k} type="button" onClick={() => place(s.k)} disabled={phase === "deal"}
              className={`relative rounded-xl p-2 sm:p-3 min-h-[84px] border-2 bg-gradient-to-b ${s.cls} transition hover:brightness-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300
                ${["player", "banker", "tie"].includes(s.k) ? "border-yellow-500/60" : "border-yellow-500/25"}
                ${phase === "done" && outcome === s.k ? "ring-4 ring-yellow-400" : ""}`}>
              <div className={`font-serif tracking-wide text-yellow-100 ${["player", "banker", "tie"].includes(s.k) ? "text-sm sm:text-lg" : "text-[10px] sm:text-xs"}`}>{s.label}</div>
              <div className="text-[10px] text-amber-200 font-mono">{s.pays}</div>
              {bets[s.k] > 0 && (
                <div className="absolute -top-2 -right-2 min-w-[28px] h-7 px-1 rounded-full bg-yellow-400 text-slate-950 text-[11px] font-bold flex items-center justify-center shadow-lg border-2 border-yellow-200">{fmt(bets[s.k])}</div>
              )}
            </button>
          ))}
        </div>

        {road.length > 0 && (
          <div className="mt-4 flex items-center gap-1 flex-wrap">
            <span className="text-[10px] uppercase tracking-widest text-amber-200 mr-1">Road</span>
            {road.map((r, i) => (
              <span key={i} title={r} className={`w-4 h-4 rounded-full ${roadColor[r]} text-[8px] font-bold text-white flex items-center justify-center`}>{r[0].toUpperCase()}</span>
            ))}
          </div>
        )}
      </div>

      <Glass className="p-4 flex flex-wrap items-center justify-center gap-3">
        <span className="text-sm text-amber-50">On table: <b className="font-mono text-yellow-300">{fmt(totalBet)}</b></span>
        <GoldButton variant="dark" onClick={clear} disabled={phase === "deal" || totalBet === 0}>Clear</GoldButton>
        <GoldButton variant="dark" onClick={rebet} disabled={phase === "deal" || !lastBets || totalBet > 0}><RotateCcw size={14} className="inline mr-1" />Rebet</GoldButton>
        <GoldButton onClick={deal} disabled={phase === "deal" || totalBet <= 0 || wallet.balance < totalBet}>
          <Play size={14} className="inline mr-1" />Deal
        </GoldButton>
      </Glass>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   VIDEO POKER — Jacks or Better, single deck, 9/6 paytable
   ═══════════════════════════════════════════════════════════════ */
const VP_RANK = { "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10, J: 11, Q: 12, K: 13, A: 14 };
const VP_PAYTABLE = [
  { id: "royal", label: "Royal Flush", pay: [250, 500, 750, 1000, 4000] },
  { id: "sflush", label: "Straight Flush", pay: [50, 100, 150, 200, 250] },
  { id: "quads", label: "Four of a Kind", pay: [25, 50, 75, 100, 125] },
  { id: "full", label: "Full House", pay: [9, 18, 27, 36, 45] },
  { id: "flush", label: "Flush", pay: [6, 12, 18, 24, 30] },
  { id: "straight", label: "Straight", pay: [4, 8, 12, 16, 20] },
  { id: "trips", label: "Three of a Kind", pay: [3, 6, 9, 12, 15] },
  { id: "twopair", label: "Two Pair", pay: [2, 4, 6, 8, 10] },
  { id: "jacks", label: "Jacks or Better", pay: [1, 2, 3, 4, 5] },
];

function evalPoker(cards) {
  const ranks = cards.map((c) => VP_RANK[c.r]).sort((a, b) => a - b);
  const counts = {};
  ranks.forEach((r) => { counts[r] = (counts[r] || 0) + 1; });
  const groups = Object.entries(counts).map(([r, n]) => ({ r: +r, n })).sort((a, b) => b.n - a.n || b.r - a.r);
  const flush = cards.every((c) => c.s === cards[0].s);
  const unique = groups.length === 5;
  const wheel = unique && ranks.join() === "2,3,4,5,14";
  const straight = unique && (ranks[4] - ranks[0] === 4 || wheel);
  if (straight && flush) return ranks[0] === 10 ? "royal" : "sflush";
  if (groups[0].n === 4) return "quads";
  if (groups[0].n === 3 && groups[1].n === 2) return "full";
  if (flush) return "flush";
  if (straight) return "straight";
  if (groups[0].n === 3) return "trips";
  if (groups[0].n === 2 && groups[1].n === 2) return "twopair";
  if (groups[0].n === 2 && groups[0].r >= 11) return "jacks";
  return null;
}

function VideoPoker({ wallet, chip, setBusy }) {
  const [coins, setCoins] = useState(5);
  const [hand, setHand] = useState([]);
  const [held, setHeld] = useState([false, false, false, false, false]);
  const [phase, setPhase] = useState("bet"); // bet | hold | done
  const [result, setResult] = useState(null);
  const [dealKey, setDealKey] = useState(0);
  const [staked, setStaked] = useState(0);
  const stakeRef = useRef({ coins: 0, value: 0 });
  const [msg, setMsg] = useState("Choose your coins and deal.");
  const deckRef = useRef([]);
  const bet = coins * chip;

  useEffect(() => { setBusy(phase === "hold"); }, [phase, setBusy]);

  const deal = () => {
    if (phase === "hold" || wallet.balance < bet) return;
    wallet.stake(bet);
    setStaked(bet);
    stakeRef.current = { coins, value: chip };
    deckRef.current = buildShoe(1);
    const h = deckRef.current.splice(-5);
    setHand(h);
    setHeld([false, false, false, false, false]);
    setResult(evalPoker(h));
    setDealKey((k) => k + 1);
    setPhase("hold");
    setMsg("Tap cards to hold, then draw.");
    for (let i = 0; i < 5; i++) setTimeout(SFX.flip, i * 90);
  };

  const toggle = (i) => {
    if (phase !== "hold") return;
    SFX.tick();
    setHeld((h) => h.map((v, j) => (j === i ? !v : v)));
  };

  const drawCards = () => {
    if (phase !== "hold") return;
    const h = hand.map((c, i) => (held[i] ? c : deckRef.current.pop()));
    held.forEach((hd, i) => { if (!hd) setTimeout(SFX.flip, i * 90); });
    setHand(h);
    setDealKey((k) => k + 1);
    const r = evalPoker(h);
    setResult(r);
    const row = VP_PAYTABLE.find((p) => p.id === r);
    const { coins: n, value } = stakeRef.current;
    const payout = row ? row.pay[n - 1] * value : 0;
    wallet.resolve("Video Poker", staked, payout);
    const net = payout - staked;
    setMsg(row ? `${row.label}! ${net > 0 ? `You win ${fmt(net)}.` : "Wager returned."}` : "No win. Deal again.");
    setTimeout(() => {
      if (!row) SFX.lose(); else if (net === 0) SFX.push(); else (r === "royal" || r === "sflush" || r === "quads" ? SFX.bigWin : SFX.win)();
    }, 300);
    setPhase("done");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl p-4 sm:p-6 bg-[radial-gradient(ellipse_at_top,#1e293b,#0f172a_60%,#020617)] border-4 border-yellow-600/50 shadow-inner">
        <div className="text-center text-[10px] sm:text-xs tracking-[0.35em] uppercase text-amber-200 mb-3">Jacks or Better · 9/6 full pay</div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] sm:text-sm font-mono tabular-nums border-collapse">
            <tbody>
              {VP_PAYTABLE.map((p) => {
                const hit = phase === "done" && result === p.id;
                return (
                  <tr key={p.id} className={`${hit ? "bg-yellow-400 text-slate-950 font-bold" : "text-yellow-100"}`}>
                    <td className="py-0.5 px-2 font-sans whitespace-nowrap">{p.label}</td>
                    {p.pay.map((v, i) => (
                      <td key={i} className={`text-right px-2 ${!hit && i + 1 === coins ? "bg-red-900/60 text-yellow-200" : ""}`}>{v}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-center gap-2 sm:gap-3" key={dealKey}>
          {(hand.length ? hand : Array(5).fill(null)).map((c, i) => (
            <button key={i} type="button" onClick={() => toggle(i)} disabled={phase !== "hold"}
              className={`flex flex-col items-center gap-1 rounded-xl p-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 ${held[i] ? "-translate-y-2" : ""}`}
              aria-label={c ? `${c.r}${c.s}${held[i] ? " held" : ""}` : "card"}>
              <PlayingCard card={c} hidden={!c} delay={held[i] ? 0 : i * 90} />
              <span className={`text-[10px] font-bold tracking-widest h-4 ${held[i] ? "text-yellow-300" : "text-transparent"}`}>HELD</span>
            </button>
          ))}
        </div>
        <div className="mt-3 text-center text-yellow-100 text-sm font-medium min-h-[1.5rem]">
          {phase === "hold" && result ? <span className="text-amber-200">Dealt: {VP_PAYTABLE.find((p) => p.id === result).label}. </span> : null}{msg}
        </div>
      </div>

      <Glass className="p-4 flex flex-wrap items-center justify-center gap-3">
        <div className="flex items-center gap-1">
          <span className="text-xs uppercase tracking-widest text-amber-200 mr-1">Coins</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" disabled={phase === "hold"} onClick={() => { SFX.chip(); setCoins(n); }}
              className={`w-8 h-8 rounded-lg text-sm font-bold border transition ${coins === n ? "bg-yellow-400 text-slate-950 border-yellow-200" : "bg-slate-800 text-yellow-200 border-yellow-500/30 hover:bg-slate-700"} ${phase === "hold" ? "opacity-40" : ""}`}>{n}</button>
          ))}
        </div>
        <span className="text-sm text-amber-50">Bet: <b className="font-mono text-yellow-300">{fmt(phase === "hold" ? staked : bet)}</b> <span className="text-xs text-amber-200">({chip}/coin)</span></span>
        {phase === "hold" ? (
          <GoldButton onClick={drawCards}>Draw</GoldButton>
        ) : (
          <GoldButton onClick={deal} disabled={wallet.balance < bet}><Play size={14} className="inline mr-1" />Deal</GoldButton>
        )}
      </Glass>
      {coins < 5 && phase !== "hold" && <div className="text-center text-xs text-amber-200">Play 5 coins to qualify for the 4,000-coin royal flush bonus.</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   APP SHELL — wallet, lobby, navigation
   ═══════════════════════════════════════════════════════════════ */
const GAMES = [
  { id: "lobby", label: "Lobby", icon: Coins },
  { id: "blackjack", label: "Blackjack", icon: Spade },
  { id: "roulette", label: "Roulette", icon: CircleDot },
  { id: "slots", label: "Slots", icon: Cherry },
  { id: "craps", label: "Craps", icon: Dices },
  { id: "baccarat", label: "Baccarat", icon: Diamond },
  { id: "videopoker", label: "Video Poker", icon: Crown },
];

// Saved to localStorage so the bankroll, ledger, chips left on the roulette/craps layouts and pending free spins
// survive a reload. A hand in progress at blackjack, baccarat or video poker is not saved: reloading mid-hand forfeits it.
const SAVE_KEY = "gilded-felt-casino:v1";
const DEFAULT_SLOT_SAVES = {
  gilded: { freeSpins: 0, bet: 0 },
  critters: { freeSpins: 0, bet: 0, mult: 1 },
  candy: { freeSpins: 0, bet: 0, level: 0 },
};
const DEFAULT_TABLES = {
  roulette: { bets: {}, last: [] },
  craps: { bets: CRAPS_EMPTY, point: null, log: [] },
};
const DEFAULT_TOTALS = { gambled: 0, biggest: 0, net: 0, hands: 0 };
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
function loadSave() {
  try {
    const raw = typeof localStorage !== "undefined" && localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!isObj(d) || typeof d.balance !== "number" || !isFinite(d.balance)) return null;
    return {
      balance: d.balance,
      chip: CHIPS.includes(d.chip) ? d.chip : 25,
      muted: !!d.muted,
      history: Array.isArray(d.history) ? d.history.slice(0, 200) : [],
      totals: isObj(d.totals) ? { ...DEFAULT_TOTALS, ...d.totals } : DEFAULT_TOTALS,
      slotSaves: Object.fromEntries(Object.entries(DEFAULT_SLOT_SAVES).map(([k, v]) => [k, isObj(d.slotSaves?.[k]) ? { ...v, ...d.slotSaves[k] } : v])),
      tables: {
        roulette: isObj(d.tables?.roulette) && isObj(d.tables.roulette.bets) ? { ...DEFAULT_TABLES.roulette, ...d.tables.roulette } : DEFAULT_TABLES.roulette,
        craps: isObj(d.tables?.craps) && isObj(d.tables.craps.bets)
          ? { ...DEFAULT_TABLES.craps, ...d.tables.craps, bets: { ...CRAPS_EMPTY, ...d.tables.craps.bets } }
          : DEFAULT_TABLES.craps,
      },
    };
  } catch {
    return null;
  }
}

export default function GildedFeltCasino() {
  const [saved] = useState(loadSave);
  const [balance, setBalance] = useState(saved ? saved.balance : 1000);
  const [chip, setChip] = useState(saved ? saved.chip : 25);
  const [tab, setTab] = useState("lobby");
  const [history, setHistory] = useState(saved ? saved.history : []);
  // Lifetime stats are kept as running totals; the ledger itself only shows the latest 200 rounds
  const [totals, setTotals] = useState(saved ? saved.totals : DEFAULT_TOTALS);
  const [floats, setFloats] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [muted, setMuted] = useState(saved ? saved.muted : false);
  const [showHistory, setShowHistory] = useState(false);
  // Slot hall: chosen machine and each machine's pending free spins live here, so leaving a table doesn't lose them
  const [slotMachine, setSlotMachine] = useState(null);
  const [slotSaves, setSlotSaves] = useState(saved ? saved.slotSaves : DEFAULT_SLOT_SAVES);
  const slotSaveFor = useCallback((id) => (fn) =>
    setSlotSaves((s) => ({ ...s, [id]: typeof fn === "function" ? fn(s[id]) : fn })), []);
  // Chips on the roulette and craps layouts live here too, so switching tables doesn't sweep them away
  const [tables, setTables] = useState(saved ? saved.tables : DEFAULT_TABLES);
  const tableSaveFor = useMemo(() => {
    const make = (id) => (fn) => setTables((t) => ({ ...t, [id]: typeof fn === "function" ? fn(t[id]) : fn }));
    return { roulette: make("roulette"), craps: make("craps") };
  }, []);
  const balanceRef = useRef(balance);
  balanceRef.current = balance;

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ balance, chip, muted, history, totals, slotSaves, tables }));
    } catch { /* storage full or blocked: keep playing without saving */ }
  }, [balance, chip, muted, history, totals, slotSaves, tables]);

  useEffect(() => { audioEnabled = !muted; }, [muted]);

  const pushFloat = (delta) => {
    const id = Date.now() + Math.random();
    setFloats((f) => [...f, { id, delta }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1400);
  };

  const wallet = useMemo(() => ({
    get balance() { return balanceRef.current; },
    stake(amt) { setBalance((b) => cents(b - amt)); },
    refund(amt) { setBalance((b) => cents(b + amt)); },
    resolve(game, wager, payout) {
      payout = cents(payout);
      setBalance((b) => cents(b + payout));
      const net = cents(payout - wager);
      if (net !== 0) pushFloat(net);
      setHistory((h) => [{ game, time: now(), wager, payout, net }, ...h].slice(0, 200));
      setTotals((t) => ({ gambled: cents(t.gambled + wager), biggest: Math.max(t.biggest, net), net: cents(t.net + net), hands: t.hands + 1 }));
    },
  }), []);
  // balance getter reads ref so games see fresh values without re-creating wallet
  const walletWithBalance = { ...wallet, balance };

  const deposit = () => { SFX.chip(); setBalance((b) => cents(b + 1000)); pushFloat(1000); };

  const stats = totals;

  const go = (id) => {
    if (id === tab && !(id === "slots" && slotMachine && !busy)) return;
    if (busy) {
      SFX.lose();
      setToast("Finish the current round before leaving the table.");
      setTimeout(() => setToast(null), 2200);
      return;
    }
    if (id === "slots") setSlotMachine(null); // Slots always opens the slot hall
    setTab(id);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-amber-50 font-sans relative overflow-x-hidden"
      style={{ backgroundImage: "radial-gradient(ellipse at 50% -10%, rgba(6,78,59,0.25), transparent 45%)" }}>
      <style>{`
        @keyframes dealIn { from { opacity:0; transform: translateY(-24px) rotate(-6deg);} to { opacity:1; transform:none;} }
        @keyframes floatUp { 0%{opacity:0; transform:translateY(8px)} 20%{opacity:1} 100%{opacity:0; transform:translateY(-44px)} }
        @keyframes tumble { 0%{transform:rotate(0) scale(1)} 50%{transform:rotate(12deg) scale(1.08)} 100%{transform:rotate(-8deg) scale(1)} }
        @media (prefers-reduced-motion: reduce) { * { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
      `}</style>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-yellow-500/20 bg-[#020617]/95 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="text-yellow-400 flex-shrink-0" size={20} />
            <div className="font-serif tracking-[0.25em] text-sm sm:text-lg text-yellow-300 truncate">THE GILDED FELT</div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative px-3 py-1.5 rounded-xl border border-yellow-500/30 bg-white/5 flex items-center gap-2">
              <Wallet size={16} className="text-yellow-400" />
              <span className="font-mono font-bold text-yellow-200 text-sm sm:text-base tabular-nums">{fmt(balance)}</span>
              {floats.map((f) => (
                <span key={f.id} className={`absolute right-2 -top-2 font-mono font-black text-sm pointer-events-none ${f.delta > 0 ? "text-emerald-400" : "text-red-400"}`}
                  style={{ animation: "floatUp 1.4s ease-out forwards" }}>{f.delta > 0 ? "+" : ""}{fmt(f.delta)}</span>
              ))}
            </div>
            <button type="button" onClick={deposit} className="p-2 rounded-lg bg-yellow-500 text-slate-950 hover:bg-yellow-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-200" title="Buy in +1,000" aria-label="Buy in 1000 chips"><Plus size={16} /></button>
            <button type="button" onClick={() => setShowHistory(true)} className="p-2 rounded-lg bg-white/5 border border-yellow-500/20 hover:bg-white/10" aria-label="Transaction history"><History size={16} /></button>
            <button type="button" onClick={() => setMuted((m) => !m)} className="p-2 rounded-lg bg-white/5 border border-yellow-500/20 hover:bg-white/10" aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
          </div>
        </div>
        <nav className="max-w-6xl mx-auto px-3 sm:px-6 pb-2 flex gap-1 overflow-x-auto">
          {GAMES.map((g) => {
            const Icon = g.icon;
            const isActive = tab === g.id;
            return (
              <button key={g.id} type="button" onClick={() => go(g.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm whitespace-nowrap transition border focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300
                  ${isActive ? "bg-yellow-400 text-slate-950 border-yellow-300 font-semibold" : "border-transparent text-amber-50 hover:bg-white/5"}`}>
                <Icon size={14} />{g.label}{busy && !isActive && <Lock size={10} className="opacity-60" />}
              </button>
            );
          })}
        </nav>
      </header>

      {toast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-red-900/90 border border-red-400/50 text-sm shadow-xl">{toast}</div>
      )}

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
        {tab !== "lobby" && (
          <Glass className="p-3 flex flex-wrap items-center gap-3">
            <span className="text-[10px] uppercase tracking-widest text-amber-200 w-full sm:w-auto">Chip in hand</span>
            {CHIPS.map((c) => <Chip key={c} value={c} size="sm" active={chip === c} onClick={() => { SFX.chip(); setChip(c); }} disabled={c > balance} />)}
          </Glass>
        )}

        {tab === "lobby" && (
          <div className="space-y-6">
            <div className="rounded-3xl p-6 sm:p-10 border border-yellow-500/30 bg-slate-950 relative overflow-hidden">
              
              <div className="text-[10px] tracking-[0.4em] uppercase text-yellow-300">Private gaming floor</div>
              <h1 className="font-serif text-3xl sm:text-5xl text-yellow-100 mt-2 leading-tight">Take a seat.<br /><span className="text-yellow-400">The house is open.</span></h1>
              <p className="mt-3 text-sm text-amber-50 max-w-lg">Six tables, one bankroll. Chips carry between games; every wager is logged in your ledger.</p>
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { l: "Total gambled", v: fmt(stats.gambled), i: Coins },
                  { l: "Biggest win", v: fmt(stats.biggest), i: Trophy },
                  { l: "Net return", v: `${stats.net >= 0 ? "+" : ""}${fmt(stats.net)}`, i: TrendingUp, c: stats.net > 0 ? "text-emerald-400" : stats.net < 0 ? "text-red-400" : "" },
                  { l: "Rounds played", v: stats.hands, i: History },
                ].map((s) => (
                  <div key={s.l} className="rounded-xl p-3 bg-slate-950/70 border border-yellow-500/30">
                    <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-amber-200"><s.i size={12} />{s.l}</div>
                    <div className={`font-mono text-lg sm:text-2xl font-bold mt-1 tabular-nums ${s.c || "text-yellow-100"}`}>{s.v}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {GAMES.filter((g) => g.id !== "lobby").map((g) => {
                const Icon = g.icon;
                const blurb = {
                  blackjack: "Six-deck shoe. Double, split, and beat the dealer to 21. Naturals pay 3:2.",
                  roulette: "Single-zero European wheel. Inside and outside bets, straight-ups pay 35:1.",
                  slots: "Five themed machines, each with its own bonus round: free spins, pick-a-prize, a treasure wheel, hold & spin, and cascades.",
                  craps: "Pass, Don't Pass, Come, Field, and Place bets across come-out and point phases.",
                  baccarat: "Eight-deck punto banco. Back Player, Banker or Tie, with pair side bets at 11:1.",
                  videopoker: "Jacks or Better on a full-pay 9/6 machine. Hold, draw, and chase the royal.",
                }[g.id];
                return (
                  <button key={g.id} type="button" onClick={() => go(g.id)}
                    className="group text-left rounded-2xl p-5 border border-yellow-500/20 bg-slate-900/80 hover:bg-[#064e3b]/70 hover:border-yellow-400/50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-yellow-300 to-amber-600 text-slate-950 flex items-center justify-center shadow"><Icon size={22} /></div>
                        <div className="font-serif text-xl tracking-wide text-yellow-100">{g.label}</div>
                      </div>
                      <ChevronRight className="text-yellow-400 group-hover:translate-x-1 transition" />
                    </div>
                    <p className="mt-3 text-sm text-amber-50">{blurb}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "blackjack" && <Blackjack wallet={walletWithBalance} chip={chip} setBusy={setBusy} />}
        {tab === "roulette" && <Roulette wallet={walletWithBalance} chip={chip} setBusy={setBusy} save={tables.roulette} setSave={tableSaveFor.roulette} />}
        {tab === "slots" && (
          <SlotsHall wallet={walletWithBalance} chip={chip} busy={busy} setBusy={setBusy}
            machine={slotMachine} setMachine={setSlotMachine} saves={slotSaves} saveFor={slotSaveFor} />
        )}
        {tab === "craps" && <Craps wallet={walletWithBalance} chip={chip} setBusy={setBusy} save={tables.craps} setSave={tableSaveFor.craps} />}
        {tab === "baccarat" && <Baccarat wallet={walletWithBalance} chip={chip} setBusy={setBusy} />}
        {tab === "videopoker" && <VideoPoker wallet={walletWithBalance} chip={chip} setBusy={setBusy} />}
      </main>

      {/* History drawer */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={() => setShowHistory(false)}>
          <div className="w-full max-w-md h-full bg-[#020617] border-l border-yellow-500/30 p-4 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="font-serif text-xl text-yellow-300 tracking-wider">Ledger</div>
              <button type="button" onClick={() => setShowHistory(false)} className="p-2 rounded-lg hover:bg-white/10" aria-label="Close"><X size={18} /></button>
            </div>
            {history.length === 0 ? (
              <div className="text-sm text-amber-50">No wagers yet. Pick a table and place a chip.</div>
            ) : (
              <table className="w-full text-xs">
                <thead className="text-amber-200 uppercase tracking-widest text-[10px]">
                  <tr><th className="text-left py-1">Game</th><th className="text-left">Time</th><th className="text-right">Wager</th><th className="text-right">Payout</th><th className="text-right">Net</th></tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {history.map((h, i) => (
                    <tr key={i} className="border-t border-white/5">
                      <td className="py-1.5 font-sans">{h.game}</td><td className="text-amber-50">{h.time}</td>
                      <td className="text-right">{fmt(h.wager)}</td><td className="text-right">{fmt(h.payout)}</td>
                      <td className={`text-right font-bold ${h.net > 0 ? "text-emerald-400" : h.net < 0 ? "text-red-400" : "text-slate-300"}`}>{h.net > 0 ? "+" : ""}{fmt(h.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

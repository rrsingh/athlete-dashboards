import { useEffect, useMemo, useRef, useState } from "react";
import { T, fmt, fmtDM, fmtDayShort, fmtPaceRaw, monthLong, monthShort } from "./i18n.js";
import { FOCUS, METRICS, RIDER, SCALES, WEEKS, loadOf, powerOf } from "./data.js";
import { REDUCED, mix, rgba, theme } from "./theme.js";
import { CountUp, ICON, Icon, Rows, Seg, WHead, useCanvasLoop, useTip, useTipApi } from "./ui.jsx";

const BARS = FOCUS.map((a) => ({ a, w: Math.floor(a.di / 7), wk: WEEKS.wk[Math.floor(a.di / 7)] }));
const TOTAL_KM = FOCUS.reduce((t, a) => t + a.distance_km, 0);
const LONGEST = [...FOCUS].sort((a, b) => b.distance_km - a.distance_km)[0] ?? null;
const tempo = (a) => (RIDER ? { k: T.speed, v: `${fmt(a.avg_speed_kmh, 1)} km/h` } : { k: T.pace, v: `${fmtPaceRaw(a.avg_pace_s_per_km)} /km` });
const GAP = 12;
// a drop-off sits between two bars: before the first run after the drop's last week
const DROP_AT = WEEKS.drops.map((d) => ({ d, idx: BARS.findIndex((b) => b.w > d.to) })).map((x) => ({ ...x, idx: x.idx < 0 ? BARS.length : x.idx }));
const LONG_STREAK = [...WEEKS.streaks].sort((a, b) => b.len - a.len)[0] ?? null;

function insights() {
  const out = [];
  const { best, drops, med, consistent, weekStart, weekEnd } = WEEKS;
  if (best) out.push(T.sBest(fmtDM(weekStart(best.from)), fmtDM(weekEnd(best.to)), fmt(best.km)));
  const worst = [...drops].sort((a, b) => b.len - a.len || a.km - b.km)[0];
  out.push(worst ? T.sDropI(worst.len, fmtDM(weekStart(worst.from)), fmtDM(weekEnd(worst.to)), fmt(worst.km / worst.len), fmt(med)) : T.sNoDrop(fmt(med)));
  if (consistent) out.push((RIDER ? T.sConsistentRide : T.sConsistent)(monthLong(consistent.y, consistent.m), fmt(consistent.days), fmt(consistent.km)));
  return out;
}

export function Soundwave({ i }) {
  const bind = useTip(), tip = useTipApi();
  const cv = useRef(null);
  const [mode, setMode] = useState("dist");
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false); // muted by default
  const [showIns, setShowIns] = useState(false);
  const S = useRef({ play: null, lit: -1, hover: -1, ac: null, sound: false, lay: null }).current;
  S.sound = sound;
  const vals = useMemo(() => BARS.map((b) => (mode === "dist" ? b.a.distance_km : loadOf(b.a) ?? 0)), [mode]);
  const vmax = useMemo(() => Math.max(1, ...vals), [vals]);
  const ins = useMemo(insights, []);

  const tone = (a) => {
    const ac = S.ac; if (!ac || !S.sound) return;
    const now = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.value = 196 * 2 ** (((RIDER ? SCALES[METRICS[0]].t(METRICS[0] === "power" ? powerOf(a) : a.avg_speed_kmh) : SCALES.pace.t(a.avg_pace_s_per_km)) ?? 0.5) * 2); // harder = higher
    const vol = 0.03 + 0.13 * Math.min(1, a.distance_km / 30); // longer = louder
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(vol, now + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    o.connect(g); g.connect(ac.destination); o.start(now); o.stop(now + 0.26);
  };
  const toggleSound = () => {
    if (!sound) { try { S.ac ??= new (window.AudioContext || window.webkitAudioContext)(); S.ac.resume?.(); } catch { return; } }
    setSound((s) => !s);
  };
  const togglePlay = () => {
    if (playing) { S.play = null; setPlaying(false); return; }
    S.play = { t0: performance.now() }; S.lit = -1; setShowIns(false); setPlaying(true);
  };
  useEffect(() => () => { S.ac?.close?.(); }, [S]);

  useCanvasLoop(cv, (ctx, W, H, el, now) => {
    const th = theme.cur, n = BARS.length, top = 18, cy = top + (H - top) / 2, amp = (H - top) / 2 - 2;
    const slot = Math.min(7, (W - DROP_AT.length * GAP) / Math.max(1, n)), bw = slot >= 2 ? slot - 1 : slot * 0.62;
    const total = n * slot + DROP_AT.length * GAP, x0 = (W - total) / 2;
    const xs = BARS.map((_, k) => x0 + k * slot + DROP_AT.filter((d) => d.idx <= k).length * GAP);
    S.lay = { xs, slot };
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = rgba(th.ink, 0.08); ctx.fillRect(x0, Math.round(cy), total, 1);

    let head = null;
    if (S.play) {
      const p = (now - S.play.t0) / 12000;
      if (p >= 1) { S.play = null; S.lit = -1; setPlaying(false); }
      else {
        head = x0 + p * total;
        let lit = -1; for (let k = 0; k < n; k++) if (xs[k] + bw / 2 <= head) lit = k;
        if (lit > S.lit) tone(BARS[lit].a);
        S.lit = lit;
      }
    }
    const grey = mix(th.ink, th.bg, 0.62);
    BARS.forEach((b, k) => {
      const grow = REDUCED ? 1 : Math.max(0, Math.min(1, (el - 500 - (k / n) * 900) / 450)), e = 1 - (1 - grow) ** 3;
      const h = Math.max(1, (vals[k] / vmax) * amp * e), streak = b.wk?.streak;
      const on = head == null || k <= S.lit, hot = k === S.hover || (head != null && k === S.lit);
      const col = streak ? (hot ? mix(th.a2, [255, 255, 255], 0.35) : th.a2) : hot ? th.ink : grey;
      if (streak && on) { ctx.fillStyle = rgba(th.a2, 0.16); ctx.fillRect(xs[k] - 1.5, cy - h - 2, bw + 3, h * 2 + 4); }
      ctx.fillStyle = rgba(col, on ? 1 : 0.22);
      ctx.fillRect(xs[k], cy - h, bw, h * 2);
    });

    // labels: the longest "pulled through" block, and every drop-off gap
    ctx.font = "500 10px Inter, ui-sans-serif, system-ui, sans-serif"; ctx.textBaseline = "alphabetic";
    if (LONG_STREAK && head == null) {
      const ks = BARS.map((b, k) => (b.w >= LONG_STREAK.from && b.w <= LONG_STREAK.to ? k : -1)).filter((k) => k >= 0);
      if (ks.length) {
        const a = xs[ks[0]], b = xs[ks.at(-1)] + bw;
        ctx.fillStyle = rgba(th.a2, 0.7); ctx.fillRect(a, 12, b - a, 1); ctx.fillRect(a, 12, 1, 4); ctx.fillRect(b - 1, 12, 1, 4);
        const tw = ctx.measureText(T.sStreak).width;
        ctx.fillStyle = rgba(th.ink, 0.62); ctx.fillText(T.sStreak, Math.max(0, Math.min(W - tw, (a + b) / 2 - tw / 2)), 9);
      }
    }
    for (const d of DROP_AT) {
      const x = x0 + d.idx * slot + DROP_AT.filter((o) => o.idx < d.idx).length * GAP + GAP / 2 - 0.5;
      ctx.strokeStyle = rgba(th.a3, 0.7); ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, H); ctx.stroke(); ctx.setLineDash([]);
      const tw = ctx.measureText(T.sDrop).width;
      ctx.fillStyle = rgba(th.ink, 0.62); ctx.fillText(T.sDrop, Math.max(0, Math.min(W - tw, x - tw / 2)), 9);
    }
    if (head != null) {
      ctx.fillStyle = rgba(th.a1, 0.95); ctx.fillRect(head, top - 4, 1.5, H - top + 4);
      const cur = BARS[Math.max(0, S.lit)].a, lbl = `${monthShort(+cur.date.slice(0, 4), +cur.date.slice(5, 7) - 1)} ${cur.date.slice(0, 4)}`;
      const tw = ctx.measureText(lbl).width;
      ctx.fillStyle = rgba(th.ink, 0.9); ctx.fillText(lbl, head + 6 + tw > W ? head - 6 - tw : head + 6, 9);
    }
  });

  const onMove = (e) => {
    const L = S.lay; if (!L) return;
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left;
    let k = -1, bd = 9; L.xs.forEach((x, j) => { const d = Math.abs(x + L.slot / 2 - px); if (d < bd) { bd = d; k = j; } });
    S.hover = k;
    if (k < 0) { tip.hide(); return; }
    const b = BARS[k], a = b.a, l = loadOf(a);
    tip.show(<Rows title={`${a.name ?? T.sport[a.sport]} · ${fmtDayShort(a.date)}`} rows={[
      { k: T.distance, v: `${fmt(a.distance_km, 1)} km` }, tempo(a),
      powerOf(a) != null && { k: T.power, v: `${fmt(powerOf(a))} W` },
      a.avg_hr != null && { k: T.hr, v: `${fmt(a.avg_hr)} bpm` }, l != null && { k: T.load, v: fmt(l) },
    ]} foot={b.wk ? `${T.sWeek}: ${fmt(b.wk.km)} km · ${T.sMedian} ${fmt(WEEKS.med)} km${b.wk.streak ? ` · ${T.sStreak}` : b.wk.drop ? ` · ${T.sDrop}` : ""}` : null} />, e.clientX, e.clientY);
  };
  const onLeave = () => { S.hover = -1; tip.hide(); };

  return (
    <section className="glass lift enter widget soundwave" style={{ "--i": i }}>
      <WHead icon="wave" title={T.sTitle}>
        <Seg small value={mode} onChange={setMode} options={[{ k: "dist", label: T.sDist }, { k: "load", label: T.sLoad }]} tip={() => T.sToggleTip} />
        <button type="button" className="icon-btn" aria-label={sound ? T.sMute : T.sSound} aria-pressed={sound} onClick={toggleSound} {...bind(sound ? T.sMute : T.sSound)}><Icon d={sound ? ICON.vol : ICON.mute} plain /></button>
        <button type="button" className="icon-btn play" aria-label={playing ? T.sPause : T.sPlay} onClick={togglePlay} {...bind(playing ? T.sPause : T.sPlay)}><Icon d={playing ? ICON.pause : ICON.play} plain /></button>
      </WHead>
      <div className="sw-top">
        <span className="sw-km"><CountUp value={TOTAL_KM} delay={700} className="num" /><span className="u">km</span></span>
        <span className="sw-sub">{RIDER ? T.sSubRide : T.sSub}</span>
      </div>
      <div className="sw-stage">
        <canvas ref={cv} className="sw-canvas" onMouseMove={onMove} onMouseLeave={onLeave} aria-label={T.sTitle} />
        {showIns && (
          <div className="sw-ins">
            {ins.map((t, k) => <div key={k} className="sw-in num" style={{ "--k": k }}><Icon d={ICON.spark} /><span>{t}</span></div>)}
          </div>
        )}
      </div>
      <div className="sw-foot num">
        <div><span className="l">{RIDER ? T.sRides : T.sRuns}</span><b>{fmt(FOCUS.length)}</b></div>
        <button type="button" className={"btn sm" + (showIns ? " on" : "")} onClick={() => setShowIns((v) => !v)} {...bind(T.sInsTip)}>{T.sInsights}</button>
        <div className="r" tabIndex={0} {...(LONGEST ? bind(<Rows title={`${LONGEST.name ?? T.sport[LONGEST.sport]} · ${fmtDayShort(LONGEST.date)}`} rows={[{ k: T.distance, v: `${fmt(LONGEST.distance_km, 2)} km` }, tempo(LONGEST)]} />) : {})}>
          <span className="l">{RIDER ? T.sLongestRide : T.sLongest}</span><b>{LONGEST ? `${fmt(LONGEST.distance_km, 1)} km` : "–"}</b>
        </div>
      </div>
    </section>
  );
}

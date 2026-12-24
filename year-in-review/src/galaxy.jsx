import { useRef, useState } from "react";
import { T, fmt, fmtDayShort, fmtPaceRaw, monthShort } from "./i18n.js";
import { ACTS, BUSIEST, FLAGS, METRICS, MONTHS, N_DAYS, RIDER, SCALES, STARS, powerOf, rng } from "./data.js";
import { REDUCED, mix, ramp, rgba, theme } from "./theme.js";
import { ICON, Icon, Seg, useCanvasLoop, useTip } from "./ui.jsx";

const TAU = Math.PI * 2;
const DUST = (() => { const r = rng(7); return Array.from({ length: 400 }, () => ({ x: r(), y: r(), s: 0.5 + r() * 1.1, ph: r() * TAU, sp: 0.35 + r() * 1.3, a: 0.12 + r() * 0.4, z: 0.2 + r() * 0.5 })); })();

const legendEnds = (m) => {
  const s = SCALES[m];
  if (s.lo == null) return ["–", "–"];
  if (m === "pace") return [fmtPaceRaw(s.hi), `${fmtPaceRaw(s.lo)} /km`];
  if (m === "power") return [fmt(s.lo), `${fmt(s.hi)} W`];
  if (m === "speed") return [fmt(s.lo, 1), `${fmt(s.hi, 1)} km/h`];
  if (m === "hr") return [fmt(s.lo), `${fmt(s.hi)} bpm`];
  if (m === "dist") return [fmt(s.lo), `${fmt(s.hi)} km`];
  return [fmt(s.lo), `${fmt(s.hi)} m`];
};

export function Galaxy({ photo, i }) {
  const bind = useTip();
  const cv = useRef(null);
  const [metric, setMetric] = useState(METRICS[0]);
  const [hov, setHov] = useState(null); // { i, ax, ay, right, up }
  const S = useRef({ mx: 0, my: 0, tx: 0, ty: 0, hov: -1, anchor: null, W: 0, H: 0, neb: null, nebKey: "" }).current;

  // k thins the stars out on narrow canvases so 224 of them never merge into one blob
  const geom = (W, H) => ({ pad: Math.max(26, W * 0.03), cy: H * (W < 700 ? 0.62 : 0.56), band: Math.max(36, Math.min(H * 0.27, (H - 150) / 2)), k: Math.max(0.4, Math.min(1, W / 1300)) });
  const posOf = (st, W, H, g = geom(W, H)) => [g.pad + st.xN * (W - 2 * g.pad) + S.mx * 14 * st.z, g.cy + st.yN * g.band + S.my * 9 * st.z];

  useCanvasLoop(cv, (ctx, W, H, el) => {
    S.W = W; S.H = H;
    S.mx += (S.tx - S.mx) * 0.06; S.my += (S.ty - S.my) * 0.06;
    const th = theme.cur, g = geom(W, H), time = REDUCED ? 0 : el / 1000;
    ctx.clearRect(0, 0, W, H);

    // nebula: soft additive glow per star (dense periods add up) + a wide glow behind the busiest month
    const key = `${W | 0}x${H | 0}|${theme.ver}|${metric}`;
    if (S.nebKey !== key) {
      const c = S.neb ?? (S.neb = document.createElement("canvas"));
      c.width = Math.max(1, W | 0); c.height = Math.max(1, H | 0);
      const n = c.getContext("2d");
      n.clearRect(0, 0, c.width, c.height);
      n.globalCompositeOperation = "lighter";
      if (BUSIEST && BUSIEST.n) {
        const bx = g.pad + ((BUSIEST.start + BUSIEST.end) / 2 / N_DAYS) * (W - 2 * g.pad), br = Math.max(H * 0.75, 180);
        const gr = n.createRadialGradient(bx, g.cy, 0, bx, g.cy, br);
        gr.addColorStop(0, rgba(th.a2, 0.2)); gr.addColorStop(0.5, rgba(th.a3, 0.07)); gr.addColorStop(1, rgba(th.a3, 0));
        n.fillStyle = gr; n.fillRect(bx - br, g.cy - br, br * 2, br * 2);
      }
      for (const st of STARS) {
        const x = g.pad + st.xN * (W - 2 * g.pad), y = g.cy + st.yN * g.band, r = (22 + st.r * 7) * Math.max(0.55, g.k);
        const col = st.m[metric] == null ? mix(th.ink, th.bg, 0.5) : ramp(st.m[metric]);
        const gr = n.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, rgba(col, (0.03 + 0.06 * st.glow) * g.k)); gr.addColorStop(1, rgba(col, 0));
        n.fillStyle = gr; n.beginPath(); n.arc(x, y, r, 0, TAU); n.fill();
      }
      S.nebKey = key;
    }
    const intro = REDUCED ? 1 : Math.min(1, el / 2400);
    ctx.globalAlpha = intro;
    ctx.drawImage(S.neb, S.mx * 6, S.my * 4, W, H);

    // dust
    ctx.fillStyle = rgba(th.ink, 1);
    for (const d of DUST) {
      ctx.globalAlpha = d.a * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * d.sp + d.ph))) * intro;
      ctx.fillRect(d.x * W + S.mx * 10 * d.z, d.y * H + S.my * 6 * d.z, d.s, d.s);
    }
    ctx.globalAlpha = 1;

    // month labels
    ctx.font = "500 11px Inter, ui-sans-serif, system-ui, sans-serif"; ctx.textBaseline = "alphabetic";
    let lastX = -99;
    for (const mo of MONTHS) {
      const x = g.pad + (mo.start / N_DAYS) * (W - 2 * g.pad);
      ctx.fillStyle = rgba(th.ink, 0.1); ctx.fillRect(Math.round(x), H - 30, 1, 20);
      if (x - lastX < 44 || x > W - 40) continue;
      ctx.fillStyle = rgba(th.ink, 0.42);
      ctx.fillText(mo.m === 0 || mo === MONTHS[0] ? `${monthShort(mo.y, mo.m)} ${String(mo.y).slice(2)}` : monthShort(mo.y, mo.m), x + 6, H - 13);
      lastX = x;
    }

    // stars: glow pass (additive), then cores. They fade in chronologically over 2 s.
    const P = STARS.map((st) => posOf(st, W, H, g));
    const ap = (st) => (REDUCED ? 1 : Math.max(0, Math.min(1, (el - 350 - st.xN * 2000) / 450)));
    ctx.globalCompositeOperation = "lighter";
    STARS.forEach((st, k) => {
      const a = ap(st); if (a <= 0) return;
      const t = st.m[metric], [x, y] = P[k];
      const col = t == null ? th.ink : ramp(t), tw = 0.9 + 0.1 * Math.sin(time * 1.3 + st.tw);
      const gr = st.r * g.k * (2.4 + 3.2 * st.glow) + 2, gg = ctx.createRadialGradient(x, y, 0, x, y, gr);
      gg.addColorStop(0, rgba(col, (t == null ? 0.07 : 0.2 + 0.5 * st.glow) * a * tw * (0.35 + 0.65 * g.k))); gg.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, gr, 0, TAU); ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over";
    STARS.forEach((st, k) => {
      const a = ap(st); if (a <= 0) return;
      const t = st.m[metric], [x, y] = P[k];
      ctx.fillStyle = t == null ? rgba(th.ink, 0.26 * a) : rgba(mix(ramp(t), [255, 255, 255], 0.18 + 0.4 * st.glow), (0.62 + 0.38 * st.glow) * a);
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, st.r * g.k) * (0.85 + 0.15 * a), 0, TAU); ctx.fill();
    });

    // hovered star: ring + thin leader line to the tooltip
    if (S.hov >= 0 && S.anchor) {
      const st = STARS[S.hov], [x, y] = P[S.hov], { ax, ay } = S.anchor;
      const dx = ax - x, dy = ay - y, len = Math.hypot(dx, dy) || 1, r0 = st.r * g.k + 5;
      ctx.strokeStyle = rgba(th.ink, 0.9); ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.arc(x, y, r0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(th.ink, 0.5); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + (dx / len) * r0, y + (dy / len) * r0); ctx.lineTo(ax, ay); ctx.stroke();
    }
  });

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), W = S.W, H = S.H;
    if (!W) return;
    const px = e.clientX - r.left, py = e.clientY - r.top;
    S.tx = (px / W - 0.5) * -2; S.ty = (py / H - 0.5) * -2;
    const g = geom(W, H);
    let best = -1, bd = Infinity;
    STARS.forEach((st, k) => { const [x, y] = posOf(st, W, H, g), d = Math.hypot(x - px, y - py) - st.r * g.k; if (d < bd) { bd = d; best = k; } });
    if (bd > 12) best = -1;
    if (best === S.hov) return;
    S.hov = best;
    if (best < 0) { S.anchor = null; setHov(null); return; }
    const [x, y] = posOf(STARS[best], W, H, g);
    const right = x > W * 0.6, up = y > 150;
    const ax = x + (right ? -38 : 38), ay = y + (up ? -30 : 30);
    S.anchor = { ax, ay };
    setHov({ i: best, ax, ay, right, up });
  };
  const onLeave = () => { S.tx = 0; S.ty = 0; S.hov = -1; S.anchor = null; setHov(null); };

  const st = hov ? STARS[hov.i] : null, a = st?.a;
  const ends = legendEnds(metric);
  return (
    <section className={"glass enter hero galaxy" + (photo ? " has-photo" : "")} style={{ "--i": i }}>
      {photo && (
        <div className="g-photo" key={photo.url}>
          <img src={photo.url} alt="" style={{ objectPosition: `${photo.fx * 100}% ${photo.fy * 100}%`, transformOrigin: `${photo.fx * 100}% ${photo.fy * 100}%` }} />
        </div>
      )}
      {photo && <div className="g-shade" />}
      <canvas ref={cv} className="g-canvas" onPointerMove={onMove} onPointerLeave={onLeave} onPointerDown={onMove} aria-label={RIDER ? T.gTitleRide : T.gTitle} />
      <div className="g-head">
        <span className="w-ico"><Icon d={ICON.star} /></span>
        <div>
          <div className="g-title">{RIDER ? T.gTitleRide : T.gTitle}</div>
          <div className="g-sub num">{T.gSub(fmt(ACTS.length))}</div>
        </div>
      </div>
      <div className="g-ctl">
        <Seg value={metric} onChange={setMetric} options={METRICS.map((k) => ({ k, label: T.gMetric[k] }))} tip={(o) => T.gPillTip(o.label)} />
        <div className="g-legend num" tabIndex={0} {...bind(<><h4>{T.gColor}: {T.gMetric[metric]}</h4><div>{T.gLegendTip}</div></>)}>
          <span className="g-pill"><i />{T.gColor}: {T.gMetric[metric]}</span>
          <span>{T.gEasy} {ends[0]}</span><span className="g-bar" /><span>{ends[1]} {T.gHard}</span>
        </div>
      </div>
      {hov && a && (
        <div className="g-tip num" style={{
          [hov.right ? "right" : "left"]: hov.right ? S.W - hov.ax : hov.ax,
          [hov.up ? "bottom" : "top"]: hov.up ? S.H - hov.ay : hov.ay,
        }}>
          <div className="g-tip-name">{a.name ?? T.sport[a.sport]}<span>{T.sport[a.sport]}</span></div>
          <div className="g-tip-line">
            {[fmtDayShort(a.date),
              a.distance_km != null && `${fmt(a.distance_km, 1)} km`,
              a.avg_pace_s_per_km != null ? `${fmtPaceRaw(a.avg_pace_s_per_km)} /km` : a.avg_speed_kmh != null ? `${fmt(a.avg_speed_kmh, 1)} km/h` : a.distance_km == null && a.moving_time_s != null ? `${fmt(a.moving_time_s / 60)} min` : null,
              powerOf(a) != null && `${fmt(powerOf(a))} W`,
              a.avg_hr != null && `${fmt(a.avg_hr)} bpm`,
              metric === "elev" && a.elevation_m != null && `${fmt(a.elevation_m)} m`,
            ].filter(Boolean).join(" · ")}
          </div>
          {(FLAGS.get(a.id) || st.m[metric] == null) && (
            <div className="g-flags">
              {(FLAGS.get(a.id) ?? []).map((f) => <span key={f} className={"g-flag" + (f === "fHighHr" ? " warn" : "")}>{T[f]}</span>)}
              {st.m[metric] == null && <span className="g-flag mute">{T.gNoMetric(T.gMetric[metric])}</span>}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

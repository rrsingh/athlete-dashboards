/* global META */
import { useEffect, useRef, useState } from "react";
import { T, fmt, fmtDate } from "./i18n.js";
import { METRICS, RIDER, ACTS, STARS, rng } from "./data.js";
import { DEFAULT, hex, mix, ramp, rgba, setTheme, theme } from "./theme.js";
import { ICON, Icon, WHead, useTip } from "./ui.jsx";

// ---------- colour maths ----------
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const toHsl = ([r, g, b]) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const fromHsl = ([h, s, l]) => {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
};
const chroma = (c) => { const [, s, l] = toHsl(c); return s * (1 - Math.abs(2 * l - 1)); };
const hueDist = (a, b) => { const d = Math.abs(toHsl(a)[0] - toHsl(b)[0]); return Math.min(d, 360 - d); };
// lighten until the colour reaches the contrast ratio against the background (WCAG)
const lift = (c, bg, ratio) => { let [h, s, l] = toHsl(c), out = c, n = 0; while (contrast(out, bg) < ratio && n++ < 60) { l = Math.min(0.97, l + 0.02); out = fromHsl([h, s, l]); } return out; };

function kmeans(px, k = 5) {
  const r = rng(42), cen = [px[Math.floor(r() * px.length)]];
  while (cen.length < k) { // k-means++ seeding
    const d = px.map((p) => Math.min(...cen.map((c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2)));
    let t = r() * d.reduce((a, b) => a + b, 0), i = 0;
    while (i < d.length - 1 && (t -= d[i]) > 0) i++;
    cen.push(px[i]);
  }
  let out = cen.map((c) => ({ c: [...c], n: 0 }));
  for (let it = 0; it < 14; it++) {
    const sum = out.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      let b = 0, bd = Infinity;
      for (let j = 0; j < k; j++) { const c = out[j].c, d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; b = j; } }
      const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
    }
    out = out.map((o, j) => (sum[j][3] ? { c: [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]], n: sum[j][3] } : o));
  }
  return out;
}

function analyse(img) {
  const S = 72, sc = S / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.max(8, Math.round(img.naturalWidth * sc)), h = Math.max(8, Math.round(img.naturalHeight * sc));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true }); ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data, px = [], L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const p = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; px.push(p); L[i] = lum(p); }

  // palette: background = darkest, accent = most saturated, text = highest contrast
  const cl = kmeans(px, 5);
  const dark = [...cl].sort((a, b) => lum(a.c) - lum(b.c))[0];
  let bg = dark.c;
  while (lum(bg) > 0.012) bg = bg.map((v) => v * 0.9); // darken until AA holds for text and accents
  const rest = cl.filter((x) => x !== dark), byChroma = [...rest].sort((a, b) => chroma(b.c) - chroma(a.c));
  const accent = lift(byChroma[0].c, bg, 4.5);
  const second = lift((byChroma.slice(1).find((x) => hueDist(x.c, byChroma[0].c) >= 25) ?? byChroma[1]).c, bg, 3.2);
  const text = lift(mix([...rest].sort((a, b) => contrast(b.c, bg) - contrast(a.c, bg))[0].c, [255, 255, 255], 0.6), bg, 12);
  const light = lift(mix(accent, text, 0.5), bg, 7);

  // focal point: brightest + most detailed region
  const score = new Float32Array(w * h); let mxL = 0, mxD = 0;
  const det = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; det[i] = Math.abs(L[i + 1] - L[i - 1]) + Math.abs(L[i + w] - L[i - w]); mxD = Math.max(mxD, det[i]); mxL = Math.max(mxL, L[i]); }
  for (let i = 0; i < w * h; i++) score[i] = 0.45 * (L[i] / (mxL || 1)) + 0.55 * (det[i] / (mxD || 1));
  const R = Math.max(2, Math.round(Math.min(w, h) / 8)); let best = -1, bx = w / 2, by = h / 2;
  for (let y = R; y < h - R; y += 2) for (let x = R; x < w - R; x += 2) {
    let s = 0; for (let yy = -R; yy <= R; yy += 2) for (let xx = -R; xx <= R; xx += 2) s += score[(y + yy) * w + x + xx];
    if (s > best) { best = s; bx = x; by = y; }
  }
  return { theme: { bg, a1: light, a2: accent, a3: second, ink: text, tint: 1 }, swatches: [bg, accent, second, text, light], fx: bx / w, fy: by / h };
}

async function loadImage(file) {
  const url = URL.createObjectURL(file), img = new Image();
  img.src = url;
  try { await img.decode(); } catch { URL.revokeObjectURL(url); throw new Error("decode"); }
  if (!img.naturalWidth) { URL.revokeObjectURL(url); throw new Error("decode"); }
  return { img, url };
}

// ---------- poster: 9:16 PNG, drawn in the browser ----------
function drawPoster(photo, sum) {
  const W = 1080, H = 1920, th = theme.cur, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"), font = (w, s) => `${w} ${s}px Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  x.fillStyle = rgba(th.bg); x.fillRect(0, 0, W, H);
  if (photo) {
    const iw = photo.img.naturalWidth, ih = photo.img.naturalHeight, s = Math.max(W / iw, H / ih), dw = iw * s, dh = ih * s;
    x.drawImage(photo.img, Math.min(0, Math.max(W - dw, W / 2 - photo.fx * dw)), Math.min(0, Math.max(H - dh, H * 0.38 - photo.fy * dh)), dw, dh);
  } else {
    for (const [cx, cy, col] of [[W * 0.2, H * 0.12, th.a1], [W * 0.9, H * 0.45, th.a2], [W * 0.3, H * 0.95, th.a3]]) {
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, 900); g.addColorStop(0, rgba(col, 0.22)); g.addColorStop(1, rgba(col, 0));
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    }
  }
  let g = x.createLinearGradient(0, H * 0.3, 0, H); g.addColorStop(0, rgba(th.bg, 0)); g.addColorStop(0.55, rgba(th.bg, 0.78)); g.addColorStop(1, rgba(th.bg, 0.97));
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  g = x.createLinearGradient(0, 0, W * 0.7, 0); g.addColorStop(0, rgba(th.bg, 0.5)); g.addColorStop(1, rgba(th.bg, 0));
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // the galaxy band, same star positions as the dashboard
  const cy = H * 0.6;
  x.globalCompositeOperation = "lighter";
  for (const st of STARS) {
    const px = 70 + st.xN * (W - 140), py = cy + st.yN * 190, col = st.m[METRICS[0]] == null ? mix(th.ink, th.bg, 0.4) : ramp(st.m[METRICS[0]]), r = st.r * (2.4 + 3 * st.glow);
    const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, rgba(col, 0.1 + 0.26 * st.glow)); gr.addColorStop(1, rgba(col, 0));
    x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  x.globalCompositeOperation = "source-over";
  for (const st of STARS) {
    const px = 70 + st.xN * (W - 140), py = cy + st.yN * 190;
    x.fillStyle = st.m[METRICS[0]] == null ? rgba(th.ink, 0.3) : rgba(mix(ramp(st.m[METRICS[0]]), [255, 255, 255], 0.2 + 0.4 * st.glow), 0.9);
    x.beginPath(); x.arc(px, py, st.r * 0.95, 0, 7); x.fill();
  }
  // total km + name
  const km = fmt(sum.km), L = 70;
  x.textBaseline = "alphabetic"; x.font = font(700, 250);
  const kw = x.measureText(km).width; g = x.createLinearGradient(L, 0, L + kw, 0); g.addColorStop(0, rgba(th.a1)); g.addColorStop(0.55, rgba(th.a2)); g.addColorStop(1, rgba(th.a3));
  x.shadowColor = rgba(th.a2, 0.45); x.shadowBlur = 60; x.fillStyle = g; x.fillText(km, L - 8, 1600); x.shadowBlur = 0;
  x.font = font(500, 72); x.fillStyle = rgba(th.ink, 0.6); x.fillText("km", L + kw + 14, 1600);
  x.font = font(650, 84); x.fillStyle = rgba(th.ink, 0.96); x.fillText(META.first_name, L, 1722);
  x.font = font(450, 36); x.fillStyle = rgba(th.ink, 0.62);
  x.fillText(`${fmt(sum.n)} ${T.acts} · ${fmt(sum.sec / 3600)} h`, L, 1790);
  x.fillText(`${fmtDate(META.from)} – ${fmtDate(META.to)}`, L, 1840);
  return c;
}

export function Cinema({ open, onClose, photo, setPhoto, sum }) {
  const bind = useTip();
  const input = useRef(null);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const key = (e) => e.key === "Escape" && onClose();
    const down = (e) => { if (!box.current?.contains(e.target) && !e.target.closest?.(".cin-btn")) onClose(); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", down);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", down); };
  }, [open, onClose]);
  const [state, setState] = useState("idle"); // idle | working | error
  const [over, setOver] = useState(false);

  const take = async (file) => {
    if (!file) return;
    setState("working");
    try {
      const { img, url } = await loadImage(file);
      const a = analyse(img);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ url, img, fx: a.fx, fy: a.fy, swatches: a.swatches });
      setTheme(a.theme, 800);
      setState("idle");
    } catch { setState("error"); }
  };
  const reset = () => { if (photo) URL.revokeObjectURL(photo.url); setPhoto(null); setTheme(DEFAULT, 800); setState("idle"); };
  const poster = () => {
    drawPoster(photo, sum).toBlob((b) => {
      if (!b) return;
      const u = URL.createObjectURL(b), a = document.createElement("a");
      a.href = u; a.download = "training-poster.png"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
    }, "image/png");
  };
  const sw = photo?.swatches ?? [DEFAULT.bg, DEFAULT.a2, DEFAULT.a3, DEFAULT.ink, DEFAULT.a1];

  return (
    <section ref={box} className={"glass cinema cin-pop" + (open ? " open" : "")} role="dialog" aria-label={T.cTitle} aria-hidden={!open}>
      <WHead icon="film" title={T.cTitle}>
        {photo && <button type="button" className="btn sm pill" onClick={reset} {...bind(T.cResetTip)}><Icon d={ICON.reset} plain />{T.cReset}</button>}
        <button type="button" className="icon-btn" onClick={onClose} aria-label={T.cClose}><Icon d={ICON.x} plain /></button>
      </WHead>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif" hidden
        onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
      <button type="button" className={"cin-drop" + (over ? " over" : "") + (photo ? " has" : "")} onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }} {...bind(RIDER ? T.cPickTip.replace("Run", "Ride") : T.cPickTip)}>
        {photo && <img src={photo.url} alt="" style={{ objectPosition: `${photo.fx * 100}% ${photo.fy * 100}%` }} />}
        <span className="cin-cta">
          <Icon d={ICON.image} />
          <b>{state === "working" ? T.cWorking : photo ? T.cOther : T.cPick}</b>
          <small>{state === "error" ? T.cErr : T.cHint}</small>
        </span>
      </button>
      <div className="cin-pal">
        <span className="l">{photo ? T.cPalette : T.cDefault}</span>
        <div className="sw">
          {sw.map((c, k) => (
            <i key={k} tabIndex={0} style={{ background: rgba(c) }} {...bind(<><h4>{T.cRoles[k]}</h4><div className="row"><span>Hex</span><b className="num">{hex(c)}</b></div>
              {k > 0 && <div className="row"><span>{T.cContrast}</span><b className="num">{fmt(contrast(c, sw[0]), 1)} : 1</b></div>}</>)} />
          ))}
        </div>
      </div>
      <button type="button" className="btn primary" onClick={poster} {...bind(T.cPosterTip)}><Icon d={ICON.down} plain />{T.cPoster} · 9:16</button>
    </section>
  );
}
export const N_ACTS = ACTS.length;

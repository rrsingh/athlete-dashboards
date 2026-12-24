import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fmt } from "./i18n.js";
import { REDUCED } from "./theme.js";

// ---------- tooltip (one floating glass card, follows the pointer) ----------
const TipCtx = createContext(null);
export function TipProvider({ children }) {
  const [tip, setTip] = useState(null); // { content, x, y }
  const [shown, setShown] = useState(null);
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: -999, top: -999 });
  useEffect(() => { if (tip) setShown(tip.content); }, [tip]);
  useLayoutEffect(() => {
    if (!tip || !ref.current) return;
    const { offsetWidth: w, offsetHeight: h } = ref.current;
    let left = tip.x + 16, top = tip.y + 18;
    if (left + w > innerWidth - 12) left = tip.x - w - 16;
    if (top + h > innerHeight - 12) top = tip.y - h - 14;
    setPos({ left: Math.max(12, left), top: Math.max(12, top) });
  }, [tip, shown]);
  const api = useMemo(() => {
    const show = (content, x, y) => setTip({ content, x, y });
    const hide = () => setTip(null);
    const bind = (content) => ({
      onMouseEnter: (e) => show(content, e.clientX, e.clientY),
      onMouseMove: (e) => show(content, e.clientX, e.clientY),
      onMouseLeave: hide,
      onFocus: (e) => { const r = e.currentTarget.getBoundingClientRect(); show(content, r.left + r.width / 2 - 16, r.bottom - 8); },
      onBlur: hide,
    });
    return { show, hide, bind };
  }, []);
  return (
    <TipCtx.Provider value={api}>
      {children}
      <div ref={ref} role="tooltip" className={"tip" + (tip ? " on" : "")} style={pos}>{shown}</div>
    </TipCtx.Provider>
  );
}
export const useTip = () => useContext(TipCtx).bind;
export const useTipApi = () => useContext(TipCtx);

export function Rows({ title, rows, foot }) {
  const max = Math.max(...rows.map((r) => r.share ?? 0), 0);
  return (
    <>
      {title && <h4>{title}</h4>}
      {rows.filter(Boolean).map((r) => (
        <div className="row" key={r.k}>
          <span>{r.k}</span><b className="num">{r.v}</b>
          {r.share != null && max > 0 && <span className="bar"><i style={{ width: `${(r.share / max) * 100}%` }} /></span>}
        </div>
      ))}
      {foot && <div className="foot num">{foot}</div>}
    </>
  );
}

// ---------- count-up number ----------
export function CountUp({ value, decimals = 0, delay = 0, className = "v num" }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (value == null) return;
    if (REDUCED) { setV(value); return; }
    let raf, t0;
    const step = (t) => {
      t0 ??= t;
      const p = Math.min(1, (t - t0) / 1200);
      setV(value * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    const to = setTimeout(() => { raf = requestAnimationFrame(step); }, delay);
    return () => { clearTimeout(to); cancelAnimationFrame(raf); };
  }, [value, decimals, delay]);
  return <span className={className}>{value == null ? "–" : fmt(v, decimals)}</span>;
}

// ---------- icons (inline, accent gradient stroke) ----------
export const Icon = ({ d, plain }) => (
  <svg className="ico" viewBox="0 0 24 24" fill="none" stroke={plain ? "currentColor" : "url(#ag)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((p, i) => <path key={i} d={p} />)}
  </svg>
);
export const ICON = {
  route: ["M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z", "M18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z", "M8 17h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16"],
  pulse: ["M3 12h4l2.5-7 5 14 2.5-7h4"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 7v5l3 2"],
  flag: ["M5 21V4", "M5 4h11l-2 4 2 4H5"],
  cal: ["M7 3v3", "M17 3v3", "M4 9h16", "M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"],
  star: ["M12 3l2.3 5.6 6 .5-4.6 3.9 1.4 5.9L12 15.8 6.9 18.9l1.4-5.9L3.7 9.1l6-.5L12 3Z"],
  ghost: ["M5 21V10a7 7 0 0 1 14 0v11l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2L5 21Z", "M9.5 10.5v.5", "M14.5 10.5v.5"],
  wave: ["M3 12v0", "M6.5 9v6", "M10 5v14", "M13.5 8v8", "M17 3v18", "M20.5 10v4"],
  film: ["M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z", "M8 5v14", "M16 5v14", "M3 10h5", "M3 14h5", "M16 10h5", "M16 14h5"],
  play: ["M7 4.5v15l12-7.5L7 4.5Z"],
  pause: ["M8 5v14", "M16 5v14"],
  vol: ["M4 9.5h3l5-4v13l-5-4H4v-5Z", "M16 9a4 4 0 0 1 0 6", "M18.5 6.5a7.5 7.5 0 0 1 0 11"],
  mute: ["M4 9.5h3l5-4v13l-5-4H4v-5Z", "M16.5 9.5l5 5", "M21.5 9.5l-5 5"],
  info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 11v5", "M12 7.6v.1"],
  image: ["M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", "M3 16l5-5 4 4 3-3 6 6", "M15.5 8.5v.1"],
  down: ["M12 4v11", "M7 11l5 5 5-5", "M5 20h14"],
  reset: ["M4 12a8 8 0 1 0 2.6-5.9", "M4 4v4.5h4.5"],
  spark: ["M12 3v4", "M12 17v4", "M3 12h4", "M17 12h4", "M6 6l2.5 2.5", "M15.5 15.5L18 18", "M18 6l-2.5 2.5", "M8.5 15.5L6 18"],
  x: ["M6 6l12 12", "M18 6L6 18"],
};

// ---------- canvas with a DPR-aware render loop ----------
export function useCanvasLoop(ref, draw) {
  const fn = useRef(draw); fn.current = draw;
  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1, raf = 0, alive = true;
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
    };
    const ro = new ResizeObserver(size); ro.observe(cv); size();
    const t0 = performance.now();
    const tick = (t) => {
      if (!alive) return;
      if (W > 0 && H > 0) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); fn.current(ctx, W, H, t - t0, t); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); };
  }, [ref]);
}

// segmented pill toggle
export function Seg({ value, onChange, options, tip, small }) {
  const bind = useTip();
  return (
    <div className={"seg" + (small ? " sm" : "")} role="tablist">
      {options.map((o) => (
        <button key={o.k} type="button" role="tab" aria-selected={value === o.k} className={value === o.k ? "on" : ""}
          onClick={() => onChange(o.k)} {...(tip ? bind(tip(o)) : {})}>{o.label}</button>
      ))}
    </div>
  );
}

export function WHead({ icon, title, sub, children }) {
  return (
    <div className="w-head">
      <span className="w-ico"><Icon d={ICON[icon]} /></span>
      <span className="w-title">{title}</span>
      {sub && <span className="w-sub">{sub}</span>}
      <span className="w-ctl">{children}</span>
    </div>
  );
}
export const useCb = useCallback;

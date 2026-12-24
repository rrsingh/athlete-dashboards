import { useEffect, useRef, useState } from "react";
import { T, fmt, fmtDM, fmtDate, fmtDayShort, fmtSigned } from "./i18n.js";
import { MAX_HR, PMC, THRESHOLD_HR, isoOfDay } from "./data.js";
import { ICON, Icon, WHead, useTip } from "./ui.jsx";

const { ctl, atl, tsb, load, from, vis } = PMC;
const LEFT = 30, RIGHT = 6, TOP = 6, GAP = 30, AXIS = 18;
const last = ctl.length - 1, days = Array.from({ length: vis }, (_, k) => from + k);
const dates = [...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (vis - 1))))];

// Round limits around the values, with at most three steps between them.
function scale(lo, hi) {
  const span = Math.max(1, hi - lo), step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 3) ?? span;
  const min = Math.floor(lo / step) * step, max = Math.max(min + step, Math.ceil(hi / step) * step);
  return { min, max, ticks: Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step) };
}
const LINES = scale(Math.min(...days.map((d) => Math.min(ctl[d], atl[d]))), Math.max(...days.map((d) => Math.max(ctl[d], atl[d]))));
const FORM = { min: Math.min(-10, ...days.map((d) => tsb[d])), max: Math.max(10, ...days.map((d) => tsb[d])) };

function Chart({ day, pick }) {
  const ref = useRef(null);
  const [{ W, H }, setSize] = useState({ W: 0, H: 0 });
  useEffect(() => {
    const el = ref.current, size = () => setSize({ W: el.clientWidth, H: el.clientHeight });
    const ro = new ResizeObserver(size); ro.observe(el); size();
    return () => ro.disconnect();
  }, []);

  const room = H - TOP - GAP - AXIS, h1 = room * 0.66, y0 = TOP + h1 + GAP, h2 = room - h1;
  const slot = (W - LEFT - RIGHT) / vis, x = (d) => LEFT + (d - from + 0.5) * slot;
  const y = (v) => TOP + (1 - (v - LINES.min) / (LINES.max - LINES.min)) * h1;
  const yF = (v) => y0 + ((FORM.max - v) / (FORM.max - FORM.min)) * h2;
  const path = (a) => days.map((d, k) => `${k ? "L" : "M"}${x(d).toFixed(1)} ${y(a[d]).toFixed(1)}`).join("");

  const at = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    pick(from + Math.max(0, Math.min(vis - 1, Math.floor((e.clientX - r.left - LEFT) / slot))));
  };
  const onKey = (e) => {
    const to = { ArrowLeft: day - 1, ArrowRight: day + 1, Home: from, End: last }[e.key];
    if (to == null) return;
    e.preventDefault(); pick(Math.max(from, Math.min(last, to)));
  };

  return (
    <div ref={ref} className="fm-plot" tabIndex={0} role="slider" aria-label={T.dChart} aria-valuemin={0} aria-valuemax={vis - 1} aria-valuenow={day - from}
      aria-valuetext={`${fmtDate(isoOfDay(day))}: ${T.dFit} ${fmt(ctl[day])}, ${T.dFat} ${fmt(atl[day])}, ${T.dForm} ${fmtSigned(tsb[day])}, ${T.dLoadDay} ${fmt(load[day])}`}
      onPointerDown={at} onPointerMove={at} onPointerLeave={(e) => { if (e.pointerType === "mouse") pick(last); }} onKeyDown={onKey}>
      {W > 0 && room > 0 && (
        <svg width={W} height={H} aria-hidden="true">
          {LINES.ticks.map((v) => (
            <g key={v}><line className="fm-grid" x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} /><text x={LEFT - 7} y={y(v) + 3.5} textAnchor="end">{fmt(v)}</text></g>
          ))}
          <path className="fm-line fat" d={path(atl)} />
          <path className="fm-line fit" d={path(ctl)} />

          <text className="fm-cap" x={LEFT} y={y0 - 9}>{T.dKey}</text>
          {days.map((d) => <rect key={d} className={tsb[d] < 0 ? "fm-tired" : "fm-fresh"} x={x(d) - slot / 2 + 0.5} width={Math.max(1, slot - 1)} y={Math.min(yF(0), yF(tsb[d]))} height={Math.abs(yF(tsb[d]) - yF(0))} />)}
          <line className="fm-zero" x1={LEFT} x2={W - RIGHT} y1={yF(0)} y2={yF(0)} />
          {[FORM.max, 0, FORM.min].map((v) => <text key={v} x={LEFT - 7} y={yF(v) + 3.5} textAnchor="end">{v ? fmtSigned(v) : "0"}</text>)}

          {dates.map((k, j) => <text key={k} x={j === 0 ? LEFT : j === dates.length - 1 ? W - RIGHT : x(from + k)} y={H - 3} textAnchor={j === 0 ? "start" : j === dates.length - 1 ? "end" : "middle"}>{fmtDM(isoOfDay(from + k))}</text>)}

          <line className="fm-cursor" x1={x(day)} x2={x(day)} y1={TOP} y2={y0 + h2} />
          <circle className="fm-dot fat" cx={x(day)} cy={y(atl[day])} r="4.5" />
          <circle className="fm-dot fit" cx={x(day)} cy={y(ctl[day])} r="4.5" />
        </svg>
      )}
    </div>
  );
}

export function Form({ i }) {
  const bind = useTip();
  const [day, setDay] = useState(last);
  return (
    <section className="glass lift enter widget form" style={{ "--i": i }}>
      <WHead icon="pulse" title={T.dTitle} sub={T.dSub}>
        <button type="button" className="icon-btn" aria-label={T.dMethod} {...bind(<>
          <h4>{T.dMethod}</h4>
          <p>{T.dM1}</p>{MAX_HR && <p>{T.dM2(fmt(THRESHOLD_HR), fmt(MAX_HR))}</p>}<p>{T.dM3}</p><p>{T.dM4(fmtDate(isoOfDay(0)), fmt(PMC.nHrTss))}</p>
        </>)}><Icon d={ICON.info} plain /></button>
      </WHead>
      <div className="fm-keys num">
        <span className="d">{fmtDayShort(isoOfDay(day))}</span>
        <span><i className="fit" />{T.dFit} <b>{fmt(ctl[day])}</b></span>
        <span><i className="fat" />{T.dFat} <b>{fmt(atl[day])}</b></span>
      </div>
      <Chart day={day} pick={setDay} />
      <div className="fm-foot">
        <div className="fm-form">
          <div><span className="l">{T.dForm}</span><span className="v num">{fmtSigned(tsb[day])}</span></div>
          {day > 0 && <span className="why num">{T.dWhy(fmt(ctl[day - 1], 1), fmt(atl[day - 1], 1))}</span>}
        </div>
        <div className="fm-meta">
          <span className={"verdict " + PMC.verdict}>{T.dVerdict[PMC.verdict]}</span>
          <span className="trend num">{T.dTrend(fmtSigned(PMC.slope4))}</span>
        </div>
      </div>
    </section>
  );
}

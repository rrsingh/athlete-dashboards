/* global ACTIVITIES, META */
// Name: ?name= wins, then the name typed on the page (click it), then META.
const NKEY = "yir-name", store = (() => { try { return localStorage; } catch { return null; } })();
META.first_name = (new URLSearchParams(location.search).get("name") || store?.getItem(NKEY) || META.first_name).trim().slice(0, 24);
const saveName = (e) => { const v = e.currentTarget.textContent.trim().slice(0, 24) || META.first_name; e.currentTarget.textContent = v; META.first_name = v; try { store?.setItem(NKEY, v); } catch { /* private mode */ } };
import { useCallback, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { LANG, T, dayOf, fmt, fmtDate, fmtDur, fmtHM, fmtPace } from "./i18n.js";
import { CountUp, ICON, Icon, Rows, TipProvider, useTip } from "./ui.jsx";
import { Galaxy } from "./galaxy.jsx";
import { Ghost } from "./ghost.jsx";
import { RIDER } from "./data.js";
import { Power } from "./power.jsx";
import { Form } from "./form.jsx";
import { Soundwave } from "./soundwave.jsx";
import { Cinema } from "./cinema.jsx";

// ---------- aggregates (only what is in ACTIVITIES; null fields are skipped) ----------
const SPORTS = ["run", "ride", "swim", "other"];
function summarize(acts, meta) {
  const by = Object.fromEntries(SPORTS.map((s) => [s, { n: 0, km: 0, sec: 0 }]));
  let km = 0, sec = 0, longest = null, longestTime = null;
  for (const a of acts) {
    const b = by[a.sport] ?? by.other;
    b.n++; b.km += a.distance_km ?? 0; b.sec += a.moving_time_s ?? 0;
    km += a.distance_km ?? 0; sec += a.moving_time_s ?? 0;
    if (a.distance_km != null && (!longest || a.distance_km > longest.distance_km)) longest = a;
    if (a.moving_time_s != null && (!longestTime || a.moving_time_s > longestTime.moving_time_s)) longestTime = a;
  }
  const days = Math.round((dayOf(meta.to) - dayOf(meta.from)) / 864e5);
  const dates = acts.map((a) => a.date).sort();
  return { n: acts.length, km, sec, by, longest: longest ?? longestTime, longestTime, weeks: days / 7, days, first: dates[0] ?? null, last: dates.at(-1) ?? null };
}

function Stat({ i, icon, label, value, decimals, unit, sub, tip }) {
  const bind = useTip();
  return (
    <div className="stat" tabIndex={0} {...bind(tip)}>
      <div className="stat-label"><Icon d={ICON[icon]} />{label}</div>
      <div className="stat-value"><CountUp value={value} decimals={decimals} delay={380 + i * 90} />{unit && <span className="u">{unit}</span>}</div>
      <div className="stat-sub num">{sub}</div>
    </div>
  );
}

function App() {
  const s = useMemo(() => summarize(ACTIVITIES, META), []);
  const bind = useTip();
  const [photo, setPhoto] = useState(null);
  const [cinOpen, setCinOpen] = useState(false);
  const closeCin = useCallback(() => setCinOpen(false), []);
  const present = SPORTS.filter((k) => s.by[k].n > 0);
  const bySport = (title, val, show, foot) => (
    <Rows title={title} foot={foot} rows={present.map((k) => ({ k: T.sport[k], v: show(s.by[k]), share: val(s.by[k]) }))} />
  );
  const L = s.longest, LT = s.longestTime;
  const detail = (a) => [
    a.distance_km != null && { k: T.distance, v: `${fmt(a.distance_km, 1)} km` },
    a.moving_time_s != null && { k: T.time, v: fmtDur(a.moving_time_s) },
    a.avg_pace_s_per_km != null && { k: T.pace, v: fmtPace(a.avg_pace_s_per_km) },
    a.avg_speed_kmh != null && { k: T.speed, v: `${fmt(a.avg_speed_kmh, 1)} km/h` },
    a.np_w != null && { k: T.np, v: `${fmt(a.np_w)} W` },
    a.avg_power_w != null && { k: T.power, v: `${fmt(a.avg_power_w)} W` },
    a.cadence_rpm != null && { k: T.cadence, v: `${fmt(a.cadence_rpm)} rpm` },
    a.avg_hr != null && { k: T.hr, v: `${fmt(a.avg_hr)} bpm` },
    a.max_hr != null && { k: T.maxHr, v: `${fmt(a.max_hr)} bpm` },
    a.elevation_m != null && { k: T.elev, v: `${fmt(a.elevation_m)} m` },
  ].filter(Boolean);

  return (
    <>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs><linearGradient id="ag" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22">
          <stop offset="0" style={{ stopColor: "var(--amber)" }} /><stop offset="0.55" style={{ stopColor: "var(--orange)" }} /><stop offset="1" style={{ stopColor: "var(--red)" }} />
        </linearGradient></defs>
      </svg>
      <div className="backdrop"><div className="glow a" /><div className="glow b" /><div className="glow c" /><div className="grain" /><div className="vignette" /></div>

      <main className="page">
        <header className="header">
          <div className="enter" style={{ "--i": 0 }}>
            <h1 className="hello">{T.yir} <span className="name">{META.year}</span></h1>
            <p className="sub">{T.hey} <span className="name-edit" contentEditable suppressContentEditableWarning spellCheck={false} role="textbox" aria-label="Name" onBlur={saveName} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}>{META.first_name}</span>, {T.sub}</p>
          </div>
          <div className="range enter" style={{ "--i": 1 }}>
            <div className="range-row">
            <button type="button" className={"range-pill glass cin-btn" + (cinOpen ? " on" : "")} aria-expanded={cinOpen} onClick={() => setCinOpen((v) => !v)} {...bind(T.cOpenTip)}>
              <Icon d={ICON.film} />{T.cTitle}{photo && <i className="cin-dot" />}
            </button>
            <div className="range-pill glass num" tabIndex={0}
              {...bind(<Rows title={T.last12} rows={[
                { k: T.first, v: s.first ? fmtDate(s.first) : "–" },
                { k: T.last, v: s.last ? fmtDate(s.last) : "–" },
                { k: T.acts, v: fmt(s.n) },
              ]} foot={`${fmt(s.days)} ${T.days} · ${T.source}: ${META.source}`} />)}>
              <Icon d={ICON.cal} />{fmtDate(META.from)} – {fmtDate(META.to)}
            </div>
            </div>
            <Cinema open={cinOpen} onClose={closeCin} photo={photo} setPhoto={setPhoto} sum={s} />
            <div className="range-note">{T.last12} · {META.source}</div>
          </div>
        </header>

        <section className="stats glass enter" style={{ "--i": 2 }}>
          <Stat i={0} icon="route" label={T.totalKm} value={s.n ? s.km : null} unit="km"
            sub={present.filter((k) => s.by[k].km >= 1).slice(0, 2).map((k) => `${fmt(s.by[k].km)} km ${T.sport[k]}`).join(" · ") || T.noData}
            tip={bySport(T.bySportKm, (b) => b.km, (b) => `${fmt(b.km, 1)} km`, `${T.avg} ${fmt(s.km / s.weeks, 1)} km ${T.perWeek}`)} />
          <Stat i={1} icon="pulse" label={T.acts} value={s.n}
            sub={present.map((k) => `${fmt(s.by[k].n)} ${T.sportN[k]}`).join(" · ") || T.noData}
            tip={bySport(T.bySportN, (b) => b.n, (b) => fmt(b.n), `${T.avg} ${fmt(s.n / s.weeks, 1)} ${T.perWeek}`)} />
          <Stat i={2} icon="clock" label={T.hours} value={s.n ? s.sec / 3600 : null} unit="h"
            sub={s.n ? `${T.avg} ${fmtHM(s.sec / s.weeks)} ${T.perWeek}` : T.noData}
            tip={bySport(T.bySportH, (b) => b.sec, (b) => `${fmt(b.sec / 3600, 1)} h`, `${T.avg} ${fmtHM(s.sec / s.weeks)} ${T.perWeek}`)} />
          <Stat i={3} icon="flag" label={T.longest}
            value={L ? (L.distance_km ?? L.moving_time_s / 3600) : null} decimals={1} unit={L && L.distance_km == null ? "h" : "km"}
            sub={L ? `${L.name ?? T.sport[L.sport]} · ${fmtDate(L.date)}` : T.noData}
            tip={L ? <Rows title={`${L.name ?? T.sport[L.sport]} · ${fmtDate(L.date)}`} rows={detail(L)}
              foot={LT && LT.id !== L.id ? `${T.longestTime}: ${fmtDur(LT.moving_time_s)} · ${LT.name ?? T.sport[LT.sport]}, ${fmtDate(LT.date)}` : null} /> : T.noData} />
        </section>

        <Galaxy i={3} photo={photo} />

        <div className="widgets">
          {RIDER ? <Power i={4} /> : <Ghost i={4} />}
          <Form i={5} />
          <Soundwave i={6} />
        </div>
        {(META.demo || META.garmin) && <p className="demo-note">{[META.demo && "Demo athlete, sample data", META.garmin && `Derived in part from Garmin ${META.device || "device"} data`].filter(Boolean).join(" · ")}</p>}
      </main>
    </>
  );
}

document.documentElement.lang = LANG;
createRoot(document.getElementById("root")).render(<TipProvider><App /></TipProvider>);

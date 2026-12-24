import { T, fmt, fmtDate, fmtDur } from "./i18n.js";
import { POWER, RIDES } from "./data.js";
import { CountUp, Rows, WHead, useTip } from "./ui.jsx";

const top = (l, val) => l.filter((a) => val(a) != null).sort((a, b) => val(b) - val(a))[0] ?? null;
const nameOf = (a) => `${a.name ?? T.sport.ride} · ${fmtDate(a.date)}`;

// Best power per duration. The full bar is the best of the period: the first 90 days in grey, what was gained since in colour.
function Bests({ rows }) {
  const bind = useTip();
  return (
    <>
      <div className="pw-rows">
        {rows.map(({ label, top: t, first }) => (
          <div key={label} className="pw-row num" tabIndex={0} {...bind(<Rows title={label} rows={[
            { k: T.pTop, v: `${fmt(t.w)} W` }, first && { k: T.pFirst, v: `${fmt(first.w)} W` },
          ]} foot={nameOf(t.a)} />)}>
            <span>{label}</span>
            <span className="pw-bar"><i className="gain" style={{ width: "100%" }} />{first && <i style={{ width: `${(first.w / t.w) * 100}%` }} />}</span>
            <b>{fmt(t.w)} W</b>
          </div>
        ))}
      </div>
      <div className="pw-key"><span><i />{T.pFirst}</span><span><i className="gain" />{T.pGain}</span></div>
    </>
  );
}

// No best efforts in the data: the standout rides instead.
function Rides() {
  const items = [
    [T.pFar, top(RIDES, (a) => a.distance_km), (a) => `${fmt(a.distance_km, 1)} km`],
    [T.pClimb, top(RIDES, (a) => a.elevation_m || null), (a) => `${fmt(a.elevation_m)} m`],
    [T.pFast, top(RIDES.filter((a) => a.distance_km >= 20), (a) => a.avg_speed_kmh), (a) => `${fmt(a.avg_speed_kmh, 1)} km/h`],
    [T.pLong, top(RIDES, (a) => a.moving_time_s), (a) => fmtDur(a.moving_time_s)],
  ].filter((x) => x[1]);
  return (
    <div className="pw-rows">
      {items.map(([label, a, show]) => <div key={label} className="pw-row ride num"><span>{label}<small>{nameOf(a)}</small></span><b>{show(a)}</b></div>)}
    </div>
  );
}

export function Power({ i }) {
  const ftp = POWER?.ftp ?? [], now = ftp.at(-1), rows = POWER?.rows ?? [];
  return (
    <section className="glass lift enter widget power" style={{ "--i": i }}>
      <WHead icon="pulse" title={rows.length ? T.pTitle : T.pBests} />
      {now && (
        <div className="pw-top">
          <span className="pw-ftp"><CountUp value={now.watts} delay={600} className="num" /><span className="u">W {T.pFtp}</span></span>
          {ftp.length > 1 && <span className="pw-sub num">{T.pFrom(fmt(ftp[0].watts))}</span>}
        </div>
      )}
      {rows.length ? <Bests rows={rows} /> : <Rides />}
    </section>
  );
}

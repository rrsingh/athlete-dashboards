/* global META */
// Language (default English; add ?lang=de for German) + number/date formatting.
export const LANG = typeof location !== "undefined" && new URLSearchParams(location.search).get("lang") === "de" ? "de" : "en";
export const LOCALE = LANG === "en" ? "en-GB" : "de-DE";
const DE = LANG === "de";

export const T = {
  de: {
    hey: "Hey", yir: "Jahresrückblick", sub: "frag mich alles über dein Training", last12: "Letzte 12 Monate",
    totalKm: "Gesamtdistanz", acts: "Aktivitäten", hours: "Trainingszeit", longest: "Längste Aktivität",
    sport: { run: "Laufen", ride: "Rad", swim: "Schwimmen", other: "Sonstige" },
    sportN: { run: "Läufe", ride: "Rides", swim: "Swims", other: "Sonstige" },
    perWeek: "pro Woche", avg: "Ø", bySportKm: "Distanz nach Sportart", bySportN: "Aktivitäten nach Sportart", bySportH: "Zeit nach Sportart",
    distance: "Distanz", time: "Zeit", pace: "Pace", speed: "Tempo", hr: "Ø Puls", maxHr: "Max. Puls", elev: "Höhenmeter", load: "Last",
    longestTime: "Längste Dauer", days: "Tage", source: "Quelle", first: "Erste Aktivität", last: "Letzte Aktivität",
    noData: "Keine Daten",
    // galaxy
    gTitle: "Run Galaxy", gSub: (n) => `${n} Sterne · Größe = Distanz · Leuchten = Trainingslast`,
    gMetric: { power: "Leistung", speed: "Tempo", pace: "Tempo", hr: "Puls", dist: "Distanz", elev: "Höhenmeter" },
    gColor: "Farbe", gEasy: "locker", gHard: "hart", gNoMetric: (m) => `kein Wert für ${m}`,
    gPillTip: (m) => `Sterne nach ${m} einfärben`, gLegendTip: "Dunkel = locker, hell = hart. Sterne ohne Wert bleiben grau.",
    fHighHr: "Puls zu hoch", fLongest: "Längster Lauf", fFast10: "Schnellster 10k", fFast5: "Schnellster 5k", fFastHm: "Schnellster Halbmarathon",
    // ghost
    ghDemo: "Demo-Daten", ghReal: "Meine Daten", ghDemoTip: "Beispielläufe, die Fortschritt zeigen, nicht deine echten Läufe. Klick: zu deinen Läufen wechseln.", ghRealTip: "Deine echten Läufe. Klick: zurück zur Demo.", ghDemoFoot: "Demo-Daten, kein echter Lauf", ghDemoRun: "Demo-Lauf",
    cOpenTip: "Ein Foto färbt das ganze Dashboard um. Dazu Poster-Export im Format 9:16.", cClose: "Schließen",
    ghTitle: "Ghost Mode", ghHalf: "Halbmarathon", ghCustom: "custom", ghPb: "Bestzeit", ghMonths: (n) => `${n} M`,
    ghLead: "Vorsprung", ghBehind: "Rückstand", ghEven: "Gleichstand", ghFaster: "schneller", ghSlower: "langsamer",
    ghVs: (m) => (m === 1 ? "Du gegen dich vor 1 Monat" : `Du gegen dich vor ${m} Monaten`), ghVsPb: "Du gegen deine Bestzeit",
    ghSame: "gleiche Strecke", ghRace: "Race", ghStop: "Stopp", ghMe: "Heute", ghGhost: "Ghost",
    ghNoSplits: "ohne Splits: Ø Tempo", ghPerKm: "Tempo pro km", ghNorm: (km) => `Zeit auf ${km} km normiert`,
    ghEmpty: (km) => `Keine zwei Läufe über ${km} km (±5 %).`, ghEmptyNone: "Noch keine zwei Läufe über dieselbe Distanz.",
    ghTry: (km) => `Nächste Distanz mit Paar: ${km} km`, ghSelTip: "Wie weit zurück der Ghost liegt", ghChipTip: "Distanz wählen (Läufe ±5 %)",
    ghRaceTip: "Beide Läufe in 10 Sekunden gegeneinander", ghWon: "Du gewinnst", ghLost: "Ghost gewinnt",
    // form
    dTitle: "Fitness und Form", dSub: "12 Wochen", dFit: "Fitness", dFat: "Ermüdung", dForm: "Form",
    dTrend: (v) => `Fitness ${v} in 4 Wochen`,
    dVerdict: { build: "Du baust auf", even: "Ausgeglichen", burn: "Du trainierst dich kaputt", rest: "Du erholst dich" },
    dChart: "Fitness, Ermüdung und Form pro Tag", dKey: "Form: über 0 frisch, unter 0 müde", dWhy: (c, a) => `Vortag: Fitness ${c} − Ermüdung ${a}`,
    dMethod: "Methode", dLoadDay: "Tageslast",
    dM1: "Tageslast = Trainingslast (TSS-Äquivalent) jeder Einheit. Fehlt sie: hrTSS = Stunden × (Ø Puls / Schwellenpuls)² × 100.",
    dM2: (thr, mx) => `Schwellenpuls = 0,9 × höchster Maximalpuls (${mx}) = ${thr} bpm. Tage ohne Training = 0.`,
    dM3: "Fitness (CTL) = 42-Tage-EWMA, Ermüdung (ATL) = 7-Tage-EWMA, Form (TSB) = CTL − ATL von gestern.",
    dM4: (d, n) => `Einschwingen ab ${d}. ${n} Einheiten über hrTSS, Rest über Trainingslast.`,
    // soundwave
    sTitle: "Training Soundwave", sSub: "letzte 12 Monate · jeder Lauf ein Strich", sRuns: "Läufe", sLongest: "Längster Lauf",
    sInsights: "Insights", sDist: "Distanz", sLoad: "Last", sPlay: "Abspielen", sPause: "Pause", sSound: "Ton an", sMute: "Ton aus",
    sStreak: "durchgezogen", sDrop: "eingebrochen", sWeek: "Woche", sMedian: "Median",
    sBest: (a, b, km) => `Stärkster Block: ${a} bis ${b}, ${km} km in 4 Wochen.`,
    sDropI: (w, a, b, km, med) => `Größter Einbruch: ${w} Wochen (${a} bis ${b}) mit Ø ${km} km pro Woche. Dein Median liegt bei ${med} km.`,
    sNoDrop: (med) => `Kein Einbruch: nie 2 Wochen in Folge unter 40 % deines Wochenmedians (${med} km).`,
    sConsistent: (m, d, km) => `Konstantester Monat: ${m} mit ${d} Lauftagen und ${km} km.`,
    sStreakI: (w, a, b) => `Längste Serie: ${w} Wochen durchgezogen (${a} bis ${b}).`,
    sToggleTip: "Strichhöhe umschalten", sInsTip: "3 Beobachtungen aus deinen Daten",
    // cinema
    // power, only for riders
    power: "Leistung", np: "Normalisierte Leistung", cadence: "Kadenz", gTitleRide: "Ride Galaxy", fLongestRide: "Längste Fahrt", fTopPower: "Höchste Leistung",
    sSubRide: "letzte 12 Monate · jede Fahrt ein Strich", sRides: "Fahrten", sLongestRide: "Längste Fahrt",
    sConsistentRide: (m, d, km) => `Konstantester Monat: ${m} mit ${d} Radtagen und ${km} km.`,
    pTitle: "Bestleistung", pBests: "Beste Fahrten", pFtp: "FTP", pFrom: (w) => `${w} W zu Beginn`, pTop: "Beste im Zeitraum", pFirst: "Erste 90 Tage", pGain: "Seitdem gewonnen",
    pFar: "Längste Fahrt", pClimb: "Meiste Höhenmeter", pFast: "Schnellster Ø ab 20 km", pLong: "Längste Dauer",
    cTitle: "Cinema Mode", cPick: "Foto wählen", cHint: "JPG, PNG oder HEIC · bleibt im Browser", cOther: "Anderes Foto",
    cPoster: "Poster", cReset: "Reset", cPosterTip: "9:16 PNG (1080 × 1920) mit Gesamt-km und Name", cResetTip: "Standard-Look wiederherstellen",
    cPickTip: "Das Foto färbt das ganze Dashboard um und liegt hinter der Run Galaxy. Nichts wird hochgeladen.",
    cRoles: ["Hintergrund", "Akzent", "Zweitakzent", "Text", "Ton"], cContrast: "Kontrast zum Hintergrund",
    cErr: "Dieses Bild kann der Browser nicht lesen. Bitte JPG oder PNG nehmen.", cWorking: "Lese Farben …",
    cPalette: "Palette aus deinem Foto", cDefault: "Standard-Palette",
  },
  en: {
    hey: "Hey", yir: "Year in review", sub: "ask me anything about your training", last12: META.calendar ? META.year : "Last 12 months",
    totalKm: "Total distance", acts: "Activities", hours: "Training time", longest: "Longest activity",
    sport: { run: "Run", ride: "Ride", swim: "Swim", other: "Other" },
    sportN: { run: "runs", ride: "rides", swim: "swims", other: "other" },
    perWeek: "per week", avg: "avg", bySportKm: "Distance by sport", bySportN: "Activities by sport", bySportH: "Time by sport",
    distance: "Distance", time: "Time", pace: "Pace", speed: "Speed", hr: "Avg HR", maxHr: "Max HR", elev: "Elevation gain", load: "Load",
    longestTime: "Longest duration", days: "days", source: "Source", first: "First activity", last: "Latest activity",
    noData: "No data",
    gTitle: "Run Galaxy", gSub: (n) => `${n} stars · size = distance · glow = training load`,
    gMetric: { power: "Power", speed: "Speed", pace: "Pace", hr: "Heart rate", dist: "Distance", elev: "Elevation" },
    gColor: "Colour", gEasy: "easy", gHard: "hard", gNoMetric: (m) => `no value for ${m}`,
    gPillTip: (m) => `Colour the stars by ${m}`, gLegendTip: "Dark = easy, bright = hard. Stars without a value stay grey.",
    fHighHr: "Heart rate too high", fLongest: "Longest run", fFast10: "Fastest 10k", fFast5: "Fastest 5k", fFastHm: "Fastest half marathon",
    ghDemo: "Demo data", ghReal: "My data", ghDemoTip: "Sample runs that show progress, not your real runs. Click to switch to your runs.", ghRealTip: "Your real runs. Click to go back to the demo.", ghDemoFoot: "Demo data, not a real run", ghDemoRun: "Demo run",
    cOpenTip: "A photo recolours the whole dashboard. Includes the 9:16 poster export.", cClose: "Close",
    ghTitle: "Ghost Mode", ghHalf: "Half marathon", ghCustom: "custom", ghPb: "Best time", ghMonths: (n) => `${n} M`,
    ghLead: "Lead", ghBehind: "Behind", ghEven: "Dead heat", ghFaster: "faster", ghSlower: "slower",
    ghVs: (m) => (m === 1 ? "You vs you 1 month ago" : `You vs you ${m} months ago`), ghVsPb: "You vs your best time",
    ghSame: "same route", ghRace: "Race", ghStop: "Stop", ghMe: "Today", ghGhost: "Ghost",
    ghNoSplits: "no splits: avg pace", ghPerKm: "Pace per km", ghNorm: (km) => `Time normalised to ${km} km`,
    ghEmpty: (km) => `No two runs over ${km} km (±5%).`, ghEmptyNone: "No two runs over the same distance yet.",
    ghTry: (km) => `Closest distance with a pair: ${km} km`, ghSelTip: "How far back the ghost is", ghChipTip: "Pick a distance (runs within ±5%)",
    ghRaceTip: "Both runs against each other in 10 seconds", ghWon: "You win", ghLost: "Ghost wins",
    dTitle: "Fitness and form", dSub: "12 weeks", dFit: "Fitness", dFat: "Fatigue", dForm: "Form",
    dTrend: (v) => `Fitness ${v} in 4 weeks`,
    dVerdict: { build: "You are building", even: "Balanced", burn: "You are running yourself into the ground", rest: "You are recovering" },
    dChart: "Fitness, fatigue and form by day", dKey: "Form: above 0 fresh, below 0 tired", dWhy: (c, a) => `Day before: fitness ${c} − fatigue ${a}`,
    dMethod: "Method", dLoadDay: "Daily load",
    dM1: "Daily load = training load (TSS equivalent) of each session. If missing: hrTSS = hours × (avg HR / threshold HR)² × 100. No heart rate: 50 per hour.",
    dM2: (thr, mx) => `Threshold HR = 0.9 × highest max HR (${mx}) = ${thr} bpm. Days without training = 0.`,
    dM3: "Fitness (CTL) = 42-day EWMA, fatigue (ATL) = 7-day EWMA, form (TSB) = yesterday's CTL − ATL.",
    dM4: (d, n) => `Warm-up from ${d}. ${n} sessions estimated from heart rate or time, the rest via training load.`,
    sTitle: "Training Soundwave", sSub: `${META.calendar ? META.year : "last 12 months"} · every run a bar`, sRuns: "Runs", sLongest: "Longest run",
    sInsights: "Insights", sDist: "Distance", sLoad: "Load", sPlay: "Play", sPause: "Pause", sSound: "Sound on", sMute: "Sound off",
    sStreak: "pulled through", sDrop: "dropped off", sWeek: "Week", sMedian: "median",
    sBest: (a, b, km) => `Best block: ${a} to ${b}, ${km} km in 4 weeks.`,
    sDropI: (w, a, b, km, med) => `Biggest drop-off: ${w} weeks (${a} to ${b}) at ${km} km per week on average. Your median is ${med} km.`,
    sNoDrop: (med) => `No drop-off: never 2 weeks in a row below 40% of your weekly median (${med} km).`,
    sConsistent: (m, d, km) => `Most consistent month: ${m} with ${d} run days and ${km} km.`,
    sStreakI: (w, a, b) => `Longest streak: ${w} weeks pulled through (${a} to ${b}).`,
    sToggleTip: "Switch bar height", sInsTip: "3 observations from your data",
    power: "Power", np: "Normalised power", cadence: "Cadence", gTitleRide: "Ride Galaxy", fLongestRide: "Longest ride", fTopPower: "Highest power",
    sSubRide: `${META.calendar ? META.year : "last 12 months"} · every ride a bar`, sRides: "Rides", sLongestRide: "Longest ride",
    sConsistentRide: (m, d, km) => `Most consistent month: ${m} with ${d} ride days and ${km} km.`,
    pTitle: "Best power", pBests: "Best rides", pFtp: "FTP", pFrom: (w) => `from ${w} W at the start`, pTop: "Best of the period", pFirst: "First 90 days", pGain: "Gained since",
    pFar: "Longest ride", pClimb: "Most climbing", pFast: "Fastest average, 20 km or more", pLong: "Longest time",
    cTitle: "Cinema Mode", cPick: "Choose photo", cHint: "JPG, PNG or HEIC · stays in the browser", cOther: "Other photo",
    cPoster: "Poster", cReset: "Reset", cPosterTip: "9:16 PNG (1080 × 1920) with total km and name", cResetTip: "Restore the default look",
    cPickTip: "The photo recolours the whole dashboard and sits behind the Run Galaxy. Nothing is uploaded.",
    cRoles: ["Background", "Accent", "Second accent", "Text", "Tone"], cContrast: "Contrast to background",
    cErr: "The browser cannot read this image. Please use JPG or PNG.", cWorking: "Reading colours …",
    cPalette: "Palette from your photo", cDefault: "Default palette",
  },
}[LANG];

const nf = (d = 0) => new Intl.NumberFormat(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmt = (v, d = 0) => (v == null || !Number.isFinite(v) ? "–" : nf(d).format(v));
export const dayOf = (iso) => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
export const fmtDate = (iso) => new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric" }).format(dayOf(iso));
const p2 = (n) => String(n).padStart(2, "0");
export const fmtDur = (s) => {
  if (s == null) return "–";
  const r = Math.round(s), h = Math.floor(r / 3600), m = Math.floor((r % 3600) / 60), sec = r % 60;
  return h > 0 ? `${h}:${p2(m)}:${p2(sec)} h` : `${m}:${p2(sec)} min`;
};
export const fmtClock = (s) => { const r = Math.round(s), h = Math.floor(r / 3600), m = Math.floor((r % 3600) / 60); return h > 0 ? `${h}:${p2(m)}:${p2(r % 60)}` : `${m}:${p2(r % 60)}`; };
export const fmtHM = (s) => { const t = Math.round(s / 60); return `${Math.floor(t / 60)} h ${p2(t % 60)} min`; };
export const fmtPaceRaw = (s) => { const r = Math.round(s); return `${Math.floor(r / 60)}:${p2(r % 60)}`; };
export const fmtPace = (s) => (s == null ? null : `${fmtPaceRaw(s)} /km`);
// "−1:47" = faster now, "+0:32" = slower
export const fmtGap = (s) => { const r = Math.round(Math.abs(s)); return `${s < 0 ? "−" : r === 0 ? "±" : "+"}${Math.floor(r / 60)}:${p2(r % 60)}`; };
export const fmtSigned = (v, d = 0) => `${v < 0 ? "−" : "+"}${fmt(Math.abs(v), d)}`;

const strip = (s) => s.replace(/[.,]/g, "");
const partsOf = (iso, opt) => Object.fromEntries(new Intl.DateTimeFormat(LOCALE, opt).formatToParts(dayOf(iso)).map((p) => [p.type, p.value]));
// "Mi 9. Dez" / "Wed 9 Dec"
export const fmtDayShort = (iso) => {
  const p = partsOf(iso, { weekday: "short", day: "numeric", month: "short" });
  return DE ? `${strip(p.weekday)} ${p.day}. ${strip(p.month)}` : `${p.weekday} ${p.day} ${p.month}`;
};
// "9. Dez" / "9 Dec"
export const fmtDM = (iso) => { const p = partsOf(iso, { day: "numeric", month: "short" }); return DE ? `${p.day}. ${strip(p.month)}` : `${p.day} ${p.month}`; };
export const monthShort = (y, m) => strip(new Intl.DateTimeFormat(LOCALE, { month: "short" }).format(new Date(y, m, 1)));
export const monthLong = (y, m) => new Intl.DateTimeFormat(LOCALE, { month: "long" }).format(new Date(y, m, 1));

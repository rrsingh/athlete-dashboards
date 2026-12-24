# Data files

All files go in `data/`. CSV files have a header row and use a comma. Put quotes around text that contains a comma. Leave a cell empty when there is no value: never write 0, "null" or a guess. You can leave out columns you have no data for.

## activities.csv (required)

`date,sport,name,minutes,km,avg_hr,max_hr,elevation_m,load,start_time,splits,avg_power,np,avg_cadence,best_5s,best_1min,best_5min,best_20min,best_60min,power_zones,rpe,feel`

| Column | Format |
|---|---|
| `date` | required, local date, YYYY-MM-DD |
| `sport` | required: Run, Ride, Swim, Strength, Crossfit, HIIT or another name |
| `name` | the workout's title |
| `minutes` | required, moving time in minutes, decimals allowed |
| `km` | distance in kilometres (convert metres) |
| `avg_hr`, `max_hr` | bpm |
| `elevation_m` | metres climbed |
| `load` | training load from the app, if it has one |
| `start_time` | local time, HH:MM |
| `splits` | runs only, optional: seconds per km, separated by a vertical bar |
| `avg_power`, `np` | rides only: average and normalised power in watts, from a power meter or smart trainer. Leave empty when the app only estimated the power (Strava: `device_watts` is false) |
| `avg_cadence` | rides only: average cadence in rpm |
| `best_5s`, `best_1min`, `best_5min`, `best_20min`, `best_60min` | rides only: the highest average power in watts held for that long inside the ride |
| `power_zones` | rides only: seconds in Z1 to Z7, seven numbers separated by a vertical bar. Leave empty if the app uses other zones |
| `rpe` | the athlete's own rating of how hard it was, 1 to 10. Never work it out from other numbers |
| `feel` | how the athlete felt, 1 to 5, 5 is best |

A ride without a power meter needs none of the power columns. It still counts for distance, time, speed, heart rate and cadence, and is left out of every power number.

## daily.csv (today only)

One row per day.

`date,ctl,atl,tsb,load,rhr,hrv,hrv_baseline,rhr_baseline,sleep_min,sleep_score,deep_min,rem_min,light_min,awake_min,sleep_need_min,sleep_debt_min,readiness,verdict,steps,acwr,stress,battery_charged,battery_drained,sleep_source,hrv_source,rhr_source`

| From `get_daily_metrics` | Column |
|---|---|
| `ctl`, `atl`, `tsb`, `acwr`, `steps`, `hrv` | same name |
| `dailyLoad`, `restingHr` | `load`, `rhr` |
| `hrvBaseline60d`, `rhrBaseline60d` | `hrv_baseline`, `rhr_baseline` |
| `sleepDurationMin`, `sleepScore`, `sleepNeedMin`, `sleepDebtMin` | `sleep_min`, `sleep_score`, `sleep_need_min`, `sleep_debt_min` |
| `recoveryScore`, or else `readinessScoreV2`, or else `readinessScore` | `readiness` (use the same one for all days) |
| `readinessVerdict` | `verdict`: go_hard, steady, easy or rest |
| `sleepSource`, `hrvSource`, `restingHrSource` | `sleep_source`, `hrv_source`, `rhr_source` |

Sleep stages come from the sleep tools, stress and body battery from the wearable's own tools.

## stream.csv (today only, optional)

`sec,hr,pace,speed,elev,km,power,cadence,lat,lng` with one row every 30 to 60 seconds. `sec` is required and counts from the start. `pace` is seconds per km. For a ride, use `speed` in km/h instead, with `power` in watts and `cadence` in rpm. Include `lat` and `lng` only if the athlete said yes. The build turns them into a shape without positions and cuts 500 m at both ends.

## profile.json (required)

Only `pulled_at` is required. Leave out what you do not have.

| Field | Format |
|---|---|
| `pulled_at` | the athlete's local date today, YYYY-MM-DD |
| `name`, `initials` | text, initials up to 3 letters |
| `accent` | hex colour. Default `#6B93FF` |
| `tabs` | list of tabs to show: today, strength, race, calendar, compare, workouts, cycling, analyzer, health, nutrition, year, memory, wearables. Leave out for all tabs that have data |
| `activity_source` | the app the activities came from: Garmin, Strava, ... |
| `data_source` | the service the data was pulled from, named in the footer and on the cards. Default `athletedata` |
| `garmin_device` | Garmin model, if the data comes from one. Adds the attribution Garmin requires |
| `goals` | list of `{name, short, date, target, best, km, sport, target_ctl, main}`. Times as H:MM:SS. `main: true` on one |
| `races_done` | list of `{name, date, result, prior, target}`. `prior` is the best time before that race |
| `phases` | list of `{name, from, to, stored: true}`, only phases from the athlete's plan. Without it the build suggests phases and labels them as suggested |
| `plan` | list of `{date, sport, title, min, load, status, source, intensity}` from `get_planned_workouts`, or from a plan the athlete gave you. Status: planned, completed, skipped, moved. Use sport `Rest` for a planned rest day. `source`: the coach or app the session comes from. Once one session has a source, every session needs one. `intensity`: easy, moderate or hard, only if the source says so |
| `plan_sources` | optional list of `{name, main}`, at most 4, in the order to show them. `name` matches `source` in `plan`. `main: true` on the plan the athlete follows: only that one feeds the calendar, the race tab and the totals. Without it the first source is the main one |
| `checklist` | list of up to 6 short texts |
| `memory` | list of `{k, t}` from `get_athlete_context`. `k`: goal, pref, note or plan. Leave out anything medical or about other people |
| `thresholds` | `{lthr_bpm_run, threshold_pace_sec_per_km}`. For runs only |
| `ftp_history` | list of `{date, watts, source}`, one entry each time the FTP changed. The latest one sets the power zones |
| `integrations` | list of `{id, name, state, days, first, last, what}` from `get_connection_status` and `get_data_coverage`. `id` such as garmin, strava, apple_health, intervals, wahoo, trainingpeaks |
| `devices` | list of `{name, what}` |
| `strength` | `{sessions, next}`. Session: `{date, title, exercises: [{name, muscles, sets: [[reps, kg]]}]}`. Next: `{title, when, min, exercises: [[name, prescription]]}` |
| `nutrition` | `{targets, days, meals_today, sources}`. Targets and days: `kcal, protein, carbs, fat`, days also `date`. Meals also `name`. Sources: `{app: number of logs}` |
| `featured_workout` | `{date, name, sec}` for the workout in `stream.csv` |

The seven power zones are shares of FTP (Coggan): up to 55, 75, 90, 105, 120 and 150 percent, and above. The page also draws an FTP estimate, 95 percent of the best 20 minutes in the six weeks before, and labels it as an estimate. Heart rate drift on a ride is only shown when the effort was steady.

Muscle ids: quads, glutes, hamstrings, calves, abs, obliques, lowerBack, lats, traps, chest, shoulders, triceps, biceps, forearms.

`data/background.jpg` (optional) is the athlete's own background photo for the Today dashboard. Keep it under 500 KB.

## Checking and comparing plans

With planned sessions in the current week or later, the Today dashboard gets a "Plan check" tab: up to four weeks ahead, clashes, and planned load against current fitness. With two or more sources it is called "Compare plans" and shows them side by side. `examples/compare-plans/` holds a made-up example: `node build.mjs today examples/compare-plans`.

The template's own rules of thumb are at the top of `lib/compare.mjs`:

- A ride, run or swim without an `intensity` counts as hard from 70 load per hour (30 minutes or longer) or from 150 load in total, and as moderate from 50 load per hour. The page marks these with an asterisk. Without a load, and for strength and other sports, the effort stays unknown and is never flagged as hard.
- A finished session is judged by what happened, not by the plan: hard from an `rpe` of 7, moderate from 5. Without an `rpe`, rides, runs and swims use the estimate above, and strength stays unrated. A hard session yesterday or today is checked against the next day.
- Flagged: two hard days in a row, two hard sessions on one day, one source hard while another says easy or rest, and weeks more than 30% above the load that holds current fitness (7 x CTL).
- Expected fitness uses the usual 42-day model. It is left out when a session has no load.
- Without a `ctl` in `daily.csv`, current fitness is estimated from the load of the sessions in `activities.csv`. That needs 120 days of history, and the page calls it an estimate.

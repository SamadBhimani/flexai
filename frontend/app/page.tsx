"use client";
import { SearchSelect } from "../components/search-select";
import { Input } from "../components/primitives/input";
import React, { useEffect, useState } from "react";
import {
  Any,
  api,
  Brand,
  Button,
  Card,
  Empty,
  Field,
  Icon,
  Modal,
  Tag,
  defaultProfile,
  ExerciseFacts,
} from "../components/ui";
import { ProfileFields, profileSteps } from "../components/profile";
import Vision from "../components/vision";
import {
  LaunchScreen,
  WelcomeScreen,
  SetupScreen,
} from "../components/start-experience";
import { ThemeControl } from "../components/theme";
import Home from "../components/home";
import WorkoutTracker from "../components/workout-tracker";
import Community from "../components/community";
import ExerciseCreator from "../components/exercise-creator";
import QuickTutorial from "../components/quick-tutorial";
const nav = [
  ["Dashboard", "dashboard"],
  ["Workout", "workout"],
  ["My Program", "program"],
  ["AI Coach", "camera"],
  ["Video Analysis", "video"],
  ["Progress", "progress"],
  ["Exercise Library", "library"],
  ["AI Assistant", "assistant"],
  ["Community", "community"],
];
const descriptions: Record<string, string> = {
  Dashboard: "Your training, in perspective.",
  Workout: "Show up. Log the work. Build on it.",
  "My Program": "Consistent training. Purposeful progression.",
  "AI Coach": "See your movement. Understand your reps.",
  "Video Analysis": "A closer look at how you move.",
  Progress: "The work adds up.",
  "Exercise Library": "Every movement has a purpose.",
  "AI Assistant": "Better questions. Evidence-informed answers.",
  Profile: "Your training starts with you.",
  Settings: "Make FlexAI work for you.",
  Community: "Share the work. Encourage each other.",
};
export default function App() {
  const [launchDone, setLaunchDone] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialRun, setTutorialRun] = useState(0);
  const [welcomeSeen, setWelcomeSeen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const [user, setUser] = useState<Any | null>(null),
    [loading, setLoading] = useState(true),
    [page, setPage] = useState("Dashboard"),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [exercises, setExercises] = useState<Any[]>([]),
    [program, setProgram] = useState<Any | null>(null),
    [workouts, setWorkouts] = useState<Any[]>([]),
    [analytics, setAnalytics] = useState<Any>({
      series: [],
      records: [],
      muscles: {},
      workouts: 0,
      working_sets: 0,
      load_kg: 0,
    }),
    [chats, setChats] = useState<Any[]>([]),
    [analyses, setAnalyses] = useState<Any[]>([]),
    [recoveries, setRecoveries] = useState<Any[]>([]);
  const [sub, setSub] = useState<Any | null>(null),
    [detail, setDetail] = useState<Any | null>(null),
    [search, setSearch] = useState(""),
    [equipment, setEquipment] = useState("All"),
    [muscle, setMuscle] = useState("All"),
    [template, setTemplate] = useState(""),
    [question, setQuestion] = useState(""),
    [onboardStep, setOnboardStep] = useState(0),
    [draft, setDraft] = useState<Any>(defaultProfile),
    [preview, setPreview] = useState<Any | null>(null),
    [profileTab, setProfileTab] = useState(0),
    [deleteOpen, setDeleteOpen] = useState(false),
    [deletePassword, setDeletePassword] = useState("");
  const [edit, setEdit] = useState<Any | null>(null);
  const [metric, setMetric] = useState("load_kg"),
    [dateRange, setDateRange] = useState("all"),
    [progressExercise, setProgressExercise] = useState("all");
  const active = workouts.find((w) => !w.finished),
    byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const p = user?.profile || defaultProfile;
  const [recovery, setRecovery] = useState<Any>({
    date: new Date().toLocaleDateString("en-CA"),
    sleep: 8,
    fatigue: 3,
    soreness: 3,
    stress: 3,
    readiness: 3,
    resting_hr: null,
    hrv: null,
  });
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [page, user?.id, p.onboarded]);
  async function refresh() {
    const [pr, ws, an, cs, as, rs] = await Promise.all([
      api("/program"),
      api("/workouts"),
      api("/analytics"),
      api("/conversations"),
      api("/analyses"),
      api("/recovery"),
    ]);
    setProgram(pr);
    setWorkouts(ws);
    setAnalytics(an);
    setChats(cs);
    setAnalyses(as);
    setRecoveries(rs);
    if (pr && !template) setTemplate(pr.templates[0]?.name || "");
  }
  async function load(u: Any) {
    setUser(u);
    setDraft({ ...defaultProfile, ...u.profile });
    setExercises(await api("/exercises"));
    await refresh();
  }
  useEffect(() => {
    try {
      setWelcomeSeen(localStorage.getItem("flexai.welcomeSeen") === "true");
    } catch {}
    setRecoveringPassword(new URLSearchParams(location.search).has("reset"));
    const timer = setTimeout(() => setLaunchDone(true), 1200);
    return () => clearTimeout(timer);
  }, []);
  function enterApp(mode: string) {
    setAuthMode(mode);
    setWelcomeSeen(true);
    try {
      localStorage.setItem("flexai.welcomeSeen", "true");
    } catch {}
  }
  useEffect(() => {
    api("/me")
      .then(load)
      .catch((e) => {
        if (!e.message.includes("Sign in")) setError(e.message);
      })
      .finally(() => setLoading(false));
    function syncRoute() {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if ([...nav.map((n) => n[0]), "Profile", "Settings"].includes(hash))
        setPage(hash);
      else setPage("Dashboard");
    }
    syncRoute();
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);
  useEffect(() => {
    if (message) {
      const id = setTimeout(() => setMessage(""), 5500);
      return () => clearTimeout(id);
    }
  }, [message]);
  function go(x: string) {
    setPage(x);
    setSearch("");
    window.location.hash = encodeURIComponent(x);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function saveProfile(next: Any) {
    const result = await api("/profile", "PUT", next);
    setUser((u) => ({ ...u, profile: result }));
    setDraft(result);
    return result;
  }
  async function startWorkout(name = template || program?.templates[0]?.name) {
    if (active) {
      go("Workout");
      return;
    }
    await api("/workouts", "POST", { name, template: name });
    await refresh();
    go("Workout");
  }
  async function onboardingNext() {
    if (onboardStep < 1) {
      if (onboardStep === 0 && !draft.name.trim())
        throw Error("Enter your name");
      setOnboardStep(onboardStep + 1);
      return;
    }
    if (onboardStep === 1) {
      const r = await api("/program/preview", "POST", draft);
      setPreview(r);
      setOnboardStep(2);
      return;
    }
    await saveProfile({ ...draft, onboarded: false });
    await api("/program/generate", "POST");
    await saveProfile({ ...draft, onboarded: true });
    await refresh();
    go("Dashboard");
    setMessage("Your program is ready. Welcome to FlexAI.");
  }
  function formatLoad(kg: number) {
    return Math.round(p.units === "lb" ? kg * 2.20462262 : kg).toLocaleString();
  }
  function todayRoutine() {
    if (!program) return null;
    if (program.mode === "rolling") {
      const anchor = new Date(program.anchor + "T12:00:00"),
        today = new Date();
      const diff = Math.round(
        (new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
        ).getTime() -
          new Date(
            anchor.getFullYear(),
            anchor.getMonth(),
            anchor.getDate(),
          ).getTime()) /
          86400000,
      );
      return diff >= 0 && diff % 2 === 0 ? "Full Body" : "Rest";
    }
    return program.schedule[(new Date().getDay() + 6) % 7]?.workout;
  }
  if (!launchDone || loading) return <LaunchScreen />;
  if (!user && !welcomeSeen && !recoveringPassword)
    return (
      <WelcomeScreen
        onNext={() => enterApp("register")}
        onSignIn={() => enterApp("login")}
      />
    );
  if (!user)
    return (
      <Auth
        initialMode={authMode}
        onSuccess={(u) => run(() => load(u))}
        error={error}
        setError={setError}
      />
    );
  if (!p.onboarded)
    return (
      <SetupScreen
        step={onboardStep}
        draft={draft}
        setDraft={setDraft}
        exercises={exercises}
        preview={preview}
        busy={busy}
        error={error}
        onBack={() => {
          setError("");
          setOnboardStep(onboardStep - 1);
        }}
        onNext={() => run(onboardingNext)}
      />
    );
  return (
    <div
      className="app uncluttered-app"
      aria-busy={busy}
      data-tour-active={!p.tutorial_seen || tutorialOpen}
    >
      <div className="main-shell">
        <header className="topbar clean-topbar">
          <button
            className="brand-home"
            aria-label="FlexAI home"
            onClick={() => go("Dashboard")}
          >
            <Brand />
          </button>
          <div className="header-location">
            {page === "Dashboard" ? "Your training space" : page}
          </div>
          <div className="topbar-right">
            <button
              className="icon-button"
              aria-label="Community"
              onClick={() => go("Community")}
            >
              <Icon name="community" />
            </button>
            <button
              className="icon-button"
              aria-label="Settings"
              onClick={() => go("Settings")}
            >
              <Icon name="settings" />
            </button>
            <button
              className="icon-button"
              aria-label="Profile"
              onClick={() => go("Profile")}
            >
              <span className="avatar small">
                {p.name?.slice(0, 1).toUpperCase() || "F"}
              </span>
            </button>
          </div>
        </header>
        <main>
          {p.onboarded && (!p.tutorial_seen || tutorialOpen) && (
            <QuickTutorial
              key={tutorialRun}
              page={page}
              userId={user.id}
              busy={busy}
              onNavigate={go}
              onDone={() =>
                run(async () => {
                  await saveProfile({ ...p, tutorial_seen: true });
                  setTutorialOpen(false);
                })
              }
            />
          )}
          {page !== "Dashboard" && (
            <div className="page-heading">
              <div>
                <h1>
                  {page === "Dashboard"
                    ? `Let's build, ${p.name?.split(" ")[0] || "athlete"}.`
                    : page}
                </h1>
                <p>{descriptions[page]}</p>
              </div>
              {page === "Dashboard" && (
                <Button
                  onClick={() => run(() => startWorkout())}
                  disabled={busy || !program}
                >
                  <Icon name="plus" size={18} />
                  {active ? "Resume workout" : "Start workout"}
                </Button>
              )}
            </div>
          )}
          {error && (
            <div className="alert" role="alert">
              <span>{error}</span>
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <Icon name="close" size={18} />
              </button>
            </div>
          )}
          {message && (
            <div className="toast" role="status">
              <Icon name="check" />
              {message}
            </div>
          )}
          {page === "Dashboard" && (
            <Home
              exercises={exercises}
              analytics={analytics}
              workouts={workouts}
              name={p.name}
              program={program}
              today={todayRoutine()}
              active={active}
              busy={busy}
              onStart={(name) => run(() => startWorkout(name))}
              onNavigate={go}
            />
          )}
          {p.onboarded && page === "My Program" && (
            <>
              <div className="section-title">
                <div>
                  <h2>{program?.split || "No program yet"}</h2>
                </div>
                <Button
                  secondary
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      if (
                        program &&
                        !confirm(
                          "Replace the current program with a new program from your saved preferences? Workout history will remain.",
                        )
                      )
                        return;
                      await api("/program/generate", "POST");
                      await refresh();
                      setMessage("Program generated from saved preferences");
                    })
                  }
                >
                  Regenerate program
                </Button>
              </div>
              <Week program={program} />
              {program?.mode === "rolling" && (
                <p className="notice">
                  Rolling every other day from {program.anchor}. The current
                  week follows the saved anchor and continues across week
                  boundaries.
                </p>
              )}
              <div className="program-grid">
                {program?.templates.map((t: Any) => (
                  <Card key={t.name}>
                    <div className="section-title">
                      <h2>{t.name}</h2>
                      <Tag>~{t.estimated_minutes} MIN</Tag>
                    </div>
                    <p className="muted">
                      Warm-ups are separate. {program.philosophy}
                    </p>
                    <div className="table-scroll program-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Exercise</th>
                            <th>Working sets</th>
                            <th>Reps</th>
                            <th>Effort</th>
                            <th>Edit</th>
                          </tr>
                        </thead>
                        <tbody>
                          {t.items.map((i: Any, index: number) => {
                            const e = byId[i.exercise_id];
                            return (
                              <tr key={i.exercise_id}>
                                <td>
                                  <button
                                    className="exercise-name"
                                    onClick={() => setDetail(e)}
                                  >
                                    {e?.name}
                                  </button>
                                  <small>{i.reason}</small>
                                </td>
                                <td data-label="Sets">
                                  <button
                                    className="text-button"
                                    title="Edit set prescription"
                                    onClick={() =>
                                      setEdit({ ...i, template: t.name, index })
                                    }
                                  >
                                    {i.sets}
                                  </button>
                                </td>
                                <td data-label="Reps">
                                  <button
                                    className="text-button"
                                    title="Edit rep range"
                                    onClick={() =>
                                      setEdit({ ...i, template: t.name, index })
                                    }
                                  >
                                    {i.rep_min}–{i.rep_max}
                                  </button>
                                </td>
                                <td data-label="Effort">{i.rir}</td>
                                <td>
                                  <div className="row-actions">
                                    <button
                                      className="icon-button"
                                      title="Substitute exercise"
                                      onClick={() =>
                                        setSub({
                                          template: t.name,
                                          index,
                                          current: e,
                                          permanent: true,
                                        })
                                      }
                                    >
                                      <Icon name="swap" size={18} />
                                    </button>
                                    <button
                                      disabled={!index || busy}
                                      className="icon-button"
                                      title="Move earlier"
                                      onClick={() =>
                                        run(async () => {
                                          const order = t.items.map(
                                            (_: Any, j: number) => j,
                                          );
                                          [order[index - 1], order[index]] = [
                                            order[index],
                                            order[index - 1],
                                          ];
                                          await api(
                                            "/program/reorder",
                                            "POST",
                                            { template: t.name, order },
                                          );
                                          await refresh();
                                        })
                                      }
                                    >
                                      <Icon name="up" size={18} />
                                    </button>
                                    <button
                                      disabled={
                                        index === t.items.length - 1 || busy
                                      }
                                      className="icon-button"
                                      title="Move later"
                                      onClick={() =>
                                        run(async () => {
                                          const order = t.items.map(
                                            (_: Any, j: number) => j,
                                          );
                                          [order[index], order[index + 1]] = [
                                            order[index + 1],
                                            order[index],
                                          ];
                                          await api(
                                            "/program/reorder",
                                            "POST",
                                            { template: t.name, order },
                                          );
                                          await refresh();
                                        })
                                      }
                                    >
                                      <Icon name="down" size={18} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                ))}
              </div>
              {!program && (
                <Empty
                  title="Create your program"
                  text="Save your profile preferences, then generate a routine."
                />
              )}
              <Card>
                <h2>Weekly muscle involvement</h2>
                <p className="muted">
                  Direct working sets and estimated indirect involvement are
                  separate. Indirect contributions use a rough 0.5 weighting,
                  not a measured hypertrophic stimulus. Rolling schedules
                  average 3.5 sessions/week.
                </p>
                <div className="volume-grid">
                  {Object.entries(program?.volume || {}).map(([m, v]) => (
                    <div key={m}>
                      <strong>{m}</strong>
                      <span>
                        {(v as Any).direct} direct{" "}
                        <small>
                          + {(v as Any).indirect_estimate} estimated indirect
                        </small>
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
              <Omissions program={program} />
            </>
          )}
          {p.onboarded && page === "Community" && (
            <Community workouts={workouts} name={p.name || "FlexAI athlete"} />
          )}
          {page === "Workout" && (
            <WorkoutTracker
              program={program}
              workouts={workouts}
              exercises={exercises}
              onExerciseCreated={(exercise) =>
                setExercises((previous) => [...previous, exercise])
              }
              unit={p.units}
              busy={busy}
              run={run}
              refresh={refresh}
              notify={setMessage}
            />
          )}
          {p.onboarded && ["AI Coach", "Video Analysis"].includes(page) && (
            <Vision
              key={page}
              videoMode={page === "Video Analysis"}
              exercises={exercises}
              profile={p}
              onSave={(data: Any) =>
                run(async () => {
                  await api("/analyses", "POST", data);
                  await refresh();
                  setMessage("Measurements saved. No video was stored.");
                })
              }
              analyses={analyses}
              onDelete={(id: string) =>
                run(async () => {
                  await api("/analyses/" + id, "DELETE");
                  await refresh();
                })
              }
            />
          )}
          {p.onboarded && page === "Progress" && (
            <>
              <div className="filter-bar" data-tour="progress-filters">
                <Field label="Exercise">
                  <SearchSelect
                    value={progressExercise}
                    onChange={(e) => setProgressExercise(e.target.value)}
                  >
                    <option value="all">All exercises</option>
                    {exercises
                      .filter((e) =>
                        workouts.some((w) =>
                          w.sets.some((s: Any) => s.exercise_id === e.id),
                        ),
                      )
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                  </SearchSelect>
                </Field>
                <Field label="Metric">
                  <SearchSelect
                    value={metric}
                    onChange={(e) => setMetric(e.target.value)}
                  >
                    <option value="load_kg">Volume load (kg)</option>
                    <option value="sets">Working sets</option>
                    <option value="minutes">Session minutes</option>
                    <option value="reps">Total reps</option>
                  </SearchSelect>
                </Field>
                <Field label="Date range">
                  <SearchSelect
                    value={dateRange}
                    onChange={(e) => setDateRange(e.target.value)}
                  >
                    <option value="all">All time</option>
                    <option value="30">Last 30 days</option>
                    <option value="90">Last 90 days</option>
                  </SearchSelect>
                </Field>
              </div>
              <Card>
                <div className="section-title">
                  <h2>Recorded performance</h2>
                  <Tag>YOUR DATA</Tag>
                </div>
                <Chart
                  series={(progressExercise === "all"
                    ? analytics.series
                    : workouts
                        .filter((w) => w.finished)
                        .map((w) => {
                          const ss = w.sets.filter(
                            (s: Any) =>
                              s.exercise_id === progressExercise && !s.warmup,
                          );
                          return {
                            date: w.finished.slice(0, 10),
                            sets: ss.length,
                            reps: ss.reduce(
                              (a: number, s: Any) => a + s.reps,
                              0,
                            ),
                            load_kg: ss.reduce(
                              (a: number, s: Any) =>
                                a +
                                s.weight *
                                  (s.unit === "lb" ? 0.45359237 : 1) *
                                  s.reps,
                              0,
                            ),
                          };
                        })
                  ).filter(
                    (x: Any) =>
                      dateRange === "all" ||
                      new Date(x.date).getTime() >
                        Date.now() - Number(dateRange) * 86400000,
                  )}
                  metric={metric}
                />
              </Card>
              <div className="two-col">
                <Card>
                  <h2>Personal records</h2>
                  <p className="muted">
                    Best logged load, then repetitions. Estimated 1RM uses Epley
                    for sets of 12 reps or fewer; it is not a tested maximum.
                  </p>
                  {analytics.records.map((r: Any) => (
                    <div className="list-row" key={r.exercise}>
                      <span>
                        {r.exercise}
                        <small>
                          {new Date(r.date).toLocaleDateString()}{" "}
                          {r.estimated_1rm_kg
                            ? `· est. 1RM ${formatLoad(r.estimated_1rm_kg)} ${p.units}`
                            : ""}
                        </small>
                      </span>
                      <strong>
                        {formatLoad(r.kg)} × {r.reps}
                      </strong>
                    </div>
                  ))}
                  {!analytics.records.length && (
                    <Empty
                      title="Earn your first record"
                      text="Records come from your completed workouts."
                    />
                  )}
                </Card>
                <Card>
                  <h2>Direct working-set distribution</h2>
                  <p className="muted">
                    Actual logged sets, excluding warm-ups.
                  </p>
                  {!Object.keys(analytics.muscles).length && (
                    <p className="distribution-empty">
                      Your logged working sets will show which muscles you
                      train.
                    </p>
                  )}
                  {Object.entries(analytics.muscles).map(([m, n]) => (
                    <div className="muscle-bar" key={m}>
                      <span>{m}</span>
                      <div>
                        <i
                          style={{
                            width: `${(Number(n) / Math.max(...Object.values(analytics.muscles).map(Number), 1)) * 100}%`,
                          }}
                        />
                      </div>
                      <strong>{String(n)}</strong>
                    </div>
                  ))}
                </Card>
              </div>
              <Card data-tour="recovery">
                <h2>Recovery check-in</h2>
                <p className="muted">
                  Self-reported context, not a physiological recovery score.
                  Apple Health access is not available in this web app.
                </p>
                <div className="form-grid">
                  <Field label="Date">
                    <Input
                      type="date"
                      value={recovery.date}
                      onChange={(e) =>
                        setRecovery({ ...recovery, date: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Sleep (hours)">
                    <Input
                      type="number"
                      min="0"
                      max="24"
                      step="0.5"
                      value={recovery.sleep}
                      onChange={(e) =>
                        setRecovery({ ...recovery, sleep: +e.target.value })
                      }
                    />
                  </Field>
                  {["fatigue", "soreness", "stress", "readiness"].map((k) => (
                    <Field key={k} label={`${k} · 1 low, 5 high`}>
                      <SearchSelect
                        value={recovery[k]}
                        onChange={(e) =>
                          setRecovery({ ...recovery, [k]: +e.target.value })
                        }
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </SearchSelect>
                    </Field>
                  ))}
                  {["resting_hr", "hrv"].map((k) => (
                    <Field
                      key={k}
                      label={
                        k === "hrv"
                          ? "HRV (ms, optional)"
                          : "Resting HR (bpm, optional)"
                      }
                    >
                      <Input
                        type="number"
                        value={recovery[k] ?? ""}
                        onChange={(e) =>
                          setRecovery({
                            ...recovery,
                            [k]: e.target.value ? +e.target.value : null,
                          })
                        }
                      />
                    </Field>
                  ))}
                </div>
                <Button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("/recovery", "POST", recovery);
                      await refresh();
                      setMessage("Check-in saved");
                    })
                  }
                >
                  Save check-in
                </Button>
                <div className="recovery-history">
                  {recoveries
                    .slice(-5)
                    .reverse()
                    .map((r) => (
                      <div className="list-row" key={r.id}>
                        <strong>{r.date}</strong>
                        <span>
                          {r.sleep ?? "—"} h sleep · fatigue {r.fatigue}/5 ·
                          readiness {r.readiness}/5
                        </span>
                      </div>
                    ))}
                </div>
              </Card>
            </>
          )}
          {p.onboarded && page === "Exercise Library" && (
            <>
              <ExerciseCreator
                onCreated={(exercise) =>
                  setExercises((previous) => [...previous, exercise])
                }
              />
              <div className="filter-bar">
                <div className="search">
                  <Icon name="search" />
                  <Input
                    placeholder="Search exercises or movement patterns"
                    aria-label="Search exercises"
                    data-tour="exercise-search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <SearchSelect
                  aria-label="Filter equipment"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                >
                  <option value="All">All equipment</option>
                  {[
                    "machine",
                    "cable",
                    "dumbbells",
                    "barbell",
                    "smith",
                    "pullup",
                    "bodyweight",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </SearchSelect>
                <SearchSelect
                  aria-label="Filter muscle"
                  value={muscle}
                  onChange={(e) => setMuscle(e.target.value)}
                >
                  <option value="All">All muscles</option>
                  {Array.from(new Set(exercises.flatMap((e) => e.primary))).map(
                    (x) => (
                      <option key={String(x)}>{String(x)}</option>
                    ),
                  )}
                </SearchSelect>
              </div>
              <p className="muted">
                {exercises.filter((e) => !e.custom).length} catalog exercises ·{" "}
                {exercises.filter((e) => e.custom).length} custom · Tracking
                availability shown individually
              </p>
              {!exercises.some(
                (e) =>
                  (equipment === "All" || e.equipment.includes(equipment)) &&
                  (muscle === "All" || e.primary.includes(muscle)) &&
                  (e.name + " " + e.pattern)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              ) && (
                <Empty
                  title="No matching exercises"
                  text="Try another movement name or clear the filters."
                  action={
                    <Button
                      secondary
                      onClick={() => {
                        setSearch("");
                        setEquipment("All");
                        setMuscle("All");
                      }}
                    >
                      Clear filters
                    </Button>
                  }
                />
              )}
              <div className="exercise-grid">
                {exercises
                  .filter(
                    (e) =>
                      (equipment === "All" ||
                        e.equipment.includes(equipment)) &&
                      (muscle === "All" || e.primary.includes(muscle)) &&
                      (e.name + " " + e.pattern)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                  )
                  .map((e) => (
                    <Card key={e.id}>
                      <div className="exercise-favorite">
                        <button
                          aria-label={`${p.favorites.includes(e.id) ? "Unfavorite" : "Favorite"} ${e.name}`}
                          aria-pressed={p.favorites.includes(e.id)}
                          title={
                            p.favorites.includes(e.id)
                              ? "Remove favorite"
                              : "Favorite exercise"
                          }
                          className={`icon-button ${p.favorites.includes(e.id) ? "lime" : ""}`}
                          onClick={() =>
                            run(async () => {
                              await saveProfile({
                                ...p,
                                favorites: p.favorites.includes(e.id)
                                  ? p.favorites.filter(
                                      (x: string) => x !== e.id,
                                    )
                                  : [...p.favorites, e.id],
                              });
                            })
                          }
                        >
                          <Icon name="star" size={18} />
                        </button>
                      </div>
                      <button
                        className="exercise-name"
                        onClick={() => setDetail(e)}
                      >
                        {e.name}
                      </button>
                      <p className="muted">
                        {e.primary.join(" · ")}{" "}
                        <span className="text-separator">/</span>{" "}
                        {e.equipment.join(", ")}
                      </p>
                      <Tag accent={e.tracking !== "Manual logging"}>
                        {e.tracking}
                      </Tag>
                      <p className="small-text muted">{e.function}</p>
                      <button
                        className="text-button"
                        onClick={() => setDetail(e)}
                      >
                        Technique & alternatives
                      </button>
                    </Card>
                  ))}
              </div>
            </>
          )}
          {p.onboarded && page === "AI Assistant" && (
            <div className="assistant-layout">
              <Card>
                <div className="section-title">
                  <h2>Your training companion</h2>
                  <Tag>CURATED FALLBACK</Tag>
                </div>
                <p className="notice">
                  Uses authored rules, your workout count, and a small verified
                  research library. Open-ended generative AI and live literature
                  retrieval are not enabled.
                </p>
                <div className="suggestions">
                  {[
                    "Do I need to train to failure?",
                    "Is full body better than a split?",
                    "Do I have to use 8-12 reps?",
                    "Review my workout progression",
                  ].map((q) => (
                    <button key={q} onClick={() => setQuestion(q)}>
                      {q}
                    </button>
                  ))}
                </div>
                <div className="conversation">
                  {chats.map((c) => (
                    <div className="chat-turn" key={c.id}>
                      <div className="user-question">
                        <span className="avatar small">
                          {p.name?.slice(0, 1) || "F"}
                        </span>
                        {c.question}
                      </div>
                      <div className="coach-answer">
                        <span className="ai-avatar">
                          <Icon name="assistant" size={17} />
                        </span>
                        <div>
                          <p>{c.answer}</p>
                          <Tag>{c.evidence}</Tag>
                          {c.citations.map((paper: Any) => (
                            <details key={paper.id}>
                              <summary>
                                Supporting research ·{" "}
                                {paper.authors.split(",")[0]} ({paper.year})
                              </summary>
                              <p>{paper.title}</p>
                              <p className="muted">{paper.limitations}</p>
                              <a
                                href={paper.url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Read publication · PMID {paper.pmid}
                              </a>
                            </details>
                          ))}
                          <small>{c.limitations}</small>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <form
                  className="ask-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      const r = await api("/assistant", "POST", { question });
                      setChats([...chats, r]);
                      setQuestion("");
                    });
                  }}
                >
                  <Input
                    aria-label="Ask a training question"
                    value={question}
                    maxLength={3000}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask about your training…"
                    required
                    minLength={2}
                  />
                  <Button disabled={busy || question.length < 2} type="submit">
                    Ask coach
                  </Button>
                </form>
              </Card>
            </div>
          )}
          {p.onboarded && page === "Profile" && (
            <Card data-tour="profile">
              <div className="section-title">
                <div>
                  <h2>Your preferences</h2>
                  <p className="muted">
                    Save profile edits, then explicitly regenerate your program
                    to apply programming changes.
                  </p>
                </div>
                <Tag>{user.email}</Tag>
              </div>
              <div className="tabs" aria-label="Profile sections">
                {profileSteps.slice(0, 4).map((s, i) => (
                  <button
                    className={profileTab === i ? "selected" : ""}
                    key={s}
                    onClick={() => setProfileTab(i)}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <ProfileFields
                p={draft}
                set={setDraft}
                step={profileTab}
                exercises={exercises}
              />
              <Button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await saveProfile(draft);
                    setMessage(
                      "Profile saved. Regenerate your program when you want to apply these changes.",
                    );
                  })
                }
              >
                Save preferences
              </Button>
            </Card>
          )}
          {p.onboarded && page === "Settings" && (
            <>
              <ThemeControl />
              <Card>
                <h2>Getting started</h2>
                <p className="muted">
                  Walk through every feature and try the real controls.
                </p>
                <Button
                  secondary
                  onClick={() => {
                    try {
                      sessionStorage.removeItem(
                        `flexai-guided-tour-v2:${user.id}`,
                      );
                    } catch {}
                    setTutorialRun((value) => value + 1);
                    setTutorialOpen(true);
                    go("Dashboard");
                  }}
                >
                  Start interactive tutorial
                </Button>
              </Card>
              <div className="two-col" data-tour="settings">
                <Card>
                  <h2>Training & camera</h2>
                  <Field label="Camera">
                    <SearchSelect
                      value={p.camera}
                      onChange={(e) =>
                        run(async () => {
                          await saveProfile({ ...p, camera: e.target.value });
                        })
                      }
                    >
                      <option value="user">Front-facing camera</option>
                      <option value="environment">Rear-facing camera</option>
                    </SearchSelect>
                  </Field>
                  <Field label="Coaching frequency">
                    <SearchSelect
                      value={p.coaching}
                      onChange={(e) =>
                        run(async () => {
                          await saveProfile({ ...p, coaching: e.target.value });
                        })
                      }
                    >
                      {["Quiet", "Balanced", "Frequent"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </SearchSelect>
                  </Field>
                  <label className="check-field">
                    <Input
                      type="checkbox"
                      checked={p.voice}
                      onChange={(e) =>
                        run(async () => {
                          await saveProfile({ ...p, voice: e.target.checked });
                        })
                      }
                    />{" "}
                    Spoken rep feedback
                  </label>
                  <p className="muted">
                    Uses the browser’s speech engine. Camera permission is
                    requested only when you start a session.
                  </p>
                </Card>
                <Card>
                  <h2>AI provider</h2>
                  <Tag>DETERMINISTIC FALLBACK ACTIVE</Tag>
                  <p className="muted">
                    No provider receives your profile, workout history, camera
                    data, or API credentials. Gemini/LangGraph integration is
                    unavailable in this release. API keys must be configured on
                    the server when adding a provider.
                  </p>
                  <h3>Privacy</h3>
                  <p className="muted">
                    Pose inference runs locally after model assets load. Videos
                    are never uploaded. Saving rep measurements requires a
                    separate consent checkbox.
                  </p>
                </Card>
                <Card>
                  <h2>Your data</h2>
                  <p className="muted">
                    Export your profile, programs, workout history,
                    conversations, recovery and saved measurements as JSON.
                  </p>
                  <a className="button secondary" href="/api/export" download>
                    <Icon name="download" size={18} />
                    Export all my data
                  </a>
                  <h3>Import Strong CSV</h3>
                  <p className="muted">
                    Requires Date, Workout Name, Exercise Name, Weight and Reps
                    columns. Exact catalog names are matched; unrecognized
                    exercises are reported. Default weight unit: kg.
                  </p>
                  <Input
                    type="file"
                    accept=".csv,text/csv"
                    aria-label="Import Strong CSV"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      run(async () => {
                        const fd = new FormData();
                        fd.append("file", f);
                        const r = await api("/import/strong", "POST", fd);
                        await refresh();
                        setMessage(
                          `${r.imported} workouts imported, ${r.duplicates} duplicates, ${r.skipped.length} unmapped rows`,
                        );
                        if (r.skipped.length)
                          setError(
                            r.skipped
                              .map((x: Any) => `Row ${x.row}: ${x.reason}`)
                              .join("; "),
                          );
                      });
                      e.target.value = "";
                    }}
                  />
                </Card>
                <Card>
                  <h2>Account</h2>
                  <p className="muted">Signed in as {user.email}</p>
                  <Button
                    secondary
                    onClick={() =>
                      run(async () => {
                        await api("/auth/logout", "POST");
                        location.reload();
                      })
                    }
                  >
                    <Icon name="logout" size={18} />
                    Log out
                  </Button>
                  <h3>Delete account</h3>
                  <p className="muted">
                    Permanently removes your profile and every record stored by
                    FlexAI.
                  </p>
                  <Button secondary danger onClick={() => setDeleteOpen(true)}>
                    <Icon name="trash" size={18} />
                    Delete my account
                  </Button>
                </Card>
              </div>
            </>
          )}
        </main>
        <footer>
          FlexAI <span>Train with intent. Progress with evidence.</span>
          <span>LOCAL EDITION · 0.1</span>
        </footer>
      </div>
      <nav className="bottom-navigation" aria-label="Main navigation">
        {[
          ["Dashboard", "Home", "dashboard"],
          ["Workout", "Workout", "workout"],
          ["My Program", "Program", "program"],
          ["Progress", "Progress", "progress"],
          ["Profile", "Profile", "profile"],
        ].map(([destination, label, icon]) => (
          <button
            key={destination}
            className={page === destination ? "active" : ""}
            aria-current={page === destination ? "page" : undefined}
            onClick={() => go(destination)}
          >
            <Icon name={icon} size={21} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {edit && (
        <Modal
          title="Edit working-set prescription"
          close={() => setEdit(null)}
        >
          <p className="muted">
            {byId[edit.exercise_id]?.name} · Warm-ups remain separate. FBEOD
            keeps one working set per exercise.
          </p>
          <div className="form-grid">
            {[
              ["sets", "Working sets"],
              ["rep_min", "Minimum reps"],
              ["rep_max", "Maximum reps"],
              ["rest_seconds", "Rest (seconds)"],
            ].map(([key, label]) => (
              <Field key={key} label={label}>
                <Input
                  type="number"
                  value={edit[key]}
                  onChange={(e) => setEdit({ ...edit, [key]: +e.target.value })}
                />
              </Field>
            ))}
          </div>
          <Button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("/program/prescription", "PUT", {
                  template: edit.template,
                  index: edit.index,
                  sets: edit.sets,
                  rep_min: edit.rep_min,
                  rep_max: edit.rep_max,
                  rest_seconds: edit.rest_seconds,
                });
                await refresh();
                setEdit(null);
                setMessage("Working-set prescription saved");
              })
            }
          >
            Save prescription
          </Button>
        </Modal>
      )}
      {sub && (
        <Modal
          title="Find a purposeful substitute"
          close={() => {
            setSub(null);
            setSearch("");
          }}
        >
          <p className="muted">
            Replacing {sub.current.name}. Only exercises with the same
            programming role are shown.
          </p>
          <Field label="Search alternatives">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by exercise name…"
            />
          </Field>
          <Field label="Scope">
            <SearchSelect
              value={sub.permanent ? "permanent" : "session"}
              onChange={(e) =>
                setSub({
                  ...sub,
                  permanent: e.target.value === "permanent",
                  workout_id: active?.id,
                })
              }
            >
              <option value="permanent">Permanently update routine</option>
              {active && (
                <option value="session">This active session only</option>
              )}
            </SearchSelect>
          </Field>
          {exercises
            .filter(
              (e) =>
                e.role === sub.current.role &&
                e.id !== sub.current.id &&
                e.name.toLowerCase().includes(search.toLowerCase()) &&
                e.equipment.every(
                  (x: string) => p.equipment.includes(x) || x === "bodyweight",
                ) &&
                !p.disliked.includes(e.id),
            )
            .map((e) => (
              <div className="sub-option" key={e.id}>
                <div className="section-title">
                  <h3>{e.name}</h3>
                  <Tag accent>Same programming role</Tag>
                </div>
                <p className="muted small-text">
                  {e.primary.join(", ")} · {e.equipment.join(", ")}
                </p>
                <details className="alternative-details">
                  <summary>Technique & exercise details</summary>
                  <ExerciseFacts e={e} />
                </details>
                <p className="muted">
                  Different equipment and setup alter stability and resistance.
                  History remains independent.
                </p>
                <p className="muted">
                  Previous best:{" "}
                  {(() => {
                    const ss = workouts
                      .filter((w) => w.finished)
                      .flatMap((w) => w.sets)
                      .filter((s: Any) => s.exercise_id === e.id && !s.warmup);
                    return ss.length
                      ? ss.at(-1).weight +
                          " " +
                          ss.at(-1).unit +
                          " × " +
                          ss.at(-1).reps
                      : "No logged performance";
                  })()}
                </p>
                <Button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("/program/substitute", "POST", {
                        template: sub.template,
                        index: sub.index,
                        exercise_id: e.id,
                        permanent: sub.permanent,
                        workout_id: sub.workout_id,
                      });
                      await refresh();
                      setSub(null);
                      setSearch("");
                      setMessage(
                        "Exercise replaced. Independent history preserved.",
                      );
                    })
                  }
                >
                  Use this exercise
                </Button>
              </div>
            ))}
        </Modal>
      )}
      {detail && (
        <Modal title={detail.name} close={() => setDetail(null)}>
          <ExerciseFacts e={detail} />
          <h3>Functional alternatives</h3>
          {detail.alternatives.map((id: string) => (
            <button
              key={id}
              className="history-row"
              onClick={() => setDetail(byId[id])}
            >
              <span>{byId[id]?.name}</span>
              <Icon name="chevron" size={16} />
            </button>
          ))}
        </Modal>
      )}
      {deleteOpen && (
        <Modal
          title="Permanently delete your account?"
          close={() => setDeleteOpen(false)}
        >
          <p>
            This removes all your FlexAI data. Export anything you want to keep
            first.
          </p>
          <Field label="Confirm your password">
            <Input
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </Field>
          <Button
            danger
            disabled={busy || !deletePassword}
            onClick={() =>
              run(async () => {
                await api("/account", "DELETE", { password: deletePassword });
                location.reload();
              })
            }
          >
            Delete account and all data
          </Button>
        </Modal>
      )}
    </div>
  );
}
function Auth({
  initialMode = "login",
  onSuccess,
  error,
  setError,
}: {
  initialMode?: string;
  onSuccess: (u: Any) => void;
  error: string;
  setError: (s: string) => void;
}) {
  const [mode, setMode] = useState(initialMode),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [token, setToken] = useState("");
  useEffect(() => {
    const t = new URLSearchParams(location.search).get("reset");
    if (t) {
      setToken(t);
      setMode("reset");
    }
  }, []);
  return (
    <div className="auth-layout">
      <div className="auth-story">
        <Brand />
        <div className="auth-story-content">
          <h1>
            Less guesswork.
            <br />
            More <em>progress.</em>
          </h1>
          <p>
            A training space built for the work that matters.
            <br />
            Purposeful programs. Effort you can track. Coaching grounded in
            evidence.
          </p>
          <div className="training-principles">
            <div>
              <span>PROGRAM</span>
              <strong>Train with purpose.</strong>
            </div>
            <div>
              <span>TRACK</span>
              <strong>Know your baseline.</strong>
            </div>
            <div>
              <span>PROGRESS</span>
              <strong>Build on your work.</strong>
            </div>
          </div>
          <div className="auth-points">
            <span>
              <Icon name="check" size={16} />
              Your data, your account
            </span>
            <span>
              <Icon name="check" size={16} />
              No fabricated metrics
            </span>
          </div>
        </div>
        <span className="auth-footer">
          TRAIN WITH INTENT. PROGRESS WITH EVIDENCE.
        </span>
      </div>
      <div className="auth-form-panel">
        <div className="auth-form">
          <h2>
            {mode === "register"
              ? "Build your starting point."
              : mode === "recover"
                ? "Get back to your training."
                : mode === "reset"
                  ? "Choose a new password."
                  : "Welcome back."}
          </h2>
          <p className="muted">
            {mode === "register"
              ? "Create an account. Make your training personal."
              : mode === "login"
                ? "Your next session is a chance to move forward."
                : "Secure password recovery for your account."}
          </p>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {notice && <p className="notice">{notice}</p>}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                if (mode === "recover") {
                  const r = await api("/auth/recovery", "POST", { email });
                  setNotice(r.message);
                } else if (mode === "reset") {
                  const r = await api("/auth/reset", "POST", {
                    token,
                    password,
                  });
                  setNotice(r.message);
                  setMode("login");
                  history.replaceState(null, "", "/");
                } else {
                  const u = await api("/auth/" + mode, "POST", {
                    email,
                    password,
                  });
                  onSuccess(u);
                }
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {mode !== "reset" && (
              <Field label="Email address">
                <Input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </Field>
            )}
            {mode !== "recover" && (
              <Field label="Password">
                <Input
                  type="password"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  required
                  minLength={12}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 12 characters"
                />
              </Field>
            )}
            {mode === "login" && (
              <button
                type="button"
                className="text-button forgot"
                onClick={() => {
                  setMode("recover");
                  setError("");
                }}
              >
                Forgot password?
              </button>
            )}
            <Button type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "register"
                  ? "Create my account"
                  : mode === "recover"
                    ? "Send recovery link"
                    : mode === "reset"
                      ? "Update password"
                      : "Sign in"}
            </Button>
          </form>
          <div className="auth-switch">
            {mode === "login" ? "New to FlexAI?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
                setNotice("");
              }}
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </div>
          <div className="auth-privacy">
            <Icon name="check" size={17} />
            <span>
              Private workout history. On-device camera analysis.
              <br />
              Your training stays yours.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
function Week({ program }: { program: Any | null }) {
  if (!program) return null;
  let schedule = program.schedule;
  if (program.mode === "rolling") {
    const today = new Date(),
      monday = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - ((today.getDay() + 6) % 7),
      );
    const anchor = new Date(program.anchor + "T00:00:00");
    schedule = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      const diff = Math.round(
        (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
          Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())) /
          86400000,
      );
      return {
        day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
        workout: diff >= 0 && diff % 2 === 0 ? "Full Body" : "Rest",
      };
    });
  }
  return (
    <div className="week">
      {schedule.map((d: Any, i: number) => (
        <div
          key={d.day}
          className={`${d.workout !== "Rest" ? "training" : ""} ${i === (new Date().getDay() + 6) % 7 ? "today" : ""}`}
        >
          <span>{d.day}</span>
          <strong>
            {d.workout === "Rest" ? (
              <span className="rest-dash">—</span>
            ) : (
              <Icon name="workout" size={20} />
            )}
          </strong>
          <small>{d.workout}</small>
        </div>
      ))}
    </div>
  );
}

function Omissions({ program }: { program: Any | null }) {
  return program?.omitted.length ? (
    <details className="omissions">
      <summary>
        {program.omitted.length} movement slots omitted or optional · Review
        time & equipment tradeoffs
      </summary>
      <p>
        Essential movements are prioritized within your time budget. No
        alternating full-body routines were created.
      </p>
      <ul>
        {program.omitted.map((x: string, i: number) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </details>
  ) : null;
}
function Chart({ series, metric }: { series: Any[]; metric: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const labels: Record<string, string> = {
    load_kg: "Volume load (kg)",
    sets: "Working sets",
    minutes: "Session minutes",
    reps: "Total reps",
  };
  const label = labels[metric] || metric;
  if (!series.length)
    return (
      <Empty
        title="Your effort will take shape here"
        text="Log and finish a workout to start building your chart."
      />
    );
  const values = series.map((x) => Number(x[metric] || 0)),
    max = Math.max(...values, 1);
  const x = (i: number) =>
    values.length === 1 ? 370 : 40 + (i * 660) / (values.length - 1);
  const y = (v: number) => 180 - (v / max) * 145;
  return (
    <div className="chart">
      <div className="chart-tooltip" aria-live="polite">
        {hover !== null
          ? `${series[hover].date} · ${values[hover].toLocaleString(undefined, { maximumFractionDigits: 1 })} · ${label}`
          : `${label} · ${series.length} recorded ${series.length === 1 ? "session" : "sessions"}`}
      </div>
      <div className="chart-plot">
        <div className="chart-scale" aria-hidden="true">
          <span>
            {max.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          <span>
            {(max / 2).toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          <span>0</span>
        </div>
        <svg
          viewBox="0 0 740 220"
          role="img"
          aria-label={`Recorded ${label} over ${series.length} workouts`}
        >
          {[0, 0.5, 1].map((v) => (
            <line
              key={v}
              x1="40"
              x2="710"
              y1={y(max * v)}
              y2={y(max * v)}
              stroke="var(--border)"
              strokeDasharray={v === 0 ? undefined : "3 5"}
            />
          ))}
          <polyline
            points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
            fill="none"
            stroke="var(--text)"
            strokeWidth="2.5"
          />
          {values.map((v, i) => (
            <circle
              key={i}
              tabIndex={0}
              role="button"
              aria-label={`${series[i].date}: ${v} ${label}`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => setHover(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setHover(i);
              }}
              cx={x(i)}
              cy={y(v)}
              r={hover === i ? 7 : 5}
              fill="var(--text)"
            />
          ))}
        </svg>
      </div>
      <div className="chart-dates">
        <span>{series[0].date}</span>
        {series.length > 1 && <span>{series.at(-1)?.date}</span>}
      </div>
      <details className="chart-data">
        <summary>View data table</summary>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>{label}</th>
              </tr>
            </thead>
            <tbody>
              {series.map((row, i) => (
                <tr key={i}>
                  <td>{row.date}</td>
                  <td>
                    {values[i].toLocaleString(undefined, {
                      maximumFractionDigits: 1,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

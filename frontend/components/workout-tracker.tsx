"use client";
import { Input } from "./primitives/input";
import { useEffect, useState } from "react";
import { Any, api, Button, Card, Empty, Field, Icon, Modal, Tag } from "./ui";
import ExerciseCreator from "./exercise-creator";

type Run = (fn: () => Promise<void>) => Promise<void>;
const itemFor = (id: string) => ({
  exercise_id: id,
  sets: 2,
  rep_min: 6,
  rep_max: 10,
  rest_seconds: 90,
  rir: "Self-selected effort",
  reason: "User-selected exercise",
});
export function clock(seconds: number) {
  const n = Math.max(0, Math.floor(seconds));
  return n >= 3600
    ? `${Math.floor(n / 3600)}:${String(Math.floor(n / 60) % 60).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`
    : `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}

export default function WorkoutTracker({
  program,
  workouts,
  exercises,
  unit,
  busy,
  run,
  refresh,
  notify,
  onExerciseCreated,
}: {
  program: Any | null;
  workouts: Any[];
  exercises: Any[];
  unit: string;
  busy: boolean;
  run: Run;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
  onExerciseCreated: (exercise: Any) => void;
}) {
  const [routinesLoading, setRoutinesLoading] = useState(true);
  const [routinesError, setRoutinesError] = useState("");
  const [routines, setRoutines] = useState<Any[]>([]),
    [tab, setTab] = useState("recommended"),
    [editor, setEditor] = useState<Any | null>(null),
    [editorError, setEditorError] = useState(""),
    [history, setHistory] = useState(false),
    [selectedHistory, setSelectedHistory] = useState(""),
    [tick, setTick] = useState(Date.now()),
    [addOpen, setAddOpen] = useState(false),
    [pickerQuery, setPickerQuery] = useState("");
  const active = workouts.find((w) => !w.finished),
    byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  async function loadRoutines() {
    setRoutinesLoading(true);
    setRoutinesError("");
    try {
      setRoutines(await api("/routines"));
    } catch (error) {
      setRoutinesError(
        error instanceof Error
          ? error.message
          : "Could not load your routines.",
      );
    } finally {
      setRoutinesLoading(false);
    }
  }
  useEffect(() => {
    void loadRoutines();
  }, []);
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const completed = workouts
    .filter((w) => w.finished)
    .slice()
    .reverse();
  const timerStart =
    active?.timer_started_at === undefined
      ? active?.started
      : active?.timer_started_at;
  const paused = !!active && !timerStart;
  const elapsed = active
    ? Number(active.elapsed_seconds || 0) +
      (timerStart ? Math.max(0, (tick - Date.parse(timerStart)) / 1000) : 0)
    : 0;
  const remaining = active?.rest_ends_at
    ? Math.max(0, (Date.parse(active.rest_ends_at) - tick) / 1000)
    : Number(active?.rest_remaining_seconds || 0);
  function openEditor(seed?: Any) {
    setEditorError("");
    setEditor(
      seed ? JSON.parse(JSON.stringify(seed)) : { name: "", items: [] },
    );
  }
  async function start(routine: Any, custom = false) {
    await api("/workouts", "POST", {
      name: routine.name,
      template: custom ? "" : routine.name,
      routine_id: custom ? routine.id : null,
    });
    await refresh();
    setHistory(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function changeSession(items: Any[]) {
    if (!active) return;
    await api(`/workouts/${active.id}/routine`, "PUT", {
      name: active.name,
      items,
    });
    await refresh();
  }
  async function saveRoutine(data: Any) {
    setEditorError("");
    try {
      if (editor?.session) {
        await api(`/workouts/${active!.id}/routine`, "PUT", {
          name: data.name,
          items: data.items,
        });
        await refresh();
      } else {
        await api(
          editor?.id ? `/routines/${editor.id}` : "/routines",
          editor?.id ? "PUT" : "POST",
          { name: data.name, items: data.items },
        );
        setRoutines(await api("/routines"));
        setTab("mine");
      }
      setEditor(null);
      notify(editor?.session ? "Session updated" : "Your routine is saved");
    } catch (e) {
      setEditorError((e as Error).message);
      throw e;
    }
  }
  return (
    <div
      className="workout-tracker"
      data-tour={active && !history ? "workout-session" : undefined}
    >
      <div className="tracker-tabs tabs" data-tour="workout-tabs">
        <button
          className={!history ? "selected" : ""}
          aria-pressed={!history}
          onClick={() => setHistory(false)}
        >
          {active ? "Active workout" : "Start a workout"}
        </button>
        <button
          className={history ? "selected" : ""}
          aria-pressed={history}
          onClick={() => setHistory(true)}
        >
          History
        </button>
      </div>
      {history ? (
        <div className="history-layout">
          <Card>
            <h2>Completed workouts</h2>
            {completed.length ? (
              completed.map((w) => (
                <button
                  key={w.id}
                  className="history-row"
                  onClick={() => setSelectedHistory(w.id)}
                >
                  <span>
                    {w.name}
                    <small>
                      {new Date(w.finished).toLocaleDateString()} ·{" "}
                      {w.sets.filter((s: Any) => !s.warmup).length} sets
                      {w.elapsed_seconds !== undefined
                        ? ` · ${clock(w.elapsed_seconds)}`
                        : ""}
                    </small>
                  </span>
                  <Icon name="chevron" size={16} />
                </button>
              ))
            ) : (
              <Empty
                title="Your history starts here"
                text="Finish a workout to save your sets and session time."
              />
            )}
          </Card>
          {(() => {
            const w =
              completed.find((w) => w.id === selectedHistory) || completed[0];
            return w ? (
              <Card>
                <h2>{w.name}</h2>
                <p className="muted">
                  {new Date(w.finished).toLocaleString()}{" "}
                  {w.elapsed_seconds !== undefined &&
                    `· ${clock(w.elapsed_seconds)} training time`}
                </p>
                {w.sets.map((s: Any) => (
                  <div className="list-row" key={s.id}>
                    <span>
                      {byId[s.exercise_id]?.name}
                      <small>{s.warmup ? "Warm-up" : "Working set"}</small>
                    </span>
                    <strong>
                      {s.weight} {s.unit} × {s.reps}
                    </strong>
                  </div>
                ))}
              </Card>
            ) : null;
          })()}
        </div>
      ) : active ? (
        <>
          <section className="session-header">
            <div>
              <Tag accent>{paused ? "PAUSED" : "WORKOUT IN PROGRESS"}</Tag>
              <h2>{active.name}</h2>
              <p>
                {active.sets.filter((s: Any) => !s.warmup).length} completed
                sets · {active.routine.items.length} exercises
              </p>
            </div>
            <div className="workout-clock">
              <span>WORKOUT TIMER</span>
              <strong role="timer" aria-label="Elapsed workout time">
                {clock(elapsed)}
              </strong>
              <Button
                secondary
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api(`/workouts/${active.id}/timer`, "POST", {
                      action: paused ? "resume" : "pause",
                    });
                    await refresh();
                  })
                }
              >
                {paused ? "Resume timer" : "Pause timer"}
              </Button>
            </div>
          </section>
          {remaining > 0 && (
            <div className="rest-countdown">
              <span>
                <Icon name="clock" />
                <span>
                  Rest between sets
                  <small>
                    {paused
                      ? "Paused with your workout"
                      : "Your next set is coming up"}
                  </small>
                </span>
              </span>
              <strong role="timer" aria-label="Remaining rest time">
                {clock(Math.ceil(remaining))}
              </strong>
              <button
                className="text-button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api(`/workouts/${active.id}/timer`, "POST", {
                      action: "skip-rest",
                    });
                    await refresh();
                  })
                }
              >
                Skip rest
              </button>
            </div>
          )}
          <div className="session-tools">
            <Button
              secondary
              disabled={busy}
              onClick={() => {
                setPickerQuery("");
                setAddOpen(true);
              }}
            >
              <Icon name="plus" size={17} />
              Add exercise
            </Button>
            <Button
              secondary
              disabled={busy}
              onClick={() =>
                openEditor({
                  name: active.name,
                  items: active.routine.items,
                  session: true,
                })
              }
            >
              Edit this workout
            </Button>
            <Button
              secondary
              disabled={busy}
              onClick={() =>
                openEditor({
                  name: `${active.name} custom`,
                  items: active.routine.items,
                })
              }
            >
              Save as my routine
            </Button>
          </div>
          {active.routine.items.map((item: Any, index: number) => {
            const logged = active.sets.filter(
                (s: Any) => s.exercise_id === item.exercise_id,
              ),
              prior = workouts
                .filter((w) => w.finished)
                .flatMap((w) => w.sets)
                .filter(
                  (s: Any) => s.exercise_id === item.exercise_id && !s.warmup,
                )
                .at(-1);
            const count = Math.max(
              item.sets,
              ...logged
                .filter((s: Any) => !s.warmup)
                .map((s: Any) => (s.slot ?? 0) + 1),
            );
            return (
              <Card key={item.exercise_id} className="tracking-exercise">
                <div className="section-title">
                  <div>
                    <span className="exercise-position">
                      EXERCISE {index + 1}
                    </span>
                    <h3>{byId[item.exercise_id]?.name}</h3>
                    <p className="muted">
                      {prior
                        ? `Previous: ${prior.weight} ${prior.unit} × ${prior.reps}`
                        : "No previous performance yet"}
                    </p>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={`Remove ${byId[item.exercise_id]?.name}`}
                    disabled={
                      busy ||
                      logged.length > 0 ||
                      active.routine.items.length <= 1
                    }
                    title={
                      logged.length
                        ? "Undo recorded sets before removing this exercise"
                        : "Remove exercise"
                    }
                    onClick={() =>
                      run(() =>
                        changeSession(
                          active.routine.items.filter(
                            (_: Any, i: number) => i !== index,
                          ),
                        ),
                      )
                    }
                  >
                    <Icon name="close" size={18} />
                  </button>
                </div>
                <RestSetting
                  value={item.rest_seconds}
                  disabled={busy}
                  exercise={byId[item.exercise_id]?.name}
                  save={(seconds) =>
                    run(() =>
                      changeSession(
                        active.routine.items.map((x: Any, i: number) =>
                          i === index ? { ...x, rest_seconds: seconds } : x,
                        ),
                      ),
                    )
                  }
                />
                <div className="set-grid-heading">
                  <span>SET</span>
                  <span>WEIGHT</span>
                  <span>REPS</span>
                  <span>RIR</span>
                  <span>LOG</span>
                </div>
                {Array.from({ length: count }, (_, slot) => (
                  <SetEntry
                    key={slot}
                    slot={slot}
                    exercise={byId[item.exercise_id]}
                    saved={logged.find(
                      (s: Any) => !s.warmup && s.slot === slot,
                    )}
                    previous={prior}
                    unit={unit}
                    disabled={busy || paused}
                    onSave={(data) =>
                      run(async () => {
                        const saved = logged.find(
                          (s: Any) => !s.warmup && s.slot === slot,
                        );
                        await api(
                          `/workouts/${active.id}/sets${saved ? `/${saved.id}` : ""}`,
                          saved ? "PUT" : "POST",
                          data,
                        );
                        await refresh();
                      })
                    }
                    onUndo={(id) =>
                      run(async () => {
                        await api(
                          `/workouts/${active.id}/sets/${id}`,
                          "DELETE",
                        );
                        await refresh();
                      })
                    }
                  />
                ))}
                <div className="set-row-actions">
                  <button
                    className="text-button"
                    disabled={busy || count >= 20}
                    onClick={() =>
                      run(() =>
                        changeSession(
                          active.routine.items.map((x: Any, i: number) =>
                            i === index ? { ...x, sets: count + 1 } : x,
                          ),
                        ),
                      )
                    }
                  >
                    <Icon name="plus" size={16} /> Add set
                  </button>
                  <button
                    className="text-button muted"
                    disabled={
                      busy ||
                      count <= 1 ||
                      logged.some((s: Any) => !s.warmup && s.slot === count - 1)
                    }
                    onClick={() =>
                      run(() =>
                        changeSession(
                          active.routine.items.map((x: Any, i: number) =>
                            i === index ? { ...x, sets: count - 1 } : x,
                          ),
                        ),
                      )
                    }
                  >
                    Remove last set
                  </button>
                </div>
                <details className="warmup-details">
                  <summary>Warm-up sets</summary>
                  {logged
                    .filter((s: Any) => s.warmup)
                    .map((s: Any) => (
                      <div className="list-row" key={s.id}>
                        <span>
                          W · {s.weight} {s.unit} × {s.reps}
                        </span>
                        <button
                          className="icon-button"
                          aria-label="Remove warm-up set"
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              await api(
                                `/workouts/${active.id}/sets/${s.id}`,
                                "DELETE",
                              );
                              await refresh();
                            })
                          }
                        >
                          <Icon name="close" size={16} />
                        </button>
                      </div>
                    ))}
                  <SetEntry
                    key={`warmup-${logged.filter((s: Any) => s.warmup).length}`}
                    slot={0}
                    warmup
                    exercise={byId[item.exercise_id]}
                    unit={unit}
                    disabled={busy || paused}
                    onSave={(data) =>
                      run(async () => {
                        await api(`/workouts/${active.id}/sets`, "POST", data);
                        await refresh();
                      })
                    }
                  />
                </details>
              </Card>
            );
          })}
          <div className="finish-workout">
            <Button
              disabled={busy || !active.sets.length}
              onClick={() =>
                run(async () => {
                  await api(`/workouts/${active.id}/finish`, "POST", {
                    notes: "",
                  });
                  await refresh();
                  notify("Workout saved, including all sets and training time");
                  setHistory(true);
                })
              }
            >
              <Icon name="check" size={18} />
              Finish workout
            </Button>
            <button
              className="text-button discard"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (!confirm("Discard this workout and its recorded sets?"))
                    return;
                  await api(`/workouts/${active.id}`, "DELETE");
                  await refresh();
                })
              }
            >
              Discard session
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="tracker-intro" data-tour="workout-chooser">
            <div>
              <h2>Your workout. Your way.</h2>
              <p>
                Follow your recommended plan or train with a routine you build
                yourself.
              </p>
            </div>
            <Button onClick={() => openEditor()}>
              <Icon name="plus" size={18} />
              Create routine
            </Button>
          </div>
          <div className="routine-source">
            <button
              className={tab === "recommended" ? "selected" : ""}
              aria-pressed={tab === "recommended"}
              onClick={() => setTab("recommended")}
            >
              Recommended by FlexAI
            </button>
            <button
              className={tab === "mine" ? "selected" : ""}
              aria-pressed={tab === "mine"}
              onClick={() => setTab("mine")}
            >
              My routines <span>{routinesLoading ? "…" : routines.length}</span>
            </button>
          </div>
          {tab === "mine" && routinesLoading && (
            <div
              className="routine-loading"
              role="status"
              aria-label="Loading your routines"
            >
              <span />
              <span />
              <span />
            </div>
          )}
          {tab === "mine" && routinesError && (
            <div className="alert" role="alert">
              <span>{routinesError}</span>
              <Button secondary onClick={() => void loadRoutines()}>
                Try again
              </Button>
            </div>
          )}
          <div className="routine-cards">
            {(tab === "recommended" ? program?.templates || [] : routines).map(
              (routine: Any) => (
                <Card key={routine.id || routine.name} className="routine-card">
                  <h3>{routine.name}</h3>
                  <p className="muted">
                    {routine.items.length} exercises ·{" "}
                    {routine.items.reduce((n: number, i: Any) => n + i.sets, 0)}{" "}
                    working sets · ~{Math.round(routine.estimated_minutes)} min
                  </p>
                  <div className="routine-exercises">
                    {routine.items.slice(0, 4).map((i: Any) => (
                      <div key={i.exercise_id}>
                        <span>{byId[i.exercise_id]?.name}</span>
                        <strong>
                          {i.sets} {i.sets === 1 ? "set" : "sets"}
                        </strong>
                      </div>
                    ))}
                    {routine.items.length > 4 && (
                      <small>+ {routine.items.length - 4} more exercises</small>
                    )}
                  </div>
                  <div className="routine-card-actions">
                    <Button
                      disabled={busy}
                      onClick={() => run(() => start(routine, tab === "mine"))}
                    >
                      <Icon name="play" size={16} />
                      Start workout
                    </Button>
                    <Button
                      secondary
                      onClick={() =>
                        openEditor(
                          tab === "mine"
                            ? routine
                            : {
                                name: `${routine.name} custom`,
                                items: routine.items,
                              },
                        )
                      }
                    >
                      {tab === "mine" ? "Edit" : "Customize"}
                    </Button>
                    {tab === "mine" && (
                      <button
                        className="icon-button"
                        aria-label={`Delete ${routine.name}`}
                        onClick={() =>
                          run(async () => {
                            if (
                              !confirm(
                                `Delete the saved routine “${routine.name}”? Past workouts are kept.`,
                              )
                            )
                              return;
                            await api(`/routines/${routine.id}`, "DELETE");
                            setRoutines(await api("/routines"));
                          })
                        }
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    )}
                  </div>
                </Card>
              ),
            )}
          </div>
          {tab === "mine" &&
            !routinesLoading &&
            !routinesError &&
            !routines.length && (
              <Card>
                <Empty
                  title="Build your own starting point"
                  text="Choose your exercises, working sets, rep ranges and rest times, then save the routine for your next session."
                  action={
                    <Button onClick={() => openEditor()}>
                      Create my first routine
                    </Button>
                  }
                />
              </Card>
            )}
          {tab === "recommended" && !program && (
            <Empty
              title="No recommended program yet"
              text="You can still create your own routine to start tracking."
            />
          )}
        </>
      )}
      {editor && (
        <RoutineEditor
          seed={editor}
          exercises={exercises}
          onExerciseCreated={onExerciseCreated}
          busy={busy}
          error={editorError}
          close={() => setEditor(null)}
          save={(data) => run(() => saveRoutine(data))}
        />
      )}
      {addOpen && (
        <Modal title="Add an exercise" close={() => setAddOpen(false)}>
          <ExerciseCreator onCreated={onExerciseCreated} />
          <Field label="Search exercises">
            <Input
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Search by name or muscle…"
            />
          </Field>
          <div className="exercise-picker">
            {exercises
              .filter(
                (e) =>
                  !active?.routine.items.some(
                    (i: Any) => i.exercise_id === e.id,
                  ) &&
                  `${e.name} ${e.primary.join(" ")}`
                    .toLowerCase()
                    .includes(pickerQuery.toLowerCase()),
              )
              .map((e) => (
                <button
                  key={e.id}
                  className="picker-option"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await changeSession([
                        ...active!.routine.items,
                        itemFor(e.id),
                      ]);
                      setAddOpen(false);
                    })
                  }
                >
                  <span>
                    {e.name}
                    <small>
                      {e.primary.join(" · ")} · {e.equipment.join(", ")}
                    </small>
                  </span>
                  <Icon name="plus" size={18} />
                </button>
              ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

function RestSetting({
  value,
  disabled,
  exercise,
  save,
}: {
  value: number;
  disabled: boolean;
  exercise: string;
  save: (n: number) => void;
}) {
  const [seconds, setSeconds] = useState(String(value));
  useEffect(() => setSeconds(String(value)), [value]);
  return (
    <form
      className="exercise-rest"
      onSubmit={(e) => {
        e.preventDefault();
        save(Number(seconds));
      }}
    >
      <Icon name="clock" size={16} />
      <label htmlFor={`rest-${exercise}`}>Rest after each set</label>
      <Input
        id={`rest-${exercise}`}
        aria-label={`Rest seconds for ${exercise}`}
        type="number"
        min="0"
        max="1800"
        step="5"
        value={seconds}
        onChange={(e) => setSeconds(e.target.value)}
        required
      />
      <span>sec</span>
      <button
        className="text-button"
        disabled={disabled || Number(seconds) === value}
      >
        Save rest
      </button>
    </form>
  );
}
function SetEntry({
  slot,
  exercise,
  saved,
  previous,
  unit,
  disabled,
  warmup = false,
  onSave,
  onUndo,
}: {
  slot: number;
  exercise: Any;
  saved?: Any;
  previous?: Any;
  unit: string;
  disabled: boolean;
  warmup?: boolean;
  onSave: (data: Any) => void;
  onUndo?: (id: string) => void;
}) {
  const [weight, setWeight] = useState(saved ? String(saved.weight) : ""),
    [reps, setReps] = useState(saved ? String(saved.reps) : ""),
    [rir, setRir] = useState(saved?.rir == null ? "" : String(saved.rir));
  useEffect(() => {
    if (saved) {
      setWeight(String(saved.weight));
      setReps(String(saved.reps));
      setRir(saved.rir == null ? "" : String(saved.rir));
    }
  }, [saved?.id, saved?.weight, saved?.reps, saved?.rir]);
  const dirty =
    !saved ||
    Number(weight) !== saved.weight ||
    Number(reps) !== saved.reps ||
    (rir === "" ? null : Number(rir)) !== saved.rir;
  const shownUnit = saved?.unit || unit;
  return (
    <form
      className={`tracking-set ${saved ? "is-logged" : ""}`}
      onSubmit={(event) => {
        event.preventDefault();
        onSave({
          exercise_id: exercise.id,
          slot: warmup ? null : slot,
          weight: Number(weight),
          reps: Number(reps),
          rir: rir === "" ? null : Number(rir),
          rpe: saved?.rpe ?? null,
          warmup,
          unit: shownUnit,
          rest_seconds: 0,
        });
      }}
    >
      <span className="set-index">{warmup ? "W" : slot + 1}</span>
      <label className="tracking-weight">
        <Input
          aria-label={`Weight for ${exercise.name} set ${warmup ? "warm-up" : slot + 1}`}
          type="number"
          inputMode="decimal"
          min="0"
          max="2000"
          step="0.01"
          required
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          placeholder={
            previous
              ? String(
                  Math.round(
                    previous.weight *
                      (previous.unit === shownUnit
                        ? 1
                        : shownUnit === "lb"
                          ? 2.20462262
                          : 0.45359237) *
                      100,
                  ) / 100,
                )
              : "—"
          }
        />
        <span>{shownUnit}</span>
      </label>
      <Input
        aria-label={`Reps for ${exercise.name} set ${warmup ? "warm-up" : slot + 1}`}
        type="number"
        inputMode="numeric"
        min="1"
        max="200"
        required
        value={reps}
        onChange={(e) => setReps(e.target.value)}
        placeholder="—"
      />
      <Input
        aria-label={`RIR for ${exercise.name} set ${warmup ? "warm-up" : slot + 1}`}
        type="number"
        inputMode="decimal"
        min="0"
        max="10"
        step="0.5"
        value={rir}
        onChange={(e) => setRir(e.target.value)}
        placeholder="—"
      />
      <span className="set-log-actions">
        <button
          type="submit"
          className="set-check"
          disabled={disabled || !dirty}
          aria-label={`${saved ? "Update" : "Log"} ${exercise.name} set ${warmup ? "warm-up" : slot + 1}`}
        >
          <Icon name={saved && !dirty ? "check" : "plus"} size={18} />
        </button>
        {saved && onUndo && (
          <button
            type="button"
            className="undo-set"
            disabled={disabled}
            aria-label={`Undo ${exercise.name} set ${slot + 1}`}
            onClick={() => onUndo(saved.id)}
          >
            <Icon name="close" size={13} />
          </button>
        )}
      </span>
    </form>
  );
}

function RoutineEditor({
  seed,
  exercises,
  busy,
  error,
  close,
  save,
  onExerciseCreated,
}: {
  seed: Any;
  exercises: Any[];
  busy: boolean;
  error: string;
  close: () => void;
  save: (data: Any) => void;
  onExerciseCreated: (exercise: Any) => void;
}) {
  const [draft, setDraft] = useState<Any>({
      name: seed.name,
      items: seed.items,
    }),
    [query, setQuery] = useState("");
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  function change(index: number, key: string, value: number) {
    setDraft({
      ...draft,
      items: draft.items.map((item: Any, i: number) =>
        i === index ? { ...item, [key]: value } : item,
      ),
    });
  }
  return (
    <Modal
      title={
        seed.session
          ? "Edit this workout"
          : seed.id
            ? "Edit your routine"
            : "Create your routine"
      }
      close={close}
    >
      <form
        className="routine-editor"
        onSubmit={(e) => {
          e.preventDefault();
          save(draft);
        }}
      >
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <Field label="Routine name">
          <Input
            required
            maxLength={100}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="e.g. My upper-body workout"
          />
        </Field>
        {draft.items.map((item: Any, index: number) => (
          <section className="editor-exercise" key={item.exercise_id}>
            <div className="section-title">
              <h3>{byId[item.exercise_id]?.name}</h3>
              <div className="row-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${byId[item.exercise_id]?.name} up`}
                  disabled={index === 0}
                  onClick={() => {
                    const items = [...draft.items];
                    [items[index - 1], items[index]] = [
                      items[index],
                      items[index - 1],
                    ];
                    setDraft({ ...draft, items });
                  }}
                >
                  <Icon name="up" size={16} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove ${byId[item.exercise_id]?.name}`}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      items: draft.items.filter(
                        (_: Any, i: number) => i !== index,
                      ),
                    })
                  }
                >
                  <Icon name="close" size={17} />
                </button>
              </div>
            </div>
            <div className="editor-prescription">
              <Field label="Sets">
                <Input
                  aria-label={`Sets for ${byId[item.exercise_id]?.name}`}
                  type="number"
                  min="1"
                  max="20"
                  required
                  value={item.sets}
                  onChange={(e) =>
                    change(index, "sets", Number(e.target.value))
                  }
                />
              </Field>
              <Field label="Min reps">
                <Input
                  aria-label={`Minimum reps for ${byId[item.exercise_id]?.name}`}
                  type="number"
                  min="1"
                  max="200"
                  required
                  value={item.rep_min}
                  onChange={(e) =>
                    change(index, "rep_min", Number(e.target.value))
                  }
                />
              </Field>
              <Field label="Max reps">
                <Input
                  aria-label={`Maximum reps for ${byId[item.exercise_id]?.name}`}
                  type="number"
                  min={item.rep_min}
                  max="200"
                  required
                  value={item.rep_max}
                  onChange={(e) =>
                    change(index, "rep_max", Number(e.target.value))
                  }
                />
              </Field>
              <Field label="Rest (sec)">
                <Input
                  aria-label={`Rest seconds for ${byId[item.exercise_id]?.name}`}
                  type="number"
                  min="0"
                  max="1800"
                  step="5"
                  required
                  value={item.rest_seconds}
                  onChange={(e) =>
                    change(index, "rest_seconds", Number(e.target.value))
                  }
                />
              </Field>
            </div>
          </section>
        ))}
        <div className="editor-add-exercise">
          <Field label="Find an exercise to add">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exercises or muscles…"
            />
          </Field>
          <div className="exercise-picker">
            {exercises
              .filter(
                (e) =>
                  !draft.items.some((i: Any) => i.exercise_id === e.id) &&
                  `${e.name} ${e.primary.join(" ")}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
              )
              .map((e) => (
                <button
                  type="button"
                  key={e.id}
                  className="picker-option"
                  onClick={() => {
                    setDraft({
                      ...draft,
                      items: [...draft.items, itemFor(e.id)],
                    });
                    setQuery("");
                  }}
                >
                  <span>
                    {e.name}
                    <small>
                      {e.primary.join(" · ")} · {e.equipment.join(", ")}
                    </small>
                  </span>
                  <Icon name="plus" size={17} />
                </button>
              ))}
          </div>
        </div>
        <ExerciseCreator onCreated={onExerciseCreated} />
        <div className="editor-save">
          <Button type="submit" disabled={busy || !draft.items.length}>
            {seed.session ? "Save workout changes" : "Save routine"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

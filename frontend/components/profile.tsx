"use client";
import { SearchSelect } from "./search-select";
import { Input } from "./primitives/input";
import { Any, Field, Tag } from "./ui";
import { heightParts, heightCm } from "./height.mjs";
export const profileSteps = [
  "About you",
  "Your training",
  "Schedule & equipment",
  "Exercise preferences",
  "Program review",
];
export const setupSteps = [
  "Your starting point",
  "Time & equipment",
  "Your program",
];
export function QuickSetupFields({
  p,
  set,
  step,
}: {
  p: Any;
  set: (p: Any) => void;
  step: number;
}) {
  const update = (key: string, value: unknown) => set({ ...p, [key]: value });
  return (
    <div className="profile-fields">
      {step === 0 ? (
        <>
          <Field label="Name">
            <Input
              required
              maxLength={80}
              autoComplete="given-name"
              value={p.name}
              onChange={(ev) => update("name", ev.target.value)}
            />
          </Field>
          <Field label="Training experience">
            <SearchSelect
              value={p.experience}
              onChange={(ev) => update("experience", ev.target.value)}
            >
              {["Beginner", "Intermediate", "Advanced"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SearchSelect>
          </Field>
          <Field label="Main goal">
            <SearchSelect
              value={p.goal}
              onChange={(ev) => update("goal", ev.target.value)}
            >
              {[
                "Hypertrophy",
                "Strength",
                "Strength and hypertrophy",
                "General fitness",
                "Time-efficient training",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SearchSelect>
          </Field>
        </>
      ) : step === 1 ? (
        <>
          <div className="form-grid">
            <Field label="Days per week">
              <SearchSelect
                value={p.days}
                onChange={(ev) => update("days", Number(ev.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((x) => (
                  <option key={x} value={x}>
                    {x} {x === 1 ? "day" : "days"}
                  </option>
                ))}
              </SearchSelect>
            </Field>
            <Field label="Time per workout">
              <SearchSelect
                value={p.duration}
                onChange={(ev) => update("duration", Number(ev.target.value))}
              >
                {[15, 30, 45, 60, 75, 90, 120].map((x) => (
                  <option key={x} value={x}>
                    {x} minutes
                  </option>
                ))}
              </SearchSelect>
            </Field>
          </div>
          <Field label="Equipment you can use">
            <div className="choice-grid">
              {[
                "machine",
                "cable",
                "dumbbells",
                "barbell",
                "smith",
                "pullup",
                "bodyweight",
              ].map((x) => (
                <button
                  key={x}
                  type="button"
                  className={`choice ${p.equipment.includes(x) ? "selected" : ""}`}
                  aria-pressed={p.equipment.includes(x)}
                  onClick={() =>
                    update(
                      "equipment",
                      p.equipment.includes(x)
                        ? p.equipment.filter((v: string) => v !== x)
                        : [...p.equipment, x],
                    )
                  }
                >
                  {x}
                </button>
              ))}
            </div>
          </Field>
        </>
      ) : null}
      <p className="muted small-text">
        That is all we need to start. Add body measurements and advanced
        preferences later in Profile.
      </p>
    </div>
  );
}
export function ProfileFields({
  p,
  set,
  step,
  exercises = [],
}: {
  p: Any;
  set: (p: Any) => void;
  step: number;
  exercises?: Any[];
}) {
  const update = (k: string, v: unknown) => set({ ...p, [k]: v });
  const height = heightParts(p.height);
  const toggle = (k: string, v: unknown) =>
    update(
      k,
      p[k].includes(v) ? p[k].filter((x: unknown) => x !== v) : [...p[k], v],
    );
  return (
    <div className="profile-fields">
      {step === 0 && (
        <>
          <div className="form-grid">
            <Field label="Name">
              <Input
                required
                value={p.name}
                maxLength={80}
                onChange={(e) => update("name", e.target.value)}
              />
            </Field>
            <Field label="Age">
              <Input
                type="number"
                min="13"
                max="120"
                value={p.age ?? ""}
                onChange={(e) =>
                  update("age", e.target.value ? +e.target.value : null)
                }
              />
            </Field>
            <Field label="Height (feet)">
              <Input
                type="number"
                min="0"
                max="9"
                step="1"
                value={height.feet}
                onChange={(e) =>
                  update("height", heightCm(e.target.value, height.inches))
                }
              />
            </Field>
            <Field label="Height (inches)">
              <Input
                type="number"
                min="0"
                max="11"
                step="1"
                value={height.inches}
                onChange={(e) =>
                  update("height", heightCm(height.feet, e.target.value))
                }
              />
            </Field>
            <Field label={`Body weight (${p.units})`}>
              <Input
                type="number"
                min="1"
                max="1500"
                value={p.weight ?? ""}
                onChange={(e) =>
                  update("weight", e.target.value ? +e.target.value : null)
                }
              />
            </Field>
            <Field label="Weight units">
              <SearchSelect
                value={p.units}
                onChange={(e) => update("units", e.target.value)}
              >
                <option>lb</option>
                <option>kg</option>
              </SearchSelect>
            </Field>
          </div>
          <Field label="Movement limitations or relevant concerns">
            <textarea
              value={p.limitations}
              onChange={(e) => update("limitations", e.target.value)}
              placeholder="Optional. Programming pauses for professional review when limitations are entered."
            />
          </Field>
          <p className="muted">
            Demographic measurements do not determine your exercise selection.
            Movement limitations require individual review.
          </p>
        </>
      )}
      {step === 1 && (
        <>
          <Field label="Training experience">
            <div className="choice-grid">
              {["Beginner", "Intermediate", "Advanced"].map((x) => (
                <button
                  type="button"
                  key={x}
                  className={`choice ${p.experience === x ? "selected" : ""}`}
                  aria-pressed={p.experience === x}
                  onClick={() => update("experience", x)}
                >
                  {x}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Primary goal">
            <SearchSelect
              value={p.goal}
              onChange={(e) => update("goal", e.target.value)}
            >
              {[
                "Hypertrophy",
                "Strength",
                "Strength and hypertrophy",
                "General fitness",
                "Time-efficient training",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SearchSelect>
          </Field>
          <div className="form-grid">
            <Field label="Preferred training effort">
              <SearchSelect
                value={p.effort}
                onChange={(e) => update("effort", e.target.value)}
              >
                {[
                  "Muscular failure",
                  "0–1 RIR",
                  "1–2 RIR",
                  "2–3 RIR",
                  "Custom",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </SearchSelect>
            </Field>
            {p.effort === "Custom" && (
              <Field label="Custom RIR">
                <Input
                  type="number"
                  min="0"
                  max="10"
                  value={p.custom_rir}
                  onChange={(e) => update("custom_rir", +e.target.value)}
                />
              </Field>
            )}
          </div>
          <p className="notice">
            Beginners start at 2–3 RIR. Technically demanding free-weight
            movements stop before technical failure. Failure is not required for
            growth.
          </p>
          <Field label="Current routine (optional)">
            <textarea
              value={p.current_routine}
              onChange={(e) => update("current_routine", e.target.value)}
            />
          </Field>
        </>
      )}
      {step === 2 && (
        <>
          <div className="form-grid">
            <Field label="Available training days">
              <SearchSelect
                value={p.days}
                onChange={(e) => update("days", +e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((x) => (
                  <option key={x} value={x}>
                    {x} days per week
                  </option>
                ))}
              </SearchSelect>
            </Field>
            <Field label="Session duration">
              <SearchSelect
                value={p.duration}
                onChange={(e) => update("duration", +e.target.value)}
              >
                {[15, 30, 45, 60, 75, 90, 120].map((x) => (
                  <option value={x} key={x}>
                    {x} minutes
                  </option>
                ))}
              </SearchSelect>
            </Field>
            <Field label="Split preference">
              <SearchSelect
                value={p.split}
                onChange={(e) => update("split", e.target.value)}
              >
                {[
                  "Auto",
                  "Full Body",
                  "Upper / Lower",
                  "Push / Pull / Legs",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </SearchSelect>
            </Field>
            <Field label="FBEOD schedule">
              <SearchSelect
                value={p.schedule_mode}
                onChange={(e) => update("schedule_mode", e.target.value)}
              >
                <option value="fixed">Fixed weekly days</option>
                <option value="rolling">Rolling every other day</option>
              </SearchSelect>
            </Field>
            {p.schedule_mode === "rolling" && (
              <Field label="Rolling schedule anchor">
                <Input
                  type="date"
                  value={p.schedule_anchor}
                  onChange={(e) => update("schedule_anchor", e.target.value)}
                />
              </Field>
            )}
          </div>
          <Field label="Preferred training days">
            <div className="day-options">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
                <button
                  type="button"
                  key={d}
                  className={`choice ${p.preferred_days.includes(i) ? "selected" : ""}`}
                  aria-pressed={p.preferred_days.includes(i)}
                  onClick={() => toggle("preferred_days", i)}
                >
                  {d}
                </button>
              ))}
            </div>
          </Field>
          <p className="muted">
            Select the same number of days as your frequency; otherwise the
            default schedule is used. Seven available days includes a recovery
            day.
          </p>
          <Field label="Available equipment">
            <div className="choice-grid">
              {[
                "machine",
                "cable",
                "dumbbells",
                "barbell",
                "smith",
                "pullup",
                "bodyweight",
              ].map((x) => (
                <button
                  type="button"
                  key={x}
                  className={`choice ${p.equipment.includes(x) ? "selected" : ""}`}
                  aria-pressed={p.equipment.includes(x)}
                  onClick={() => toggle("equipment", x)}
                >
                  {x}
                </button>
              ))}
            </div>
          </Field>
        </>
      )}
      {step === 3 && (
        <>
          <Field label="Muscle priorities">
            <div className="choice-grid">
              {[
                "Chest",
                "Lats",
                "Upper back",
                "Lateral delts",
                "Biceps",
                "Triceps",
                "Quads",
                "Hamstrings",
                "Glutes",
                "Calves",
                "Abdominals",
                "Forearms",
              ].map((x) => (
                <button
                  type="button"
                  key={x}
                  className={`choice ${p.priorities.includes(x) ? "selected" : ""}`}
                  aria-pressed={p.priorities.includes(x)}
                  onClick={() => toggle("priorities", x)}
                >
                  {x}
                </button>
              ))}
            </div>
          </Field>
          <div className="form-grid">
            <Field label="Add a preferred exercise">
              <SearchSelect
                value=""
                onChange={(e) => toggle("preferred", e.target.value)}
              >
                <option value="">Choose exercise…</option>
                {exercises.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </SearchSelect>
            </Field>
            <Field label="Exclude an exercise">
              <SearchSelect
                value=""
                onChange={(e) => toggle("disliked", e.target.value)}
              >
                <option value="">Choose exercise…</option>
                {exercises.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </SearchSelect>
            </Field>
          </div>
          {["preferred", "disliked"].map((k) => (
            <div key={k}>
              <p className="eyebrow">{k}</p>
              <div className="chips">
                {p[k].map((id: string) => (
                  <button
                    type="button"
                    className="chip"
                    key={id}
                    onClick={() => toggle(k, id)}
                  >
                    {exercises.find((e) => e.id === id)?.name || id} ×
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

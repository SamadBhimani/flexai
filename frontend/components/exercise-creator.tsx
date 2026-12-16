"use client";
import { useState } from "react";
import { Any, api, Button, Field } from "./ui";
import { Input } from "./primitives/input";
import { SearchSelect } from "./search-select";
export default function ExerciseCreator({
  onCreated,
}: {
  onCreated: (exercise: Any) => void;
}) {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("Other");
  const [equipment, setEquipment] = useState("other");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  return (
    <details className="custom-exercise-create">
      <summary>Add your own exercise</summary>
      <div>
        <p className="muted small-text">
          Private to your account. Use it in your routines and track sets, reps
          and progress. Camera analysis is unavailable.
        </p>
        <Field label="Exercise name">
          <Input
            maxLength={80}
            value={name}
            placeholder="e.g. Single-arm landmine press"
            onChange={(ev) => setName(ev.target.value)}
            disabled={busy}
          />
        </Field>
        <div className="form-grid">
          <Field label="Main muscle">
            <SearchSelect
              value={muscle}
              disabled={busy}
              onChange={(ev) => setMuscle(ev.target.value)}
            >
              {[
                "Chest",
                "Lats",
                "Upper back",
                "Anterior delts",
                "Lateral delts",
                "Rear delts",
                "Biceps",
                "Triceps",
                "Quads",
                "Hamstrings",
                "Glutes",
                "Calves",
                "Abdominals",
                "Forearms",
                "Other",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SearchSelect>
          </Field>
          <Field label="Equipment">
            <SearchSelect
              value={equipment}
              disabled={busy}
              onChange={(ev) => setEquipment(ev.target.value)}
            >
              {[
                "machine",
                "cable",
                "dumbbells",
                "barbell",
                "smith",
                "pullup",
                "bodyweight",
                "other",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SearchSelect>
          </Field>
        </div>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <Button
          type="button"
          disabled={busy || !name.trim()}
          onClick={async () => {
            setBusy(true);
            setError("");
            setMessage("");
            try {
              const exercise = await api("/exercises", "POST", {
                name: name.trim(),
                muscle,
                equipment,
              });
              onCreated(exercise);
              setName("");
              setMessage(
                `${exercise.name} added. You can select it from the exercise list.`,
              );
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : "Save exercise"}
        </Button>
      </div>
    </details>
  );
}

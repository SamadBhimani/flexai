import { setCoaching } from "./coaching.mjs";
import { angle } from "../rep-engine.mjs";
import { JOINTS, specFor } from "./exercises.mjs";
export const median = (a) => quantile(a, 0.5);
export function quantile(values, q) {
  if (!values.length) return 0;
  const a = [...values].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor((a.length - 1) * q))];
}
const visible = (l, ids) =>
  ids.every(
    (i) =>
      l[i] &&
      Number.isFinite(l[i].x) &&
      Number.isFinite(l[i].y) &&
      l[i].x >= 0.01 &&
      l[i].x <= 0.99 &&
      l[i].y >= 0.01 &&
      l[i].y <= 0.99,
  )
    ? Math.min(
        ...ids.map((i) => Math.min(l[i].visibility ?? 0, l[i].presence ?? 1)),
      )
    : 0;
export function measurePose(landmarks, spec, width, height, side = null) {
  const l = landmarks || [];
  if (!spec) return { value: null, visibility: 0, side: null, sides: [] };
  const sides = JOINTS[spec.signal].map((ids, index) => ({
    ids,
    side: index,
    visibility: visible(l, ids),
    value:
      visible(l, ids) > 0
        ? angle(...ids.map((i) => l[i]), width, height)
        : null,
  }));
  const best =
    side === null
      ? [...sides].sort((a, b) => b.visibility - a.visibility)[0]
      : sides[side];
  const upper =
    best &&
    visible(l, [
      best.side ? 24 : 23,
      best.side ? 12 : 11,
      best.side ? 14 : 13,
    ]) >= 0.65
      ? angle(
          l[best.side ? 24 : 23],
          l[best.side ? 12 : 11],
          l[best.side ? 14 : 13],
          width,
          height,
        )
      : null;
  const torso =
    best && visible(l, [best.side ? 12 : 11, best.side ? 24 : 23]) >= 0.65
      ? (Math.atan2(
          (l[best.side ? 12 : 11].x - l[best.side ? 24 : 23].x) * width,
          (l[best.side ? 24 : 23].y - l[best.side ? 12 : 11].y) * height,
        ) *
          180) /
        Math.PI
      : null;
  return { ...best, sides, upper, torso };
}
// Counting gates are signal-processing tolerances, not prescribed exercise ROM.
export class CalibratedCounter {
  constructor(minRange = 12) {
    this.minRange = minRange;
    this.reset();
  }
  reset() {
    this.calibration = null;
    this.samples = [];
    this.reps = [];
    this.phase = "seek-home";
    this.lastSeen = null;
    this.filtered = null;
    this.start = null;
    this.low = 180;
    this.high = 0;
    this.candidate = null;
    this.since = 0;
  }
  calibrate() {
    if (
      this.samples.length < 20 ||
      this.samples.at(-1).t - this.samples[0].t < 2
    )
      return {
        error: "Move through your comfortable range for at least two seconds.",
      };
    const values = this.samples.map((s) => s.value),
      low = quantile(values, 0.05),
      high = quantile(values, 0.95);
    if (high - low < this.minRange)
      return {
        error:
          "Not enough visible movement. Improve the camera view, then repeat your comfortable range.",
      };
    const initial = median(this.samples.slice(0, 5).map((s) => s.value));
    this.calibration = {
      low,
      high,
      home: Math.abs(initial - low) < Math.abs(initial - high) ? "low" : "high",
    };
    this.phase = "seek-home";
    this.start = null;
    this.filtered = null;
    this.reps = [];
    return { calibration: this.calibration };
  }
  sample(value, quality, t, calibrating = false) {
    if (!Number.isFinite(t) || !Number.isFinite(value) || quality < 0.65) {
      if (this.lastSeen !== null && t - this.lastSeen > 0.3) {
        this.phase = "seek-home";
        this.start = null;
        this.filtered = null;
        this.candidate = null;
      }
      return {
        angle: null,
        reps: this.reps,
        status: "Tracking paused: keep the measured joints visible.",
        reliable: false,
      };
    }
    if (
      this.lastSeen !== null &&
      (t <= this.lastSeen || t - this.lastSeen > 0.3)
    ) {
      this.phase = "seek-home";
      this.start = null;
      this.filtered = null;
      this.candidate = null;
    }
    const dt = this.lastSeen === null ? 0.05 : Math.max(0, t - this.lastSeen);
    this.lastSeen = t;
    const alpha = 1 - Math.exp(-dt / 0.07);
    this.filtered =
      this.filtered === null
        ? value
        : this.filtered + alpha * (value - this.filtered);
    const v = this.filtered;
    if (calibrating) {
      this.samples.push({ value: v, t });
      if (this.samples.length > 600) this.samples.shift();
      return {
        angle: v,
        reps: this.reps,
        status:
          "Move through your comfortable range. Calibration movements are not counted.",
        reliable: true,
      };
    }
    if (!this.calibration)
      return {
        angle: v,
        reps: this.reps,
        status: "Calibrate your comfortable range before counting.",
        reliable: true,
      };
    const { low, high, home } = this.calibration,
      range = high - low;
    const zone =
      v <= low + range * 0.2
        ? "low"
        : v >= high - range * 0.2
          ? "high"
          : "middle";
    if (zone !== this.candidate) {
      this.candidate = zone;
      this.since = t;
    }
    const stable = t - this.since >= 0.08,
      atHome = zone === home,
      atAway = zone !== "middle" && !atHome;
    if (this.phase === "seek-home" && atHome && stable) {
      this.phase = "home";
      this.start = null;
    }
    if (this.phase === "home") {
      if (!atHome && this.start === null) {
        this.start = t;
        this.low = v;
        this.high = v;
      }
      if (this.start !== null) {
        this.low = Math.min(this.low, v);
        this.high = Math.max(this.high, v);
      }
      if (atAway && stable && this.start !== null) this.phase = "away";
    } else if (this.phase === "away") {
      this.low = Math.min(this.low, v);
      this.high = Math.max(this.high, v);
      if (atHome && stable) {
        const duration = t - this.start;
        if (duration >= 0.5 && duration <= 30)
          this.reps.push({
            start: this.start,
            end: t,
            rom: this.high - this.low,
          });
        this.phase = "home";
        this.start = null;
      }
    }
    if (this.start !== null && t - this.start > 30) {
      this.phase = "seek-home";
      this.start = null;
    }
    return {
      angle: v,
      reps: this.reps,
      status:
        this.phase === "seek-home"
          ? "Return to your calibrated start position."
          : "Tracking your calibrated movement range.",
      reliable: true,
    };
  }
}
export class AnalysisEngine {
  constructor(exercise, view) {
    this.exercise = exercise;
    this.spec = specFor(exercise);
    this.view = view;
    this.counter = new CalibratedCounter(this.spec?.minRange);
    this.side = null;
    this.calibrating = false;
    this.frames = 0;
    this.unreliable = 0;
    this.events = [];
    this.baseline = [];
    this.issueSince = new Map();
    this.lastEvent = new Map();
    this.lastT = null;
  }
  beginCalibration() {
    this.counter.reset();
    this.side = null;
    this.calibrating = true;
    this.baseline = [];
    this.events = [];
    this.frames = 0;
    this.unreliable = 0;
    this.lastT = null;
  }
  finishCalibration() {
    const result = this.counter.calibrate();
    if (!result.error) this.calibrating = false;
    return result;
  }
  observe(code, text, joints, t) {
    if (!this.issueSince.has(code)) {
      this.issueSince.set(code, t);
      return null;
    }
    if (t - this.issueSince.get(code) < 0.5) return null;
    if (!this.lastEvent.has(code) || t - this.lastEvent.get(code) > 4) {
      this.events.push({ code, text, joints, time: t });
      this.lastEvent.set(code, t);
      if (this.events.length > 200) this.events.shift();
    }
    return { code, text, joints };
  }
  update(l, width, height, t, people = 1) {
    if (this.lastT !== null && t <= this.lastT) {
      this.counter.phase = "seek-home";
      this.counter.start = null;
      this.counter.filtered = null;
      this.issueSince.clear();
    }
    this.lastT = t;
    this.frames++;
    if (!this.spec)
      return {
        angle: null,
        reps: [],
        reliable: false,
        status: "This movement is not supported for form analysis.",
        feedback: [],
        joints: [],
      };
    const m = measurePose(l, this.spec, width, height, this.side);
    const valid = people === 1 && m.visibility >= 0.65;
    if (!valid) this.unreliable++;
    if (valid && this.side === null) this.side = m.side; // Stay on the same side throughout a rep/set.
    const r = this.counter.sample(
      m.value,
      valid ? m.visibility : 0,
      t,
      this.calibrating,
    );
    const feedback = [];
    const active = new Set();
    if (people > 1) {
      r.status = "Multiple people detected. Keep only one person in the frame.";
      feedback.push({ code: "people", text: r.status, joints: [] });
    } else if (!r.reliable)
      feedback.push({
        code: "visibility",
        text: "Counting paused. Reposition the camera so the same shoulder/hip, joint and limb remain visible.",
        joints: m.ids || [],
      });
    if (valid && this.calibrating) {
      this.baseline.push({
        upper: m.upper,
        torso: m.torso,
        asym: m.sides.every((s) => s.visibility >= 0.65)
          ? Math.abs(m.sides[0].value - m.sides[1].value)
          : null,
      });
    }
    if (valid && !this.calibrating && this.counter.calibration) {
      if (this.view !== this.spec.view)
        feedback.push({
          code: "view",
          text: `Use a ${this.spec.view} view for this movement. Projected angles change with camera position; recalibrate after moving it.`,
          joints: [],
        });
      const upper = this.baseline.map((x) => x.upper).filter(Number.isFinite);
      if (
        ["curl", "hammer", "triceps"].includes(this.exercise.role) &&
        upper.length &&
        Number.isFinite(m.upper) &&
        (m.upper > quantile(upper, 0.95) + 15 ||
          m.upper < quantile(upper, 0.05) - 15)
      ) {
        active.add("arm-drift");
        const f = this.observe(
          "arm-drift",
          "Upper-arm position changed from calibration. If a strict variation is intended, steady the arm or reduce the load.",
          m.side ? [12, 14] : [11, 13],
          t,
        );
        if (f) feedback.push(f);
      }
      const torso = this.baseline.map((x) => x.torso).filter(Number.isFinite);
      if (
        ["squat", "hinge", "leg_curl"].includes(this.exercise.role) &&
        torso.length &&
        Number.isFinite(m.torso) &&
        (m.torso > quantile(torso, 0.95) + 15 ||
          m.torso < quantile(torso, 0.05) - 15)
      ) {
        active.add("torso-change");
        const f = this.observe(
          "torso-change",
          "Torso position changed beyond your calibration. Review whether this was intended; keep your chosen setup consistent rather than forcing a universal back angle.",
          m.side ? [12, 24] : [11, 23],
          t,
        );
        if (f) feedback.push(f);
      }
      const asym = this.baseline.map((x) => x.asym).filter(Number.isFinite);
      if (
        this.view === "front" &&
        !/single|alternat|cross-body/i.test(this.exercise.name) &&
        m.sides.every((s) => s.visibility >= 0.75) &&
        asym.length &&
        Math.abs(m.sides[0].value - m.sides[1].value) >
          quantile(asym, 0.95) + 15
      ) {
        active.add("asymmetry");
        const f = this.observe(
          "asymmetry",
          "The two sides differ more than during calibration. Check camera alignment and whether the difference is intentional before adjusting technique.",
          JOINTS[this.spec.signal].flat(),
          t,
        );
        if (f) feedback.push(f);
      }
    }
    for (const key of this.issueSince.keys())
      if (!active.has(key)) this.issueSince.delete(key);
    return {
      ...r,
      visibility: m.visibility,
      feedback,
      joints: m.ids || [],
      side: this.side,
      phase: this.counter.phase,
      calibration: this.counter.calibration,
    };
  }
  summary() {
    const reps = this.counter.reps,
      roms = reps.map((r) => r.rom),
      durations = reps.map((r) => r.end - r.start),
      notes = [];
    if (this.unreliable)
      notes.push(
        `${this.unreliable} of ${this.frames} processed frames were unreliable; interruptions may cause missed reps.`,
      );
    if (
      reps.length >= 3 &&
      median(roms.slice(-2)) <
        median(roms.slice(0, Math.min(3, reps.length))) * 0.8
    )
      notes.push(
        "Recent reps covered less visible range than the early reps. If unintentional, review the clip and adjust load or your chosen range.",
      );
    if (
      reps.length >= 4 &&
      median(durations.slice(-2)) < median(durations.slice(0, 2)) * 0.65
    )
      notes.push(
        "Recent reps were faster than the opening reps. Review whether the change was intentional.",
      );
    for (const e of this.events)
      if (!notes.includes(e.text)) notes.push(e.text);
    if (reps.length && !notes.length)
      notes.push(
        "No comparative deviations were flagged. This does not verify correct or safe form.",
      );
    if (!reps.length)
      notes.push(
        "No complete calibrated cycles were measured. Check framing, calibration and visibility; do not treat this as proof that no exercise occurred.",
      );
    return {
      reps: reps.length,
      medianRom: roms.length ? median(roms) : null,
      minRom: roms.length ? Math.min(...roms) : null,
      maxRom: roms.length ? Math.max(...roms) : null,
      medianDuration: durations.length ? median(durations) : null,
      unreliableFrames: this.unreliable,
      frames: this.frames,
      notes: notes.slice(0, 8),
      coaching: setCoaching({
        reps,
        frames: this.frames,
        unreliable: this.unreliable,
        events: this.events,
        exercise: this.exercise,
        spec: this.spec,
        view: this.view,
      }),
      limitation: this.spec?.limitation || "Unsupported movement",
    };
  }
}

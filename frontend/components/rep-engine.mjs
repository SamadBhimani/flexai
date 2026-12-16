/** Experimental geometric cycle counting. Not validated on a labeled exercise dataset. */
export function angle(a, b, c, width = 1, height = 1) {
  const u = [(a.x - b.x) * width, (a.y - b.y) * height],
    v = [(c.x - b.x) * width, (c.y - b.y) * height];
  const length = Math.hypot(...u) * Math.hypot(...v);
  return length < 1e-9
    ? null
    : (Math.acos(
        Math.min(1, Math.max(-1, (u[0] * v[0] + u[1] * v[1]) / length)),
      ) *
        180) /
        Math.PI;
}
export class RepCounter {
  constructor(role) {
    this.role = role;
    this.reset();
  }
  reset() {
    this.state = "uninitialized";
    this.smoothed = null;
    this.reps = [];
    this.lastSeen = null;
    this.start = null;
    this.min = 180;
    this.max = 0;
    this.stableSince = null;
    this.candidate = null;
  }
  sample(value, visibility, t) {
    if (!Number.isFinite(value) || visibility < 0.65) {
      if (this.lastSeen !== null && t - this.lastSeen > 0.35) {
        this.state = "uninitialized";
        this.smoothed = null;
        this.start = null;
      }
      return {
        angle: null,
        reps: this.reps,
        status: "Insufficient landmark visibility",
      };
    }
    if (this.lastSeen !== null && t - this.lastSeen > 0.4) {
      this.state = "uninitialized";
      this.smoothed = null;
      this.start = null;
    }
    this.lastSeen = t;
    this.smoothed =
      this.smoothed === null ? value : 0.35 * value + 0.65 * this.smoothed;
    const lateral = this.role === "lateral",
      low = lateral ? 25 : 75,
      high = lateral ? 75 : 145;
    const home = lateral ? this.smoothed < low : this.smoothed > high,
      away = lateral ? this.smoothed > high : this.smoothed < low;
    const candidate = home ? "home" : away ? "away" : "middle";
    if (this.candidate !== candidate) {
      this.candidate = candidate;
      this.stableSince = t;
    }
    const dwell = t - this.stableSince >= 0.1;
    if (this.state === "uninitialized" && home && dwell) this.state = "home";
    if (this.state === "home") {
      if (this.start === null && !home) {
        this.start = t;
        this.min = this.smoothed;
        this.max = this.smoothed;
      }
      if (this.start !== null) {
        this.min = Math.min(this.min, this.smoothed);
        this.max = Math.max(this.max, this.smoothed);
      }
      if (away && dwell && this.start !== null) this.state = "away";
    } else if (this.state === "away") {
      this.min = Math.min(this.min, this.smoothed);
      this.max = Math.max(this.max, this.smoothed);
      if (home && dwell) {
        const duration = t - this.start;
        if (duration >= 0.6 && duration <= 20)
          this.reps.push({
            start: this.start,
            end: t,
            rom: Math.max(0, this.max - this.min),
          });
        this.state = "home";
        this.start = null;
      }
    }
    return {
      angle: this.smoothed,
      reps: this.reps,
      status:
        this.state === "uninitialized"
          ? "Start in the extended / lowered position"
          : "Tracking experimental movement cycles",
    };
  }
}
export function measurement(landmarks, role, width, height) {
  const joints =
    role === "squat"
      ? [
          [23, 25, 27],
          [24, 26, 28],
        ]
      : role === "lateral"
        ? [
            [23, 11, 13],
            [24, 12, 14],
          ]
        : [
            [11, 13, 15],
            [12, 14, 16],
          ];
  const sides = joints.map((ids) => ({
    visibility: Math.min(...ids.map((i) => landmarks[i]?.visibility ?? 0)),
    value: ids.every((i) => landmarks[i])
      ? angle(...ids.map((i) => landmarks[i]), width, height)
      : null,
  }));
  return sides.sort((a, b) => b.visibility - a.visibility)[0];
}

// SkelGym angle_3d preprocessing, adapted from nxc1802/Gym_Classification (MIT).
// Preserve the checkpoint's exact 13-point order, triplet vertex, radians and epsilon.
export const POINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
export function classifierFeatures(landmarks) {
  if (
    !landmarks ||
    POINTS.some(
      (i) =>
        !landmarks[i] ||
        !["x", "y", "z"].every((k) => Number.isFinite(landmarks[i][k])),
    )
  )
    return null;
  const result = new Float32Array(286);
  let n = 0;
  for (let i = 0; i < 11; i++)
    for (let j = i + 1; j < 12; j++)
      for (let k = j + 1; k < 13; k++) {
        const a = landmarks[POINTS[i]],
          b = landmarks[POINTS[j]],
          c = landmarks[POINTS[k]];
        const u = [a.x - b.x, a.y - b.y, a.z - b.z],
          v = [c.x - b.x, c.y - b.y, c.z - b.z];
        const cosine =
          u.reduce((sum, x, d) => sum + x * v[d], 0) /
          (Math.hypot(...u) * Math.hypot(...v) + 1e-7);
        result[n++] = Math.acos(Math.max(-1, Math.min(1, cosine)));
      }
  return result;
}
export function softmax(logits) {
  const max = Math.max(...logits);
  const e = Array.from(logits, (x) => Math.exp(x - max));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
}
export class RecognitionBuffer {
  constructor() {
    this.clear();
  }
  clear() {
    this.frames = [];
    this.candidate = null;
    this.votes = 0;
  }
  add(l, t, people = 1) {
    if (
      people !== 1 ||
      !l ||
      POINTS.some((i) => (l[i]?.visibility ?? 0) < 0.5) ||
      POINTS.reduce((a, i) => a + (l[i]?.visibility ?? 0), 0) / 13 < 0.7
    ) {
      this.clear();
      return false;
    }
    const features = classifierFeatures(l);
    if (!features) {
      this.clear();
      return false;
    }
    const last = this.frames.at(-1);
    if (last && (t <= last.t || t - last.t > 0.2)) this.clear();
    this.frames.push({
      t,
      features,
      pose: POINTS.map((i) => [l[i].x, l[i].y, l[i].z]),
    });
    while (this.frames.length && t - this.frames[0].t > 1.4)
      this.frames.shift();
    return true;
  }
  window() {
    if (this.frames.length < 12) return null;
    const end = this.frames.at(-1).t,
      start = end - 31 / 30;
    if (this.frames[0].t > start) return null;
    // Do not classify a static pose as a closed-set exercise.
    const first = this.frames[0].pose,
      last = this.frames.at(-1).pose;
    const activity =
      this.frames.reduce(
        (sum, f) =>
          sum +
          f.pose.reduce(
            (s, p, i) => s + Math.hypot(...p.map((x, k) => x - first[i][k])),
            0,
          ) /
            13,
        0,
      ) / this.frames.length;
    if (activity < 0.012) {
      this.candidate = null;
      this.votes = 0;
      return null;
    }
    const out = new Float32Array(32 * 286);
    let j = 1;
    for (let i = 0; i < 32; i++) {
      const target = start + i / 30;
      while (j < this.frames.length - 1 && this.frames[j].t < target) j++;
      const a = this.frames[j - 1],
        b = this.frames[j],
        fraction = Math.max(
          0,
          Math.min(1, (target - a.t) / Math.max(1e-6, b.t - a.t)),
        );
      for (let k = 0; k < 286; k++)
        out[i * 286 + k] =
          a.features[k] + fraction * (b.features[k] - a.features[k]);
    }
    return out;
  }
  accept(logits, labels) {
    const probabilities = softmax(logits),
      rank = probabilities.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p),
      top = rank[0];
    if (!top || !Number.isFinite(top.p)) {
      this.candidate = null;
      this.votes = 0;
      return { label: null, status: "Classifier returned invalid output." };
    }
    const margin = top.p - rank[1].p,
      label = labels[top.i];
    // Conservative abstention policy, not an accuracy or form score.
    if (top.p < 0.75 || margin < 0.2) {
      this.candidate = null;
      this.votes = 0;
      return {
        label: null,
        candidate: label,
        probability: top.p,
        status: "Uncertain movement. Choose the exercise manually.",
      };
    }
    if (this.candidate === label) this.votes++;
    else {
      this.candidate = label;
      this.votes = 1;
    }
    return {
      label: this.votes >= 3 ? label : null,
      candidate: label,
      probability: top.p,
      status:
        this.votes >= 3
          ? "Exercise suggestion ready. Confirm the variation before counting."
          : "Checking the movement across multiple windows…",
    };
  }
}

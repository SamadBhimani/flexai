/** Usage: node scripts/evaluate-reps.mjs labeled-landmarks.json
 * Input: {clips:[{id,role,width,height,reference_reps,frames:[{time,landmarks:[{x,y,visibility}]}]}]}
 * Requires independently labeled recordings. Synthetic unit tests are separate.
 */
import { readFile } from "node:fs/promises";
import { RepCounter, measurement } from "../frontend/components/rep-engine.mjs";
if (!process.argv[2]) {
  console.log(
    JSON.stringify(
      {
        status: "not evaluated",
        reason: "No independently labeled exercise recordings supplied",
        rep_count_mae: null,
        recognition_accuracy: null,
        pose_latency_ms: null,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}
const data = JSON.parse(await readFile(process.argv[2], "utf8"));
const results = [];
for (const clip of data.clips) {
  const counter = new RepCounter(clip.role);
  const start = performance.now();
  for (const frame of clip.frames) {
    const m = measurement(frame.landmarks, clip.role, clip.width, clip.height);
    counter.sample(m.value, m.visibility, frame.time);
  }
  results.push({
    id: clip.id,
    predicted_reps: counter.reps.length,
    reference_reps: clip.reference_reps,
    absolute_error: Math.abs(counter.reps.length - clip.reference_reps),
    geometry_and_counter_ms: performance.now() - start,
  });
}
console.log(
  JSON.stringify(
    {
      sample_size: results.length,
      results,
      rep_count_mae: results.length
        ? results.reduce((a, r) => a + r.absolute_error, 0) / results.length
        : null,
      recognition_accuracy: null,
      pose_latency_ms: null,
      limitations:
        "Measures counter/geometry on supplied landmarks only. Does not evaluate pose model accuracy or inference latency. Exercise is manually specified.",
    },
    null,
    2,
  ),
);

// Feedback covers visible movement checks, not every aspect of form.
const median = (values) => {
  const a = [...values].sort((x, y) => x - y);
  return a.length % 2
    ? a[(a.length - 1) / 2]
    : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
};
export function setCoaching({
  reps,
  frames,
  unreliable,
  events,
  exercise,
  spec,
  view,
}) {
  const items = [];
  const add = (title, observation, action) =>
    items.push({ title, observation, action });
  if (unreliable > 0)
    add(
      "Keep your body in view",
      `${unreliable} of ${frames} video frames were too unclear to check.`,
      `Film from the ${spec?.view || "recommended view"}. Keep your whole movement in the picture. Set your movement range again after moving the camera.`,
    );
  if (!reps.length) {
    add(
      "Show a full rep",
      "I could not measure a full rep, so I cannot check your form yet.",
      "Set your movement range first. Return to the start, then do a full rep with your body in view.",
    );
  }
  if (frames > 0 && unreliable / frames > 0.4) {
    add(
      "The video is too unclear",
      "Your body was hard to see for much of this set. I cannot tell what needs fixing.",
      "Move the camera where nothing blocks your body, then record another set.",
    );
    return items;
  }
  if (spec && view !== spec.view)
    add(
      "Move the camera",
      `You filmed from the ${view}. I need a ${spec.view} view to check this movement.`,
      `Film from the ${spec.view} next time. Set your movement range again.`,
    );
  const corrections = {
    "arm-drift": [
      "Your upper arms moved",
      "Your upper arms moved more than they did when you set your range.",
      `If you meant to do a strict ${/triceps/.test(exercise.role) ? "extension" : "curl"}, keep your upper arms steady. Try less weight if you cannot hold them there.`,
    ],
    "torso-change": [
      "Your body position changed",
      "Your body leaned or shifted more than it did when you set your range.",
      "If you did not mean to move, keep your starting position steady. Use your support or try less weight. Do not force a back position that feels wrong.",
    ],
    asymmetry: [
      "Your sides moved differently",
      "Your left and right sides moved less evenly than at the start.",
      "Check that the camera is straight. If both sides should move together, try less weight and move them together. Ignore this if you meant to alternate sides.",
    ],
  };
  for (const [code, copy] of Object.entries(corrections)) {
    const event = events.find((e) => e.code === code);
    if (event)
      add(
        copy[0],
        `${copy[1]} First seen at ${event.time.toFixed(1)} s.`,
        copy[2],
      );
  }
  if (reps.length >= 4) {
    const first = reps.slice(0, 2),
      last = reps.slice(-2);
    const early = median(first.map((r) => r.rom)),
      late = median(last.map((r) => r.rom));
    if (late < early * 0.8)
      add(
        "Your last reps got shorter",
        `Your movement range went from about ${Math.round(early)}° in the first two reps to ${Math.round(late)}° in the last two.`,
        "If you meant to keep the same range, rest longer or try less weight next set. Use a range that feels comfortable. If shorter reps were planned, set that range first.",
      );
    const earlyTime = median(first.map((r) => r.end - r.start)),
      lateTime = median(last.map((r) => r.end - r.start));
    if (lateTime < earlyTime * 0.65)
      add(
        "Your last reps sped up",
        `Your first two reps took about ${earlyTime.toFixed(1)} s each. Your last two took ${lateTime.toFixed(1)} s.`,
        "If you did not mean to speed up, use a steady pace. Try less weight if you start rushing.",
      );
  }
  // A brief visibility gap must not hide everything learned from clear frames.
  if (
    !items.length ||
    items.every((item) => item.title === "Keep your body in view")
  ) {
    const checked =
      spec &&
      view === spec.view &&
      frames > 0 &&
      unreliable === 0 &&
      reps.length >= 4 &&
      events.length === 0;
    const range = median(reps.map((r) => r.rom));
    const duration = median(reps.map((r) => r.end - r.start));
    items.unshift({
      title: checked ? "Perfect form — visible checks" : "What I could check",
      observation: checked
        ? `${reps.length} full reps. Your movement stayed steady, with no issues found in the checks this camera view supports. This does not check every part of your form.`
        : `${reps.length} full ${reps.length === 1 ? "rep" : "reps"} counted. Your typical movement range was ${Math.round(range)}° and each rep took about ${duration.toFixed(1)} seconds. No movement issues were flagged in the clear parts. ${reps.length < 4 ? "This short set is not enough to compare your first and last reps." : "The unclear parts could not be checked."}`,
      action: checked
        ? "Keep the same setup, comfortable range and steady pace."
        : "Keep your movement steady and comfortable. Keep the working joints visible so the next video can be checked more fully.",
    });
  }
  return items.slice(0, 4);
}

// Reuse the first pass's pose results. No second model inference or user action.
export function finishUploadedVideo(engine, samples, width, height) {
  const result = engine.finishCalibration();
  if (!result.error) {
    // Bound comparison work for long clips while retaining the recorded baseline.
    const baseline = engine.baseline;
    if (baseline.length > 200)
      engine.baseline = Array.from(
        { length: 200 },
        (_, i) => baseline[Math.floor((i * (baseline.length - 1)) / 199)],
      );
    engine.frames = 0;
    engine.unreliable = 0;
    engine.events = [];
    engine.issueSince.clear();
    engine.lastEvent.clear();
    engine.lastT = null;
    engine.counter.lastSeen = null;
    for (const sample of samples)
      engine.update(
        sample.landmarks,
        width,
        height,
        sample.time,
        sample.people,
      );
  }
  const summary = engine.summary();
  summary.coaching = summary.coaching.map((item) =>
    item.title === "Show a full rep"
      ? {
          title: result.error
            ? "Not enough clear movement"
            : "No full reps counted",
          observation: result.error
            ? "I could not find enough clear movement to set a reliable range automatically."
            : `I could track your ${engine.spec?.signal || "joint"} moving in the clear parts, but could not follow a full rep from start to finish. This does not mean you did no reps or that your form was bad.`,
          action:
            "Film the whole movement from the recommended view. Include a few full reps, with a brief moment at the start and end.",
        }
      : item.title === "Keep your body in view"
        ? {
            ...item,
            action: `Film from the ${engine.spec?.view || "recommended view"}. Keep your whole movement in the picture. Your range will be set automatically.`,
          }
        : item,
  );
  return {
    calibration: result.calibration || null,
    reps: [...engine.counter.reps],
    summary,
  };
}

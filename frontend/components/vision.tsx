"use client";
import { SearchSelect } from "./search-select";
import { useState, useRef, useEffect } from "react";
import { Input } from "./primitives/input";
import { Any, Card, Tag, Button, Icon, Field, Empty } from "./ui";
import { AnalysisEngine } from "./analysis/engine.mjs";
import {
  EXTRA_EXERCISES,
  RECOGNITION_TARGETS,
  specFor,
} from "./analysis/exercises.mjs";
import { RecognitionBuffer } from "./analysis/recognition.mjs";
import { getPoseModel, getClassifier } from "./analysis/runtime.mjs";
import { footageError } from "./analysis/footage.mjs";
import { finishUploadedVideo } from "./analysis/uploaded.mjs";
export default function Vision({
  videoMode: initialVideoMode,
  exercises,
  profile,
  onSave,
  analyses,
  onDelete,
}: {
  videoMode: boolean;
  exercises: Any[];
  profile: Any;
  onSave: (d: Any) => void;
  analyses: Any[];
  onDelete: (id: string) => void;
}) {
  const [videoMode, setVideoMode] = useState(initialVideoMode);
  const reviewRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const choices = [...exercises, ...EXTRA_EXERCISES];
  const [exercise, setExercise] = useState(
    exercises.find((e) => e.role === "curl")?.id || choices[0]?.id || "",
  );
  const selected = choices.find((e) => e.id === exercise),
    spec = specFor(selected);
  const [view, setView] = useState("side"),
    [recognize, setRecognize] = useState(false),
    [recognition, setRecognition] = useState<Any>({
      status: "Recognition is off. Exercise selection is manual.",
    });
  const [running, setRunning] = useState(false),
    [loading, setLoading] = useState(false),
    [paused, setPaused] = useState(false),
    [calibrating, setCalibrating] = useState(false),
    [status, setStatus] = useState("Ready when you are"),
    [error, setError] = useState(""),
    [angle, setAngle] = useState<number | null>(null),
    [reps, setReps] = useState<Any[]>([]),
    [feedback, setFeedback] = useState<Any[]>([]),
    [summary, setSummary] = useState<Any | null>(null),
    [reliable, setReliable] = useState(false),
    [url, setUrl] = useState(""),
    [overlay, setOverlay] = useState(true),
    [consent, setConsent] = useState(false),
    [processed, setProcessed] = useState(0),
    [calibration, setCalibration] = useState<Any | null>(null);
  const video = useRef<HTMLVideoElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    pose = useRef<any>(null),
    classifier = useRef<any>(null),
    engine = useRef<any>(null),
    buffer = useRef(new RecognitionBuffer()),
    stream = useRef<MediaStream | null>(null),
    frame = useRef(0),
    run = useRef(false),
    pauseRef = useRef(false),
    overlayRef = useRef(true),
    lastTime = useRef(-1),
    lastRecognized = useRef(-10),
    recognizing = useRef(false),
    generation = useRef(0),
    source = useRef(""),
    samples = useRef<Any[]>([]),
    feedbackRef = useRef<Any[]>([]),
    spoke = useRef(0),
    lastSpeech = useRef(0);
  function interrupt() {
    generation.current++;
    if (engine.current) {
      engine.current.counter.phase = "seek-home";
      engine.current.counter.start = null;
      engine.current.counter.filtered = null;
      engine.current.counter.lastSeen = null;
    }
    buffer.current.clear();
  }
  function release() {
    run.current = false;
    generation.current++;
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) {
      video.current.pause();
      video.current.srcObject = null;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }
  function stop() {
    release();
    setRunning(false);
    setLoading(false);
    setPaused(false);
    setCalibrating(false);
    setSummary(engine.current?.summary() || null);
    setStatus("Set ended. Review the observations below.");
  }
  useEffect(
    () => () => {
      release();
      if (source.current) URL.revokeObjectURL(source.current);
    },
    [],
  );
  function reset() {
    interrupt();
    engine.current = new AnalysisEngine(selected, view);
    samples.current = [];
    buffer.current.clear();
    setReps([]);
    setAngle(null);
    setSummary(null);
    setFeedback([]);
    feedbackRef.current = [];
    setConsent(false);
    setCalibration(null);
    spoke.current = 0;
    if (run.current) {
      engine.current.beginCalibration();
      setCalibrating(true);
      setStatus("Move through your comfortable range to calibrate.");
    } else {
      setCalibrating(false);
      setStatus("Ready for a new set.");
    }
  }
  function switchSource(nextVideoMode: boolean) {
    if (nextVideoMode === videoMode) return;
    stop();
    if (source.current) URL.revokeObjectURL(source.current);
    source.current = "";
    setUrl("");
    setFileName("");
    setError("");
    setProcessed(0);
    samples.current = [];
    choose(exercise);
    setVideoMode(nextVideoMode);
    setStatus(
      nextVideoMode
        ? "Choose footage to analyze on this device."
        : "Ready for your next camera set.",
    );
  }
  useEffect(() => {
    if (summary && summary.frames > 0)
      reviewRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
  }, [summary]);
  function choose(id: string) {
    const next = choices.find((e) => e.id === id);
    setExercise(id);
    setView(specFor(next)?.view || "side");
    setReps([]);
    setAngle(null);
    setSummary(null);
    setCalibration(null);
    setConsent(false);
    setFeedback([]);
    engine.current = null;
    buffer.current.clear();
    setStatus(
      specFor(next)
        ? "Ready. Calibrate separately for each variation and camera position."
        : "This exercise is unsupported for form analysis and rep counting.",
    );
  }
  async function start() {
    setError("");
    setLoading(true);
    setStatus(
      recognize
        ? "Loading local pose and exercise models…"
        : "Loading local pose model…",
    );
    const token = ++generation.current;
    try {
      if (!spec) throw Error("Select a supported movement before starting.");
      const [p, c] = await Promise.all([
        getPoseModel(recognize),
        recognize ? getClassifier() : Promise.resolve(null),
      ]);
      if (token !== generation.current || !video.current) return;
      pose.current = p;
      classifier.current = c;
      const v = video.current;
      if (!videoMode) {
        if (!navigator.mediaDevices?.getUserMedia)
          throw Error(
            "Camera access requires HTTPS or localhost and a supported browser.",
          );
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: profile.camera, width: 640, height: 480 },
          audio: false,
        });
        if (token !== generation.current) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = s;
        v.srcObject = s;
      } else {
        if (!url) throw Error("Choose a video first.");
        v.currentTime = 0;
      }
      v.playbackRate = 1;
      await v.play();
      if (token !== generation.current) return;
      run.current = true;
      pauseRef.current = false;
      lastTime.current = -1;
      lastRecognized.current = -10;
      buffer.current.clear();
      setPaused(false);
      setRunning(true);
      setLoading(false);
      setProcessed(0);
      reset();
      setRecognition({
        status: recognize
          ? "Collecting a visible moving sequence…"
          : "Recognition is off. Exercise selection is manual.",
      });
      frame.current = requestAnimationFrame(loop);
    } catch (err) {
      release();
      setRunning(false);
      setLoading(false);
      setError(
        (err as Error).message ||
          "Could not start tracking. Retry with manual selection.",
      );
      setStatus(
        "Tracking could not start. Check camera permission and model availability.",
      );
    }
  }
  function draw(landmarks: any) {
    const v = video.current,
      c = canvas.current;
    if (!v || !c) return;
    if (c.width !== v.videoWidth) c.width = v.videoWidth;
    if (c.height !== v.videoHeight) c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!landmarks || !overlayRef.current) return;
    const edges = [
      [11, 12],
      [11, 13],
      [13, 15],
      [12, 14],
      [14, 16],
      [11, 23],
      [12, 24],
      [23, 24],
      [23, 25],
      [25, 27],
      [24, 26],
      [26, 28],
      [27, 29],
      [29, 31],
      [27, 31],
      [28, 30],
      [30, 32],
      [28, 32],
    ];
    const warned = new Set(feedbackRef.current.flatMap((f) => f.joints || []));
    for (const [a, b] of edges) {
      if (
        (landmarks[a]?.visibility ?? 0) < 0.65 ||
        (landmarks[b]?.visibility ?? 0) < 0.65
      )
        continue;
      ctx.beginPath();
      ctx.moveTo(landmarks[a].x * c.width, landmarks[a].y * c.height);
      ctx.lineTo(landmarks[b].x * c.width, landmarks[b].y * c.height);
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = warned.has(a) || warned.has(b) ? "#e8b55c" : "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    landmarks.forEach((l: any, i: number) => {
      if ((l.visibility ?? 0) < 0.65) return;
      ctx.beginPath();
      ctx.arc(l.x * c.width, l.y * c.height, 3, 0, Math.PI * 2);
      ctx.fillStyle = warned.has(i) ? "#e8b55c" : "#ffffff";
      ctx.fill();
    });
  }
  function drawReview() {
    const v = video.current;
    if (!v || run.current) return;
    let low = 0,
      high = samples.current.length - 1;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (samples.current[mid].time < v.currentTime) low = mid + 1;
      else high = mid;
    }
    const s = samples.current[low];
    draw(s && Math.abs(s.time - v.currentTime) < 0.15 ? s.landmarks : null);
  }
  async function recognizeWindow(features: Float32Array, token: number) {
    recognizing.current = true;
    try {
      const logits = await classifier.current.run(features);
      if (token !== generation.current || !run.current) return;
      const next = buffer.current.accept(
        logits,
        classifier.current.manifest.labels,
      );
      setRecognition(next);
    } catch {
      if (token === generation.current)
        setRecognition({
          status:
            "Recognition is unavailable. Manual selection and pose analysis remain active.",
        });
    } finally {
      recognizing.current = false;
    }
  }
  function loop() {
    if (!run.current) return;
    const v = video.current;
    if (
      v &&
      !pauseRef.current &&
      v.readyState >= 2 &&
      v.currentTime > lastTime.current + 0.045
    ) {
      try {
        lastTime.current = v.currentTime;
        const now = performance.now();
        const result = pose.current.detectForVideo(v, now),
          l = result.landmarks?.[0],
          people = result.landmarks?.length || 0;
        const r = engine.current.update(
          l,
          v.videoWidth,
          v.videoHeight,
          v.currentTime,
          people,
        );
        setAngle(r.angle);
        setReliable(r.reliable);
        setFeedback(r.feedback);
        feedbackRef.current = r.feedback;
        setStatus(r.status);
        setReps([...r.reps]);
        draw(l);
        if (videoMode)
          samples.current.push({
            time: v.currentTime,
            people,
            landmarks: l?.map((x: any) => ({
              x: x.x,
              y: x.y,
              visibility: x.visibility,
              presence: x.presence,
            })),
          });
        if (classifier.current) {
          const visible = buffer.current.add(l, v.currentTime, people);
          if (!visible)
            setRecognition({
              status:
                "Recognition paused: show the full body with only one person in frame.",
            });
          else if (
            v.currentTime - lastRecognized.current > 0.5 &&
            !recognizing.current
          ) {
            const features = buffer.current.window();
            if (features) {
              lastRecognized.current = v.currentTime;
              void recognizeWindow(features, generation.current);
            } else
              setRecognition({
                status: "Waiting for a full, clearly visible moving sequence…",
              });
          }
        }
        if (videoMode)
          setProcessed(
            Math.min(100, (v.currentTime / (v.duration || 1)) * 100),
          );
        if (
          profile.voice &&
          profile.coaching !== "Quiet" &&
          r.reps.length > spoke.current &&
          "speechSynthesis" in window
        ) {
          if (
            now - lastSpeech.current >=
            (profile.coaching === "Frequent" ? 2000 : 8000)
          ) {
            speechSynthesis.speak(
              new SpeechSynthesisUtterance(
                `${r.reps.length} measured repetitions`,
              ),
            );
            lastSpeech.current = now;
          }
          spoke.current = r.reps.length;
        }
      } catch (err) {
        setError("Pose processing stopped. " + (err as Error).message);
        stop();
        return;
      }
    }
    frame.current = requestAnimationFrame(loop);
  }
  function useRange() {
    const result = engine.current?.finishCalibration();
    if (result?.error) {
      setError(result.error);
      return;
    }
    setError("");
    setCalibration(result.calibration);
    setCalibrating(false);
    setStatus(
      "Range saved for this set. Return to your start position, then begin.",
    );
    if (videoMode && video.current) {
      interrupt();
      lastTime.current = -1;
      lastRecognized.current = -10;
      video.current.currentTime = 0;
      pauseRef.current = false;
      setPaused(false);
      video.current.play().catch(() => {
        setError("Video playback failed. Try another MP4.");
        stop();
      });
    }
  }
  function finishVideo() {
    if (!run.current || !video.current || !engine.current) return;
    const result = finishUploadedVideo(
      engine.current,
      samples.current,
      video.current.videoWidth,
      video.current.videoHeight,
    );
    release();
    setRunning(false);
    setLoading(false);
    setPaused(false);
    setCalibrating(false);
    setCalibration(result.calibration);
    setReps(result.reps);
    setSummary(result.summary);
    setProcessed(100);
    setStatus(
      result.calibration
        ? "Video analyzed. Review your reps and feedback below."
        : "Video reviewed. See recording feedback below.",
    );
  }
  function togglePause() {
    const value = !paused;
    pauseRef.current = value;
    setPaused(value);
    interrupt();
    if (value) video.current?.pause();
    else
      video.current?.play().catch(() => {
        setError("Playback could not resume. Try starting a new set.");
        stop();
      });
    setStatus(
      value
        ? "Tracking paused. Resume from your calibrated start position."
        : "Return to your calibrated start position.",
    );
  }
  function pickFiles(files: File[]) {
    if (running || loading) {
      setError("End the current set before choosing another video.");
      return;
    }
    const problem = footageError(files);
    if (problem) {
      setError(problem);
      return;
    }
    const file = files[0];
    stop();
    setError("");
    if (source.current) URL.revokeObjectURL(source.current);
    source.current = "";
    setUrl("");
    choose(exercise);
    setVideoMode(true);
    setFileName(file.name);
    setProcessed(0);
    samples.current = [];
    source.current = URL.createObjectURL(file);
    setUrl(source.current);
    setStatus("Video selected. It stays on this device.");
  }
  const targetId = recognition.label
    ? (RECOGNITION_TARGETS as Record<string, string>)[recognition.label]
    : null;
  const target = targetId ? choices.find((e) => e.id === targetId) : null;
  function confirmRecognition() {
    if (!target) return;
    stop();
    choose(target.id);
    setStatus(
      "Suggestion selected. Start a new set and calibrate this variation.",
    );
  }
  const notes = summary;
  return (
    <>
      <div className="coach-source" role="group" aria-label="Analysis source">
        <button
          type="button"
          aria-pressed={!videoMode}
          disabled={running || loading}
          onClick={() => switchSource(false)}
        >
          <Icon name="camera" size={17} />
          Live camera
        </button>
        <button
          type="button"
          aria-pressed={videoMode}
          disabled={running || loading}
          onClick={() => switchSource(true)}
        >
          <Icon name="video" size={17} />
          Upload footage
        </button>
      </div>
      <p className="muted small-text">
        {videoMode
          ? "Choose a recorded set for the same rep tracking and coach feedback. Footage stays on this device."
          : "Record a live set, or upload footage you have already recorded."}
      </p>
      <section
        className={`footage-dropzone${dragging ? " is-dragging" : ""}`}
        aria-label="Upload your workout footage"
        aria-disabled={running || loading}
        onDragEnter={(ev) => {
          ev.preventDefault();
          if (Array.from(ev.dataTransfer.types).includes("Files")) {
            dragDepth.current++;
            setDragging(true);
          }
        }}
        onDragOver={(ev) => {
          ev.preventDefault();
          ev.dataTransfer.dropEffect = running || loading ? "none" : "copy";
        }}
        onDragLeave={(ev) => {
          ev.preventDefault();
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (!dragDepth.current) setDragging(false);
        }}
        onDrop={(ev) => {
          ev.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          pickFiles(Array.from(ev.dataTransfer.files));
        }}
      >
        <Icon name="video" size={24} />
        <div className="footage-copy">
          <h2>
            {dragging
              ? "Drop your video here"
              : "Drop your workout footage here"}
          </h2>
          <p id="footage-help">
            MP4 or MOV · up to 150 MB / 10 minutes · processed on your device
          </p>
          {fileName && url && (
            <p className="footage-filename" role="status">
              Selected: {fileName}
            </p>
          )}
          {(running || loading) && (
            <p>End the current set to choose another video.</p>
          )}
        </div>
        <Button
          secondary
          disabled={running || loading}
          onClick={() => fileInput.current?.click()}
        >
          {url ? "Choose another video" : "Choose video"}
        </Button>
        <input
          ref={fileInput}
          className="sr-only"
          type="file"
          aria-label="Workout footage"
          aria-describedby="footage-help"
          accept="video/mp4,video/quicktime,.mp4,.mov"
          disabled={running || loading}
          tabIndex={-1}
          onChange={(ev) => {
            if (ev.target.files?.length) pickFiles(Array.from(ev.target.files));
            ev.target.value = "";
          }}
        />
      </section>
      <p className="notice">
        <strong>Local movement analysis.</strong> Exercise recognition suggests
        a class; it does not assess form. Rep counting uses your calibrated
        range. Camera estimates cannot measure pain, joint loading, muscle
        activation or injury risk.
      </p>
      <div className="vision-layout">
        <Card>
          <div className="vision-toolbar">
            <Tag>On-device processing</Tag>
            <label className="check-field">
              <Input
                type="checkbox"
                checked={overlay}
                onChange={(ev) => {
                  setOverlay(ev.target.checked);
                  overlayRef.current = ev.target.checked;
                  drawReview();
                }}
              />
              Skeleton overlay
            </label>
          </div>
          <div className="camera-stage">
            <video
              ref={video}
              playsInline
              muted
              src={url || undefined}
              controls={videoMode && !running}
              onTimeUpdate={drawReview}
              onLoadedMetadata={() => {
                if (videoMode && (video.current?.duration || 0) > 600) {
                  setError("Choose a clip no longer than 10 minutes.");
                  setUrl("");
                  if (source.current) URL.revokeObjectURL(source.current);
                  source.current = "";
                  setFileName("");
                }
              }}
              onError={() =>
                setError("This video could not be decoded. Try an H.264 MP4.")
              }
              onEnded={() => {
                if (run.current) {
                  if (videoMode) finishVideo();
                  else {
                    stop();
                    setProcessed(100);
                  }
                }
              }}
              onSeeked={() => {
                if (!run.current) drawReview();
                else if (
                  video.current &&
                  Math.abs(video.current.currentTime - lastTime.current) > 0.3
                ) {
                  interrupt();
                  setStatus(
                    "Playback moved. Return to the calibrated start position.",
                  );
                }
              }}
            />
            <canvas ref={canvas} />
            {running && (
              <div className="camera-readout" aria-hidden="true">
                <span>
                  {calibrating
                    ? "Calibrating range"
                    : `${reps.length} measured reps`}
                </span>
                <strong>
                  {angle === null ? "Tracking paused" : `${Math.round(angle)}°`}
                </strong>
              </div>
            )}

            {!running && !url && (
              <div className="camera-placeholder">
                <Icon name={videoMode ? "video" : "camera"} size={40} />
                <h2>
                  {videoMode
                    ? "Review your movement"
                    : "Your movement, in view"}
                </h2>
                <p>
                  {videoMode
                    ? "Choose a video. Frames are processed locally."
                    : "Start when you are ready. Camera footage stays on this device."}
                </p>
              </div>
            )}
          </div>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          {videoMode && (
            <>
              <progress
                max="100"
                value={processed}
                aria-label="Video analysis progress"
              />
            </>
          )}
          <div className="vision-controls">
            {!running ? (
              <Button
                onClick={start}
                disabled={loading || !spec || (videoMode && !url)}
              >
                <Icon name={videoMode ? "video" : "camera"} size={17} />
                {loading
                  ? "Loading models…"
                  : videoMode
                    ? "Analyze video"
                    : "Enable camera & start"}
              </Button>
            ) : (
              <>
                <Button secondary onClick={togglePause}>
                  {paused ? "Resume" : "Pause"}
                </Button>
                <Button secondary onClick={videoMode ? finishVideo : stop}>
                  End set
                </Button>
              </>
            )}
            <Button secondary onClick={reset} disabled={loading}>
              Reset & recalibrate
            </Button>
            {videoMode && url && !running && (
              <Field label="Playback speed">
                <SearchSelect
                  defaultValue="1"
                  onChange={(ev) => {
                    if (video.current)
                      video.current.playbackRate = +ev.target.value;
                  }}
                >
                  <option value="0.5">0.5×</option>
                  <option value="1">1×</option>
                  <option value="1.5">1.5×</option>
                </SearchSelect>
              </Field>
            )}
          </div>
          <p className="muted small-text" role="status">
            {status}
          </p>
          {running && calibrating && (
            <div className="calibration-panel">
              <h3>
                {videoMode ? "Analyzing your video" : "Calibrate your range"}
              </h3>
              <p>
                {videoMode
                  ? "Your movement range is set automatically. When the video finishes, saved movement data is checked to count reps and give feedback. No extra clicks needed."
                  : "Begin at your intended start position, then move slowly through a comfortable range for a few seconds. Calibration movements are not counted. Recalibrate after changing camera position, variation or setup."}
              </p>
              {!videoMode && (
                <Button
                  onClick={useRange}
                  disabled={
                    !engine.current ||
                    engine.current.counter.samples.length < 20
                  }
                >
                  Use this range
                </Button>
              )}
            </div>
          )}
          {feedback.length > 0 && (
            <div className="tracking-feedback" aria-live="polite">
              {feedback.map((f) => (
                <p key={f.code}>
                  <Icon name="activity" size={16} />
                  {f.text}
                </p>
              ))}
            </div>
          )}
        </Card>
        <div>
          <Card data-tour="movement-selection">
            <Field label="Exercise · confirmed selection">
              <SearchSelect
                value={exercise}
                disabled={running || loading}
                onChange={(ev) => choose(ev.target.value)}
              >
                {choices.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                    {specFor(e) ? "" : " · unsupported"}
                  </option>
                ))}
              </SearchSelect>
            </Field>
            {!spec ? (
              <p className="notice">
                No reliable movement rule is available for this exercise.
                Recognition may name a class, but form analysis and rep counting
                remain unavailable.
              </p>
            ) : (
              <>
                <Field label="Camera view">
                  <SearchSelect
                    value={view}
                    disabled={running || loading}
                    onChange={(ev) => {
                      setView(ev.target.value);
                      setCalibration(null);
                      setReps([]);
                      setSummary(null);
                      engine.current = null;
                    }}
                  >
                    <option value="side">Side</option>
                    <option value="front">Front</option>
                    <option value="oblique">Oblique (about 45°)</option>
                  </SearchSelect>
                </Field>
                <p className="muted small-text">
                  <strong>Recommended: {spec.view}.</strong> Keep the{" "}
                  {spec.signal === "ankle"
                    ? "knee, heel and toe"
                    : "measured joints"}{" "}
                  visible. Camera view is selected by you, not verified
                  automatically.
                </p>
                <div className="vision-metrics">
                  <div>
                    <span>Complete measured reps</span>
                    <strong>{reps.length}</strong>
                  </div>
                  <div>
                    <span>Projected {spec.signal} angle</span>
                    <strong>
                      {angle === null ? "—" : `${Math.round(angle)}°`}
                    </strong>
                  </div>
                </div>
                {calibration && (
                  <p className="muted small-text">
                    Calibrated range: {Math.round(calibration.low)}–
                    {Math.round(calibration.high)}°. This is your reference, not
                    an ideal form target.
                  </p>
                )}
                <p className="muted">{spec.cue}</p>
                <p className="muted small-text">{spec.limitation}</p>
              </>
            )}
          </Card>
          <Card data-tour="recognition">
            <h3>Automatic recognition</h3>
            <label className="check-field">
              <Input
                type="checkbox"
                checked={recognize}
                disabled={running || loading}
                onChange={(ev) => {
                  setRecognize(ev.target.checked);
                  setRecognition({
                    status: ev.target.checked
                      ? "A pretrained 22-class model will run when tracking starts."
                      : "Recognition is off. Exercise selection is manual.",
                  });
                }}
              />
              Suggest an exercise
            </label>
            <p className="muted small-text">{recognition.status}</p>
            {recognition.candidate && (
              <p className="recognition-candidate">
                <strong>
                  {recognition.label ? "Suggested: " : "Candidate: "}
                  {recognition.candidate}
                </strong>
                <small>
                  Model probability{" "}
                  {Math.round((recognition.probability || 0) * 100)}% · not a
                  form score or calibrated accuracy.
                </small>
              </p>
            )}
            {recognition.label &&
              (target ? (
                <Button secondary onClick={confirmRecognition}>
                  Use {target.name}
                </Button>
              ) : (
                <p className="notice">
                  Recognized class: {recognition.label}. Form analysis for this
                  class is unsupported.
                </p>
              ))}
            <p className="muted small-text">
              Low confidence, static poses, obscured full-body landmarks and
              multiple people prevent suggestions. Equipment and exercise
              variations still need your confirmation.
            </p>
          </Card>
          <Card>
            <h3>Save this analysis</h3>
            <label className="check-field">
              <Input
                type="checkbox"
                checked={consent}
                onChange={(ev) => setConsent(ev.target.checked)}
              />
              I consent to saving rep measurements and written observations in
              my account.
            </label>
            <Button
              secondary
              disabled={!consent || !reps.length || running}
              onClick={() =>
                onSave({
                  exercise_id: exercise,
                  reps,
                  mode: "experimental-rule-based",
                  consent,
                  details: {
                    version: 2,
                    view,
                    calibration,
                    summary: notes,
                    recognition: recognition.label || null,
                  },
                })
              }
            >
              Save measurements
            </Button>
            <p className="muted small-text">
              Video frames and landmarks stay on this device.
            </p>
          </Card>
        </div>
      </div>
      <Card className="set-review">
        <div ref={reviewRef} className="section-title">
          <h2>Your set feedback</h2>
          <Tag>Observations, not a form score</Tag>
        </div>
        {notes ? (
          <>
            <div className="analysis-summary">
              <div>
                <strong>{notes.reps}</strong>
                <span>Complete reps</span>
              </div>
              <div>
                <strong>
                  {notes.medianRom === null
                    ? "—"
                    : `${Math.round(notes.medianRom)}°`}
                </strong>
                <span>Median projected ROM</span>
              </div>
              <div>
                <strong>
                  {notes.medianDuration === null
                    ? "—"
                    : `${notes.medianDuration.toFixed(1)} s`}
                </strong>
                <span>Median rep time</span>
              </div>
            </div>
            {notes.coaching?.length ? (
              <div className="set-coaching">
                {notes.coaching.map((item: Any, i: number) => (
                  <section key={i}>
                    <h3>{item.title}</h3>
                    <p className="muted">
                      <strong>What I saw:</strong> {item.observation}
                    </p>
                    <p>
                      <strong>What to do:</strong> {item.action}
                    </p>
                  </section>
                ))}
              </div>
            ) : (
              notes.notes.map((n: string, i: number) => (
                <p className="muted" key={i}>
                  {n}
                </p>
              ))
            )}
            <p className="muted small-text">
              {notes.limitation} Compare only recordings made with the same view
              and setup.
            </p>
          </>
        ) : (
          <Empty
            title={running ? "Your set is in progress" : "No completed set yet"}
            text="End your set or finish video analysis to see what was observed and what to focus on next set."
          />
        )}
      </Card>
      <Card>
        <h2>Rep-by-rep measurements</h2>
        {reps.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Rep</th>
                  <th>Start</th>
                  <th>Duration</th>
                  <th>Projected ROM</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {reps.map((r, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{r.start.toFixed(1)} s</td>
                    <td>{(r.end - r.start).toFixed(2)} s</td>
                    <td>{r.rom.toFixed(0)}°</td>
                    <td>
                      {videoMode ? (
                        <button
                          className="text-button"
                          disabled={running}
                          onClick={() => {
                            if (video.current) {
                              video.current.currentTime = r.start;
                              video.current.play();
                            }
                          }}
                        >
                          Play rep
                        </button>
                      ) : (
                        "Live session"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">
            Calibrate your comfortable range, then return through both endpoints
            to count a complete rep. Partial movements and interrupted tracking
            are excluded.
          </p>
        )}
      </Card>
      <Card>
        <h2>Saved analysis history</h2>
        {analyses.length ? (
          analyses.map((a) => (
            <details key={a.id} className="saved-analysis">
              <summary>
                {choices.find((e) => e.id === a.exercise_id)?.name ||
                  a.exercise_id}{" "}
                · {a.reps.length} measured cycles ·{" "}
                {new Date(a.created).toLocaleDateString()}
              </summary>
              <p className="muted small-text">
                {a.source} · Experimental camera estimates
              </p>
              {a.details?.summary?.coaching?.length ? (
                <div className="set-coaching">
                  {a.details.summary.coaching.map((item: Any, i: number) => (
                    <section key={i}>
                      <h3>{item.title}</h3>
                      <p className="muted">{item.observation}</p>
                      <p>
                        <strong>What to do:</strong> {item.action}
                      </p>
                    </section>
                  ))}
                </div>
              ) : (
                a.details?.summary?.notes?.map((n: string, i: number) => (
                  <p key={i} className="muted">
                    {n}
                  </p>
                ))
              )}
              {a.reps.map((r: Any, i: number) => (
                <div className="list-row" key={i}>
                  <span>Rep {i + 1}</span>
                  <span>
                    {(r.end - r.start).toFixed(2)} s · {r.rom.toFixed(0)}°
                    projected ROM
                  </span>
                </div>
              ))}
              <Button secondary danger onClick={() => onDelete(a.id)}>
                Delete measurements
              </Button>
            </details>
          ))
        ) : (
          <p className="muted">
            No analyses saved. Saving requires your consent.
          </p>
        )}
      </Card>
      <details className="analysis-coverage">
        <summary>Exercise coverage and limitations</summary>
        <p className="muted">
          {choices.filter((e) => specFor(e)).length} variations support
          calibrated movement analysis when the relevant joints are visible.
          Wrist curls, wrist extensions and hip adduction are unsupported. Hip
          thrusts, planks and Russian twists can be recognized by the classifier
          but have no form-analysis rule. No camera system here verifies safe
          loading, diagnoses pain or measures muscle activation.
        </p>
      </details>
    </>
  );
}

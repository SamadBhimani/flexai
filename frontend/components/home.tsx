"use client";
import { Any, Button, Icon, Tag } from "./ui";
const coaching = [
  {
    page: "AI Coach",
    icon: "camera",
    title: "Live form coach",
    description: "Use your camera for rep tracking and form feedback.",
    action: "Open camera coach",
  },
  {
    page: "Video Analysis",
    icon: "video",
    title: "Analyze a workout video",
    description: "Upload footage for automatic rep counts and set feedback.",
    action: "Upload video",
  },
  {
    page: "AI Assistant",
    icon: "assistant",
    title: "Training assistant",
    description: "Get answers to training questions with cited sources.",
    action: "Ask a question",
  },
];
const tools = [
  {
    page: "Community",
    icon: "community",
    title: "Workout feed",
    description: "Share completed sessions and encourage others",
  },
  {
    page: "Exercise Library",
    icon: "library",
    title: "Exercise library",
    description: "Movement setup, technique and alternatives",
  },
];
export default function Home({
  name,
  program,
  today,
  active,
  busy,
  analytics,
  workouts,
  exercises,
  onStart,
  onNavigate,
}: {
  name: string;
  program: Any | null;
  today: string | null;
  active: Any | undefined;
  busy: boolean;
  analytics: Any;
  workouts: Any[];
  exercises: Any[];
  onStart: (name?: string) => void;
  onNavigate: (page: string) => void;
}) {
  const isRest = today === "Rest";
  const routine =
    active?.routine || program?.templates.find((t: Any) => t.name === today);
  const title =
    active?.name || (isRest ? "Rest & recovery" : today || "Your next session");
  const completed = workouts.filter((w) => w.finished);
  const recent = completed.slice().reverse().slice(0, 3);
  const series = analytics.series || [];
  const max = Math.max(...series.map((s: Any) => Number(s.sets || 0)), 1);
  return (
    <div className="home-content">
      <header className="home-greeting">
        <div>
          <h1>
            {name ? `Welcome back, ${name.split(" ")[0]}` : "Your training"}
          </h1>
          <p>Your training, in perspective.</p>
        </div>
        <time dateTime={new Date().toISOString().slice(0, 10)}>
          {new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "short",
            day: "numeric",
          })}
        </time>
      </header>
      <section
        className="home-coaching"
        aria-labelledby="home-coaching-heading"
      >
        <div className="home-coaching-heading">
          <h2 id="home-coaching-heading">Coaching & movement</h2>
          <p>Check your form, review a video, or get training guidance.</p>
        </div>
        <div className="coaching-actions">
          {coaching.map((tool, index) => (
            <button
              key={tool.page}
              className={`coaching-action${index === 0 ? " coaching-action-primary" : ""}`}
              onClick={() => onNavigate(tool.page)}
            >
              <Icon name={tool.icon} size={24} />
              <span className="coaching-action-copy">
                <strong>{tool.title}</strong>
                <span>{tool.description}</span>
              </span>
              <span className="coaching-action-link">
                {tool.action}
                <Icon name="chevron" size={16} />
              </span>
            </button>
          ))}
        </div>
      </section>
      <div className="home-overview" data-tour="home">
        <section className="today-workout">
          <div className="section-title">
            <h2>Today’s session</h2>
            {active ? <Tag>In progress</Tag> : <Icon name="workout" />}
          </div>
          <h3 className="session-name">{title}</h3>
          <p className="muted">
            {isRest && !active
              ? "Take time to recover before your next session."
              : program?.split ||
                "Build a program around your goals and schedule."}
          </p>
          {routine && (
            <div className="today-details">
              <span>{routine.items.length} exercises</span>
              <span>
                <Icon name="clock" size={15} />~{routine.estimated_minutes} min
              </span>
            </div>
          )}
          <div className="home-session-preview">
            {routine?.items.slice(0, 3).map((item: Any, i: number) => (
              <div key={i}>
                <span>
                  {exercises.find((e) => e.id === item.exercise_id)?.name ||
                    `Exercise ${i + 1}`}
                </span>
                <span>
                  {item.sets} × {item.rep_min}–{item.rep_max} reps
                </span>
              </div>
            ))}
            {!routine && (
              <p className="muted">
                {program
                  ? "Your next workout is ready in your program."
                  : "Complete your profile to get started."}
              </p>
            )}
          </div>
          <div className="today-primary">
            <Button
              disabled={busy}
              onClick={() =>
                !program
                  ? onNavigate("Profile")
                  : isRest && !active
                    ? onNavigate("My Program")
                    : onStart(
                        active?.template || today || program.templates[0]?.name,
                      )
              }
            >
              <Icon name={isRest && !active ? "program" : "play"} size={17} />
              {!program
                ? "Set up program"
                : active
                  ? "Resume workout"
                  : isRest
                    ? "View program"
                    : "Start workout"}
            </Button>
            <button
              className="text-button"
              onClick={() => onNavigate("Workout")}
            >
              Workout tracker <Icon name="chevron" size={15} />
            </button>
          </div>
        </section>
        <section className="home-progress">
          <div className="section-title">
            <h2>Training overview</h2>
            <button
              className="text-button"
              onClick={() => onNavigate("Progress")}
            >
              View progress <Icon name="chevron" size={15} />
            </button>
          </div>
          <div className="home-metrics">
            <div>
              <strong>{analytics.workouts || 0}</strong>
              <span>Sessions</span>
            </div>
            <div>
              <strong>{analytics.working_sets || 0}</strong>
              <span>Working sets</span>
            </div>
            <div>
              <strong>{analytics.records?.length || 0}</strong>
              <span>Exercise records</span>
            </div>
          </div>
          {series.length > 0 ? (
            <div className="mini-history">
              <p className="muted">Working sets · recent sessions</p>
              <div
                className="session-bars"
                role="img"
                aria-label={series
                  .slice(-12)
                  .map((s: Any) => `${s.date}: ${s.sets} sets`)
                  .join("; ")}
              >
                {series.slice(-12).map((s: Any, i: number) => (
                  <div key={i} title={`${s.date}: ${s.sets} sets`}>
                    <i
                      style={{
                        height: `${Math.max(4, (Number(s.sets || 0) / max) * 100)}%`,
                      }}
                    />
                    <span>{String(s.date).slice(5)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="home-progress-empty">
              <Icon name="progress" size={26} />
              <div>
                <h3>Start building your history</h3>
                <p>Finish a workout to see your training trends here.</p>
              </div>
            </div>
          )}
          <p className="home-data-note">
            All-time totals from your recorded training.
          </p>
        </section>
      </div>
      <div className="home-secondary">
        <section className="home-tools">
          <h2>Explore more</h2>
          <div className="tool-list">
            {tools.map((t) => (
              <button key={t.page} onClick={() => onNavigate(t.page)}>
                <Icon name={t.icon} />
                <span>
                  <strong>{t.title}</strong>
                  <small>{t.description}</small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
            ))}
          </div>
        </section>
        <section className="recent-sessions">
          <div className="section-title">
            <h2>Recent sessions</h2>
            <button
              className="text-button"
              onClick={() => onNavigate("Workout")}
            >
              History <Icon name="chevron" size={15} />
            </button>
          </div>
          {recent.length ? (
            recent.map((w) => (
              <div className="list-row" key={w.id}>
                <span>
                  <strong>{w.name}</strong>
                  <small>{new Date(w.finished).toLocaleDateString()}</small>
                </span>
                <span>{w.sets.filter((s: Any) => !s.warmup).length} sets</span>
              </div>
            ))
          ) : (
            <div className="recent-empty">
              <p>No completed sessions yet.</p>
              <span>Every session you finish will appear here.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

"use client";
import { TransitionPanel } from "./motion-primitives/transition-panel";
import { useEffect, useRef } from "react";
import { Any, Brand, Button, Icon, LogoMark, Tag } from "./ui";
import { QuickSetupFields, setupSteps } from "./profile";

export function LaunchScreen() {
  return (
    <div className="launch-screen" role="status" aria-label="Opening FlexAI">
      <div className="launch-identity">
        <span className="launch-symbol">
          <LogoMark size={92} />
        </span>
        <div className="launch-wordmark">
          Flex<span>AI</span>
        </div>
        <p>Built for your next rep.</p>
      </div>
      <span className="launch-caption">YOUR TRAINING. YOUR PROGRESS.</span>
    </div>
  );
}

export function WelcomeScreen({
  onNext,
  onSignIn,
}: {
  onNext: () => void;
  onSignIn: () => void;
}) {
  return (
    <div className="intro-screen welcome-screen">
      <header className="intro-header">
        <Brand />
        <button className="text-button" onClick={onSignIn}>
          Sign in
        </button>
      </header>
      <main className="welcome-content screen-enter">
        <div className="welcome-symbol">
          <LogoMark size={104} />
        </div>

        <h1>
          Welcome to <span>FlexAI.</span>
        </h1>
        <p className="welcome-summary">
          Your personal space to train with purpose. Build a program that fits
          your life, track every session, and see the progress you earn.
        </p>
        <div className="welcome-features">
          <div>
            <Icon name="program" />
            <span>
              A plan made for you
              <small>Your goals, your equipment, your schedule.</small>
            </span>
          </div>
          <div>
            <Icon name="workout" />
            <span>
              Every rep, recorded
              <small>Simple workout logging that keeps you moving.</small>
            </span>
          </div>
          <div>
            <Icon name="assistant" />
            <span>
              Support along the way
              <small>
                Evidence-informed guidance and a local movement lab.
              </small>
            </span>
          </div>
        </div>
      </main>
      <div className="intro-bottom">
        <div>
          <span className="welcome-step-label">LET’S MAKE IT PERSONAL</span>
          <Button onClick={onNext}>Next</Button>
          <p>A few details, then a plan that fits your life.</p>
        </div>
      </div>
    </div>
  );
}

const subtitles = [
  "Three quick details to get started.",
  "Fit training into your week.",
  "A starting plan you can change any time.",
];
export function SetupScreen({
  step,
  draft,
  setDraft,
  exercises,
  preview,
  busy,
  error,
  onBack,
  onNext,
}: {
  step: number;
  draft: Any;
  setDraft: (p: Any) => void;
  exercises: Any[];
  preview: Any | null;
  busy: boolean;
  error: string;
  onBack: () => void;
  onNext: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  return (
    <div className="intro-screen setup-screen" aria-busy={busy}>
      <header className="intro-header">
        <Brand />
        <span className="setup-counter">
          {step + 1} <span>/ {setupSteps.length}</span>
        </span>
      </header>
      <form
        className="setup-form"
        onSubmit={(event) => {
          event.preventDefault();
          onNext();
        }}
      >
        <main className="setup-content screen-enter" key={step}>
          <div
            className="setup-progress"
            aria-label={`Step ${step + 1} of ${setupSteps.length}`}
          >
            {setupSteps.map((label, i) => (
              <span key={label} className={i <= step ? "complete" : ""} />
            ))}
          </div>

          <h1 ref={heading} tabIndex={-1}>
            {setupSteps[step]}
          </h1>
          <p className="setup-subtitle">{subtitles[step]}</p>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <TransitionPanel
            activeIndex={step}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            variants={{
              enter: { opacity: 0, x: 8 },
              center: { opacity: 1, x: 0 },
              exit: { opacity: 0, x: -8 },
            }}
          >
            {setupSteps.map((_, index) => (
              <QuickSetupFields
                key={index}
                p={draft}
                set={setDraft}
                step={index}
              />
            ))}
          </TransitionPanel>
          {step === 2 && preview && (
            <div className="setup-preview">
              <h2>{preview.split}</h2>
              <p className="muted">{preview.philosophy}</p>
              {preview.templates.map((t: Any) => (
                <section className="preview-routine" key={t.name}>
                  <div className="section-title">
                    <h3>{t.name}</h3>
                    <span className="muted">~{t.estimated_minutes} min</span>
                  </div>
                  {t.items.map((item: Any) => (
                    <div className="list-row" key={item.exercise_id}>
                      <span>{byId[item.exercise_id]?.name}</span>
                      <Tag>
                        {item.sets} × {item.rep_min}–{item.rep_max}
                      </Tag>
                    </div>
                  ))}
                </section>
              ))}
              {preview.omitted.length > 0 && (
                <details className="omissions">
                  <summary>
                    Review time and equipment tradeoffs (
                    {preview.omitted.length})
                  </summary>
                  <ul>
                    {preview.omitted.map((text: string, i: number) => (
                      <li key={i}>{text}</li>
                    ))}
                  </ul>
                </details>
              )}
              <p className="muted">
                You can edit your program and swap exercises after confirming.
              </p>
              {preview.validation.length > 0 && (
                <p className="alert">{preview.validation.join(" ")}</p>
              )}
            </div>
          )}
        </main>
        <div className="intro-bottom">
          <div className="setup-actions">
            {step > 0 && (
              <Button type="button" secondary onClick={onBack} disabled={busy}>
                Back
              </Button>
            )}
            <Button
              type="submit"
              disabled={busy || (step === 2 && !!preview?.validation.length)}
            >
              {busy
                ? "Saving…"
                : step === 2
                  ? "Start my training"
                  : step === 1
                    ? "Review my program"
                    : "Next"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

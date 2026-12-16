"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Icon } from "./ui";
import { SearchSelect } from "./search-select";
import {
  tutorialSteps,
  validTourIndex,
  advanceTour,
} from "./tutorial-steps.mjs";

export default function QuickTutorial({
  busy,
  onDone,
  onNavigate,
  page,
  userId,
}: {
  busy: boolean;
  onDone: () => void;
  onNavigate: (page: string) => void;
  page: string;
  userId: string;
}) {
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [tried, setTried] = useState<string[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [found, setFound] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const target = useRef<HTMLElement | null>(null);
  const navigate = useRef(onNavigate);
  const key = `flexai-guided-tour-v2:${userId}`;
  const current = tutorialSteps[step];
  const onPage = page === current.page;
  useEffect(() => {
    navigate.current = onNavigate;
  }, [onNavigate]);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "null");
      if (saved) {
        setStep(validTourIndex(saved.step));
        setTried(
          Array.isArray(saved.tried)
            ? saved.tried.filter((id: unknown) =>
                tutorialSteps.some((s) => s.id === id),
              )
            : [],
        );
      }
    } catch {
      /* Storage can be unavailable in private browsing. */
    }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    navigate.current(current.page);
    setCollapsed(false);
    heading.current?.focus({ preventScroll: true });
  }, [step, ready, current.page]);
  useEffect(() => {
    if (ready)
      try {
        sessionStorage.setItem(key, JSON.stringify({ step, tried }));
      } catch {}
  }, [step, tried, ready, key]);
  useEffect(() => {
    if (!ready || !onPage) {
      setFound(false);
      return;
    }
    let last: HTMLElement | null = null;
    const locate = () => {
      const next =
        Array.from(document.querySelectorAll<HTMLElement>(current.target)).find(
          (el) => el.getClientRects().length > 0,
        ) || null;
      if (last !== next) {
        last?.classList.remove("tour-target");
        next?.classList.add("tour-target");
        last = next;
        target.current = next;
      }
      setFound(Boolean(next));
    };
    locate();
    const observer = new MutationObserver(locate);
    observer.observe(document.querySelector("main") || document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "hidden", "aria-hidden"],
    });
    const observe = (ev: Event) => {
      if (!(ev.target instanceof Element) || panel.current?.contains(ev.target))
        return;
      // A chapter is acknowledged only after interaction with a real control.
      if (!ev.target.closest("button,input,select,textarea,summary,a")) return;
      if (ev.target.closest(current.target))
        setTried((previous) =>
          previous.includes(current.id) ? previous : [...previous, current.id],
        );
    };
    document.addEventListener(current.event, observe, true);
    return () => {
      observer.disconnect();
      document.removeEventListener(current.event, observe, true);
      last?.classList.remove("tour-target");
      target.current = null;
    };
  }, [step, ready, onPage, current]);
  function showControls() {
    if (!onPage) {
      onNavigate(current.page);
      return;
    }
    const el = target.current;
    if (!el) return;
    const control = el.matches("input,select,textarea,button,summary,a")
      ? el
      : el instanceof HTMLDetailsElement && !el.open
        ? el.querySelector<HTMLElement>("summary")
        : el.querySelector<HTMLElement>(
            "input:not([type=hidden]):not(:disabled),select:not(:disabled),textarea",
          ) || el.querySelector<HTMLElement>("button:not(:disabled),summary,a");
    if (window.innerWidth < 720) setCollapsed(true);
    control?.focus({ preventScroll: true });
    const rect = (control || el).getBoundingClientRect();
    const panelHeight =
      window.innerWidth < 720 ? 70 : panel.current?.offsetHeight || 280;
    const available = window.innerHeight - panelHeight - 100;
    window.scrollTo({
      top: Math.max(
        0,
        window.scrollY +
          rect.top -
          Math.max(100, (available - Math.min(rect.height, available)) / 2),
      ),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }
  function move(direction: number) {
    setStep(advanceTour(step, direction));
  }
  function finish() {
    try {
      sessionStorage.removeItem(key);
    } catch {}
    onDone();
  }
  if (!ready) return null;
  return (
    <aside
      ref={panel}
      className={`guided-tour${collapsed ? " is-collapsed" : ""}`}
      aria-label="Interactive FlexAI tutorial"
    >
      <div className="tour-heading-row">
        <span className="tour-count">
          {step + 1} / {tutorialSteps.length}
        </span>
        <h2 ref={heading} tabIndex={-1}>
          {collapsed ? current.title : "Explore FlexAI"}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={collapsed ? "Expand tutorial" : "Minimize tutorial"}
          onClick={() => setCollapsed(!collapsed)}
        >
          <Icon name={collapsed ? "up" : "down"} size={18} />
        </button>
        <button
          type="button"
          className="text-button"
          disabled={busy}
          onClick={finish}
        >
          Skip tour
        </button>
      </div>
      {collapsed ? (
        <div className="tour-compact-actions">
          <span role="status">
            {tried.includes(current.id)
              ? "Tried it"
              : "Try the highlighted controls"}
          </span>
          <Button
            disabled={busy}
            onClick={() =>
              step === tutorialSteps.length - 1 ? finish() : move(1)
            }
          >
            {step === tutorialSteps.length - 1 ? "Finish" : "Next"}
          </Button>
        </div>
      ) : (
        <>
          <progress
            value={step + 1}
            max={tutorialSteps.length}
            aria-label="Tutorial progress"
          />
          <FieldJump step={step} change={setStep} />
          <div className="tour-copy" aria-live="polite" aria-atomic="true">
            <h3>{current.title}</h3>
            <p>{current.text}</p>
            <p className="tour-task">
              <strong>
                {tried.includes(current.id) ? "Tried it. " : "Try it: "}
              </strong>
              {current.try}
            </p>
          </div>
          {!onPage && (
            <p className="muted small-text">
              You are exploring another screen. Return here or choose the next
              feature.
            </p>
          )}
          {onPage && !found && (
            <p className="muted small-text">
              These controls appear when this feature has content. You can
              continue and revisit later.
            </p>
          )}
          <div className="tour-actions">
            <Button
              secondary
              disabled={busy || (onPage && !found)}
              onClick={showControls}
            >
              {onPage ? "Show controls" : `Go to ${current.page}`}
            </Button>
            <div>
              <Button
                secondary
                disabled={busy || step === 0}
                onClick={() => move(-1)}
              >
                Back
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  step === tutorialSteps.length - 1 ? finish() : move(1)
                }
              >
                {step === tutorialSteps.length - 1
                  ? "Finish tour"
                  : "Next feature"}
              </Button>
            </div>
          </div>
          <p className="tour-footnote">
            Use your own pace. You can continue without trying an action.
          </p>
        </>
      )}
    </aside>
  );
}
function FieldJump({
  step,
  change,
}: {
  step: number;
  change: (step: number) => void;
}) {
  return (
    <label className="tour-jump">
      <span>Jump to a feature</span>
      <SearchSelect
        aria-label="Jump to a feature"
        value={step}
        onChange={(ev) => change(validTourIndex(Number(ev.target.value)))}
      >
        {tutorialSteps.map((s, i) => (
          <option key={s.id} value={i}>
            {i + 1}. {s.title}
          </option>
        ))}
      </SearchSelect>
    </label>
  );
}

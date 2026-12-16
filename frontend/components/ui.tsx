"use client";
import React from "react";
import {
  Activity,
  Users,
  Heart,
  LayoutDashboard,
  Dumbbell,
  CalendarDays,
  Camera,
  Video,
  ChartNoAxesCombined,
  BookOpen,
  MessageCircle,
  UserRound,
  Settings,
  Check,
  Plus,
  X,
  Search,
  ArrowLeftRight,
  Timer,
  Play,
  LogOut,
  ChevronRight,
  Download,
  Trash2,
  Menu,
  Star,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { Card as ShadcnCard } from "./primitives/card";
import { Button as ShadcnButton } from "./primitives/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./primitives/dialog";
export function Icon({
  name = "activity",
  size = 20,
}: {
  name?: string;
  size?: number;
}) {
  const icons: Record<string, typeof Activity> = {
    activity: Activity,
    community: Users,
    heart: Heart,
    dashboard: LayoutDashboard,
    workout: Dumbbell,
    program: CalendarDays,
    camera: Camera,
    video: Video,
    progress: ChartNoAxesCombined,
    library: BookOpen,
    assistant: MessageCircle,
    profile: UserRound,
    settings: Settings,
    check: Check,
    plus: Plus,
    close: X,
    search: Search,
    swap: ArrowLeftRight,
    clock: Timer,
    play: Play,
    logout: LogOut,
    chevron: ChevronRight,
    download: Download,
    trash: Trash2,
    menu: Menu,
    star: Star,
    up: ChevronUp,
    down: ChevronDown,
  };
  const Glyph = icons[name] || Activity;
  return <Glyph size={size} strokeWidth={1.7} aria-hidden="true" />;
}
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden="true"
    >
      <g
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M13 36h46" />
        <rect x="13" y="23" width="8" height="26" rx="2" />
        <rect x="5" y="28" width="8" height="16" rx="2" />
        <rect x="51" y="23" width="8" height="26" rx="2" />
        <rect x="59" y="28" width="8" height="16" rx="2" />
        <rect x="27" y="27" width="18" height="18" rx="5" />
        <path d="M32 22v5m8-5v5M32 45v5m8-5v5M22 32h5m-5 8h5m18-8h5m-5 8h5" />
        <path d="m32 37 3-5 5 8m-7-3h6" strokeWidth="2" />
      </g>
    </svg>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <span className="brandmark">
        <LogoMark />
      </span>
      Flex<span>AI</span>
    </div>
  );
}
export function Button({
  children,
  secondary = false,
  danger = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  secondary?: boolean;
  danger?: boolean;
}) {
  return (
    <ShadcnButton
      {...props}
      variant={danger ? "destructive" : secondary ? "outline" : "default"}
      className={`${secondary ? "button secondary" : "button"} ${danger ? "danger" : ""} ${props.className || ""}`}
    >
      {children}
    </ShadcnButton>
  );
}
export function Card({
  children,
  className = "",
  ...p
}: React.HTMLAttributes<HTMLElement>) {
  return (
    <ShadcnCard {...p} className={`card ${className}`}>
      {children}
    </ShadcnCard>
  );
}
export function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name="activity" size={28} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  if (React.isValidElement(children) && children.type === "div")
    return (
      <fieldset className="field">
        <legend>{label}</legend>
        {children}
      </fieldset>
    );
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Tag({
  children,
  accent = false,
}: {
  children: React.ReactNode;
  accent?: boolean;
}) {
  return <span className={`tag ${accent ? "accent" : ""}`}>{children}</span>;
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="modal">
        <DialogHeader className="modal-header">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            {title} options
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export async function api(path: string, method = "GET", body?: unknown) {
  const isForm = body instanceof FormData;
  const r = await fetch("/api" + path, {
    method,
    headers: body && !isForm ? { "content-type": "application/json" } : {},
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = await r.json();
  if (!r.ok) {
    const d = data.detail;
    throw Error(
      typeof d === "string"
        ? d
        : Array.isArray(d)
          ? d
              .map((x: unknown) =>
                typeof x === "string" ? x : JSON.stringify(x),
              )
              .join("; ")
          : "Request failed",
    );
  }
  return data;
}
export type Any = Record<string, any>;
export const defaultProfile = {
  name: "",
  age: null,
  height: null,
  weight: null,
  experience: "Beginner",
  goal: "Hypertrophy",
  days: 3,
  preferred_days: [0, 2, 4],
  duration: 60,
  equipment: ["machine", "cable", "dumbbells", "barbell", "bodyweight"],
  preferred: [],
  disliked: [],
  favorites: [],
  priorities: [],
  limitations: "",
  current_routine: "",
  units: "lb",
  effort: "0–1 RIR",
  custom_rir: 2,
  split: "Auto",
  schedule_mode: "fixed",
  schedule_anchor: new Date().toISOString().slice(0, 10),
  voice: false,
  camera: "user",
  coaching: "Balanced",
  onboarded: false,
  tutorial_seen: false,
};
export function ExerciseFacts({ e }: { e: Any }) {
  return (
    <div className="facts">
      <p>
        <b>Primary</b>
        {e.primary.join(", ")}
      </p>
      <p>
        <b>Secondary</b>
        {e.secondary.join(", ") || "None assigned"}
      </p>
      <p>
        <b>Pattern</b>
        {e.pattern}
      </p>
      <p>
        <b>Equipment</b>
        {e.equipment.join(", ")}
      </p>
      <p>
        <b>Stability</b>
        {e.stability}
      </p>
      <p>
        <b>Joint actions</b>
        {e.joint_actions}
      </p>
      <p>
        <b>Resistance</b>
        {e.resistance}
      </p>
      <p>
        <b>Tracking</b>
        {e.tracking}{" "}
        {e.camera_angles.length ? `· ${e.camera_angles.join(", ")} view` : ""}
      </p>
      <p>
        <b>Setup</b>
        {e.setup}
      </p>
      <p>
        <b>Technique</b>
        {e.technique}
      </p>
      <p>
        <b>Limitations</b>
        {e.limitations}
      </p>
    </div>
  );
}

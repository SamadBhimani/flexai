"use client";
import { ThemeProvider, useTheme } from "next-themes";
import { MotionConfig } from "motion/react";
import { Moon, Sun } from "lucide-react";
export function Theme({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem={false}
        storageKey="flexai.theme"
        disableTransitionOnChange
      >
        {children}
      </ThemeProvider>
    </MotionConfig>
  );
}
export function ThemeControl() {
  const { theme, setTheme } = useTheme();
  return (
    <section className="appearance-setting">
      <div>
        <h2>Appearance</h2>
        <p className="muted">
          Choose the display that suits your training environment.
        </p>
      </div>
      <div className="theme-options" role="group" aria-label="Color theme">
        {[
          ["dark", "Dark", Moon],
          ["light", "Light", Sun],
        ].map(([value, label, Icon]) => {
          const Glyph = Icon as typeof Moon;
          return (
            <button
              key={String(value)}
              type="button"
              aria-pressed={theme === value}
              onClick={() => setTheme(String(value))}
            >
              <Glyph size={18} />
              {String(label)}
            </button>
          );
        })}
      </div>
    </section>
  );
}

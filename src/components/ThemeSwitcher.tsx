import { Monitor, Moon, Sun } from "lucide-react";
import type { ThemePreference } from "../lib/theme";

const OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  shortLabel: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light", shortLabel: "Light", icon: Sun },
  { value: "dark", label: "Dark", shortLabel: "Dark", icon: Moon },
  { value: "system", label: "System Default", shortLabel: "System", icon: Monitor },
];

interface ThemeSwitcherProps {
  value: ThemePreference;
  onChange: (next: ThemePreference) => void;
  variant?: "segmented" | "compact";
}

export function ThemeSwitcher({ value, onChange, variant = "segmented" }: ThemeSwitcherProps) {
  if (variant === "compact") {
    return (
      <div
        role="group"
        aria-label="Theme preference"
        className="inline-flex items-center p-0.5 rounded-lg bg-surface-container border border-line shrink-0"
      >
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              title={`Theme: ${opt.label}`}
              aria-label={`Use ${opt.label} theme`}
              aria-pressed={active}
              className={`inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors cursor-pointer ${
                active
                  ? "bg-canvas text-gblue-dark m3-elev-1"
                  : "text-muted hover:text-charcoal"
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Appearance theme"
      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all cursor-pointer ${
              active
                ? "bg-gblue-soft border-gblue/50 text-gblue-deep"
                : "bg-surface border-line text-ink hover:bg-surface-container hover:border-line-strong"
            }`}
          >
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                active ? "bg-canvas text-gblue-dark m3-elev-1" : "bg-canvas text-muted"
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-charcoal leading-tight">{opt.label}</p>
              <p className="text-xs text-muted mt-0.5">
                {opt.value === "light"
                  ? "Bright workspace"
                  : opt.value === "dark"
                  ? "Low-glare navy"
                  : "Follows OS setting"}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

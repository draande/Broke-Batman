"use client";
import { useState } from "react";
import {
  SlidersHorizontal,
  ScanEye,
  EyeOff,
  MessageSquareQuote,
  Sparkles,
  RotateCcw,
  Check,
} from "lucide-react";
import { THEMES, type ThemeId } from "@/lib/brand";
import type { Preference } from "@/types/domain";
import { Modal } from "@/components/ui";

export function UtilityBeltPanel({
  preference,
  onChange,
  onReset,
  busy = false,
}: {
  preference: Preference;
  onChange: (patch: Partial<Preference>) => void;
  onReset: () => void;
  busy?: boolean;
}) {
  const activeTheme = (preference.theme || "dark") as ThemeId;
  const modes: {
    key:
      | "detectiveVision"
      | "stealthMode"
      | "alfredCommentary"
      | "cinematicEffects";
    label: string;
    description: string;
    Icon: typeof ScanEye;
    value: boolean;
  }[] = [
    {
      key: "detectiveVision",
      label: "Detective Vision",
      description:
        "Reveal evidence behind stale cases, skill gaps, duplicates & uncertain email matches.",
      Icon: ScanEye,
      value: !!preference.detectiveVision,
    },
    {
      key: "stealthMode",
      label: "Stealth Mode",
      description:
        "Display-mask companies, contacts, salaries, notes & links for screen sharing.",
      Icon: EyeOff,
      value: !!preference.stealthMode,
    },
    {
      key: "alfredCommentary",
      label: "Alfred's Commentary",
      description:
        "Dry butler humor in greetings & empty states. Drafts and errors stay professional.",
      Icon: MessageSquareQuote,
      value: preference.alfredCommentary !== false,
    },
    {
      key: "cinematicEffects",
      label: "Cinematic Effects",
      description:
        "One-shot Bat-Signal sweep when urgent items arrive. Respects reduced motion.",
      Icon: Sparkles,
      value: preference.cinematicEffects !== false,
    },
  ];

  return (
    <div className="utility-belt-content">
      <div className="eyebrow">CHOOSE THEME</div>
      <div className="theme-grid" role="radiogroup" aria-label="Theme">
        {THEMES.map((theme) => {
          const active = activeTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={busy}
              className={`theme-option ${active ? "active" : ""}`}
              onClick={() => onChange({ theme: theme.id })}
            >
              <div className="theme-option-top">
                <div className="theme-swatches" aria-hidden="true">
                  {theme.swatches.map((color) => (
                    <span key={color} style={{ background: color }} />
                  ))}
                </div>
                <span className="theme-badge">
                  {active ? <Check size={12} /> : theme.badge}
                </span>
              </div>
              <strong>{theme.label}</strong>
              <small>{theme.description}</small>
            </button>
          );
        })}
      </div>

      <div className="eyebrow" style={{ marginTop: 18 }}>
        OPERATING MODES
      </div>
      <div className="mode-list">
        {modes.map(({ key, label, description, Icon, value }) => (
          <label className={`mode-row ${value ? "on" : ""}`} key={key}>
            <span className="mode-icon">
              <Icon size={16} />
            </span>
            <span className="mode-copy">
              <strong>{label}</strong>
              <small>{description}</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              aria-label={label}
              checked={value}
              disabled={busy}
              onChange={(e) => onChange({ [key]: e.target.checked })}
            />
          </label>
        ))}
      </div>

      <div className="utility-belt-foot">
        <small className="muted">
          Stealth Mode is display masking only. Underlying records stay intact.
        </small>
        <button
          type="button"
          className="button secondary small"
          disabled={busy}
          onClick={onReset}
        >
          <RotateCcw size={13} /> Reset defaults
        </button>
      </div>
    </div>
  );
}

export function UtilityBeltButton({
  preference,
  onChange,
  onReset,
  busy = false,
}: {
  preference: Preference;
  onChange: (patch: Partial<Preference>) => void;
  onReset: () => void;
  busy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const activeCount = [
    preference.detectiveVision,
    preference.stealthMode,
  ].filter(Boolean).length;

  return (
    <>
      <button
        type="button"
        className={`utility-belt-trigger ${activeCount ? "active" : ""}`}
        aria-label="Utility Belt"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal size={15} />
        <span className="utility-belt-label">Utility Belt</span>
        {activeCount > 0 && <span className="nav-count">{activeCount}</span>}
      </button>
      {open && (
        <Modal
          open
          onClose={() => setOpen(false)}
          title="Utility Belt"
          description="Switch Gotham themes and independent operating modes. Changes save per user."
          wide
        >
          <UtilityBeltPanel
            preference={preference}
            onChange={onChange}
            onReset={onReset}
            busy={busy}
          />
        </Modal>
      )}
    </>
  );
}

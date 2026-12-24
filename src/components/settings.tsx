"use client";
import { useState } from "react";
import type { Bootstrap, Preference } from "@/types/domain";
import { api, errorMessage } from "@/lib/client";
import { Field } from "@/components/ui";
import { Integrations } from "@/features/inbox/components/integrations";
import { UtilityBeltPanel } from "@/components/layout/utility-belt";
import { THEMES } from "@/lib/brand";
export function Settings({
  data,
  refresh,
  notify,
  setTheme,
  onUpdatePreference,
  onResetUtilityBelt,
}: {
  data: Bootstrap;
  refresh: () => void;
  notify: (m: string, error?: boolean) => void;
  setTheme: (theme: string) => void;
  onUpdatePreference?: (patch: Partial<Preference>) => void;
  onResetUtilityBelt?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [retentionDays, setRetentionDays] = useState("180");
  async function pruneEmails() {
    setBusy(true);
    try {
      const res = await api<{ ok: boolean; deleted: number }>(
        "privacy/prune",
        "POST",
        { retentionDays: Number(retentionDays) },
      );
      refresh();
      notify(
        `Pruned ${res.deleted} recruiter email record${res.deleted === 1 ? "" : "s"} older than ${retentionDays} days.`,
      );
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setBusy(false);
    }
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const body = {
      weeklyTarget: Number(form.get("weeklyTarget")),
      streakEnabled: form.get("streakEnabled") === "on",
      theme: String(form.get("theme")),
      timezone: String(form.get("timezone")),
    };
    try {
      await api("preferences", "PUT", body);
      setTheme(body.theme);
      refresh();
      notify("Preferences saved.");
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">TUNE YOUR COMMAND CENTER</div>
          <h1>Preferences</h1>
          <p>A sustainable search starts with a system that fits you.</p>
        </div>
      </div>
      <section className="panel settings-panel">
        <h2>Search settings</h2>
        <form onSubmit={save} className="form-body">
          <Field label="Weekly application target">
            <input
              type="number"
              name="weeklyTarget"
              min={1}
              max={500}
              required
              defaultValue={data.user.preference.weeklyTarget}
            />
          </Field>
          <label className="checkbox-field">
            <input
              name="streakEnabled"
              type="checkbox"
              defaultChecked={data.user.preference.streakEnabled}
            />
            <span>Show application streaks</span>
          </label>
          <Field label="Appearance">
            <select name="theme" defaultValue={data.user.preference.theme}>
              {THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.legacyLabel || t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Display timezone"
            hint="Use an IANA timezone, such as America/Los_Angeles or Europe/London."
          >
            <input
              name="timezone"
              required
              defaultValue={data.user.preference.timezone}
            />
          </Field>
          <button className="button" disabled={busy}>
            {busy ? "Saving…" : "Save preferences"}
          </button>
        </form>
        <div className="settings-account">
          <h3>Signed in as</h3>
          <p>
            {data.user.name} · {data.user.email}
          </p>
        </div>
      </section>
      {onUpdatePreference && onResetUtilityBelt && (
        <section className="panel settings-panel">
          <h2>Utility Belt · Themes &amp; modes</h2>
          <UtilityBeltPanel
            preference={data.user.preference}
            onChange={onUpdatePreference}
            onReset={onResetUtilityBelt}
            busy={busy}
          />
        </section>
      )}
      <Integrations notify={notify} refresh={refresh} />
      <section className="panel settings-panel">
        <h2>Recruiter email retention</h2>
        <p className="muted">
          Manually remove old stored email excerpts and suggestions while
          keeping your applications intact.
        </p>
        <div className="form-body">
          <Field label="Remove email metadata older than">
            <select
              value={retentionDays}
              onChange={(e) => setRetentionDays(e.target.value)}
            >
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="180">180 days</option>
              <option value="365">1 year</option>
            </select>
          </Field>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => void pruneEmails()}
          >
            Prune old email metadata
          </button>
        </div>
      </section>
    </>
  );
}

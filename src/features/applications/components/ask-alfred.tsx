"use client";
import { useState } from "react";
import { Copy, Sparkles, LoaderCircle, ShieldCheck } from "lucide-react";
import { api, errorMessage } from "@/lib/client";
import type { AlfredResult } from "@/server/services/alfred";
import { Field } from "@/components/ui";

export function AskAlfred({
  appId,
  notify,
}: {
  appId: string;
  notify: (message: string, error?: boolean) => void;
}) {
  const [action, setAction] = useState<"brief" | "gaps" | "tailor" | "signal">(
    "brief",
  );
  const [resumeText, setResumeText] = useState("");
  const [bullet, setBullet] = useState("");
  const [emailText, setEmailText] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AlfredResult | null>(null);

  async function run() {
    setBusy(true);
    setError("");
    try {
      const res = await api<AlfredResult>(
        `applications/${appId}/alfred`,
        "POST",
        {
          action,
          resumeText: action === "gaps" ? resumeText : undefined,
          bullet: action === "tailor" ? bullet : undefined,
          emailText: action === "signal" ? emailText : undefined,
          consentExternalAI: consent,
        },
      );
      setResult(res);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="alfred-panel">
      <div className="section-head">
        <div>
          <div className="eyebrow">
            <Sparkles size={13} className="gold" /> ASK ALFRED
          </div>
          <h2>Case briefing assistant</h2>
          <p>
            Works locally with zero AI key. Output is always reviewable and
            never overwrites your records.
          </p>
        </div>
      </div>

      <div className="segmented alfred-tabs" role="tablist">
        {(
          [
            ["brief", "Brief me"],
            ["gaps", "Find gaps"],
            ["tailor", "Tailor a bullet"],
            ["signal", "Read the signal"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={action === id}
            className={action === id ? "active" : ""}
            onClick={() => {
              setAction(id);
              setResult(null);
              setError("");
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="form-body alfred-form">
        {action === "gaps" && (
          <Field
            label="Optional resume excerpt"
            hint="Leave blank to compare against your saved Skills Profile only."
          >
            <textarea
              rows={4}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste relevant experience bullets or skills section…"
            />
          </Field>
        )}
        {action === "tailor" && (
          <Field label="Original resume bullet">
            <textarea
              rows={3}
              value={bullet}
              onChange={(e) => setBullet(e.target.value)}
              placeholder="Worked on backend services using TypeScript and Postgres."
            />
          </Field>
        )}
        {action === "signal" && (
          <Field label="Recruiter email excerpt">
            <textarea
              rows={4}
              value={emailText}
              onChange={(e) => setEmailText(e.target.value)}
              placeholder="Paste the recruiter message to extract requests, deadlines, and draft a reply…"
            />
          </Field>
        )}

        <label className="checkbox-field alfred-consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            Allow optional external AI provider if configured (local analysis
            runs otherwise).
          </span>
        </label>

        <div className="button-row">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => void run()}
          >
            {busy ? (
              <LoaderCircle className="spin" size={15} />
            ) : (
              <Sparkles size={15} />
            )}{" "}
            Run Alfred
          </button>
          <small className="muted inline-consent-note">
            <ShieldCheck size={13} /> Zero auto-send · Minimized data
          </small>
        </div>

        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}

        {result && (
          <div className="alfred-output">
            <div className="alfred-output-head">
              <span className="pill">
                {result.provider === "local" ? "LOCAL ENGINE" : "AI PROVIDER"}
              </span>
              <small className="muted">{result.note}</small>
            </div>

            {result.action === "brief" && (
              <ul className="alfred-bullets">
                {result.bullets.map((b) => (
                  <li key={b.label} className={b.missing ? "missing" : ""}>
                    <strong>{b.label}</strong>
                    <p>{b.text}</p>
                  </li>
                ))}
              </ul>
            )}

            {result.action === "gaps" && (
              <div className="alfred-gaps">
                <div className="alfred-gap-row">
                  <span className="pill">
                    Match score:{" "}
                    {result.score !== null ? `${result.score}%` : "N/A"}
                  </span>
                </div>
                <dl className="overview-grid">
                  <div>
                    <dt>Matched ({result.matched.length})</dt>
                    <dd>{result.matched.join(", ") || "—"}</dd>
                  </div>
                  <div>
                    <dt>Missing evidence ({result.missingEvidence.length})</dt>
                    <dd>{result.missingEvidence.join(", ") || "—"}</dd>
                  </div>
                  <div>
                    <dt>Confirmed gaps ({result.confirmedGaps.length})</dt>
                    <dd>{result.confirmedGaps.join(", ") || "—"}</dd>
                  </div>
                </dl>
                {result.phrases.length > 0 && (
                  <ul className="alfred-quotes">
                    {result.phrases.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {result.action === "tailor" && (
              <div className="alfred-tailor">
                <div className="diff-grid">
                  <div className="diff-box">
                    <small>Original</small>
                    <p>{result.original}</p>
                  </div>
                  <div className="diff-box suggested">
                    <small>Suggested revision</small>
                    <p>{result.suggested}</p>
                  </div>
                </div>
                <small className="muted">{result.reason}</small>
                <div className="button-row">
                  <button
                    type="button"
                    className="button secondary small"
                    onClick={async () => {
                      await navigator.clipboard.writeText(result.suggested);
                      notify("Revised bullet copied.");
                    }}
                  >
                    <Copy size={13} /> Copy revision
                  </button>
                </div>
              </div>
            )}

            {result.action === "signal" && (
              <div className="alfred-signal">
                <div className="button-row">
                  <span className="pill">Urgency: {result.urgency}</span>
                  <span className="pill">{result.toneLabel}</span>
                </div>
                <dl className="overview-grid">
                  <div>
                    <dt>Requests</dt>
                    <dd>{result.requests.join(" · ") || "None detected"}</dd>
                  </div>
                  <div>
                    <dt>Deadlines</dt>
                    <dd>{result.deadlines.join(" · ") || "None detected"}</dd>
                  </div>
                </dl>
                <div className="draft-box">
                  <small>Editable professional follow-up draft</small>
                  <input readOnly value={result.draft.subject} />
                  <textarea readOnly rows={6} value={result.draft.body} />
                  <button
                    type="button"
                    className="button secondary small"
                    onClick={async () => {
                      await navigator.clipboard.writeText(
                        `Subject: ${result.draft.subject}\n\n${result.draft.body}`,
                      );
                      notify("Draft copied to clipboard.");
                    }}
                  >
                    <Copy size={13} /> Copy draft
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

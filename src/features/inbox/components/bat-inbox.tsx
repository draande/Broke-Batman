"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { suggestionDetails } from "@/schemas/suggestion";
import Link from "next/link";
import type { Inbox, Mail } from "@/types/domain";
import { api, timeLabel, errorMessage } from "@/lib/client";
import { categories } from "@/lib/email-intelligence";
import {
  zonedDateTimeToISO,
  isoToZonedInputValue,
  isValidTimezone,
} from "@/lib/timezone";
import { Field, Modal, Skeleton } from "@/components/ui";
import { alfredCopy } from "@/lib/brand";
import { maskCompany, maskEmail, maskText } from "@/lib/stealth";

function InterviewConfirmModal({
  action,
  busy,
  userTimezone,
  onClose,
  onConfirm,
}: {
  action: Mail["actions"][number];
  busy: boolean;
  userTimezone: string;
  onClose: () => void;
  onConfirm: (details: Record<string, unknown>) => void;
}) {
  const details = suggestionDetails(action.payload);
  const initialTz =
    details.timezone && isValidTimezone(details.timezone)
      ? details.timezone
      : userTimezone || "UTC";
  const [tz, setTz] = useState<string>(initialTz);
  const [localTime, setLocalTime] = useState(() =>
    isoToZonedInputValue(details.startsAt, initialTz),
  );
  const [tzError, setTzError] = useState("");
  const previewISO =
    localTime && isValidTimezone(tz) ? zonedDateTimeToISO(localTime, tz) : null;

  return (
    <Modal
      open
      onClose={onClose}
      title="Confirm interview details"
      description="Verify date, time, timezone, and meeting link against the original email."
    >
      <form
        className="form-body"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const resolved = zonedDateTimeToISO(localTime, tz.trim());
          if (!resolved) {
            setTzError("Enter a valid date/time and IANA timezone.");
            return;
          }
          setTzError("");
          onConfirm({
            type: String(form.get("type")),
            startsAt: resolved,
            timezone: tz.trim(),
            meetingURL: String(form.get("meetingURL")) || undefined,
            interviewer: String(form.get("interviewer")),
            notes: `Email detected duration: ${details.duration ?? "unknown"} minutes. Confirmed manually.`,
          });
        }}
      >
        <Field label="Interview type">
          <select name="type" defaultValue={details.type}>
            {[
              "Recruiter",
              "Phone",
              "Technical",
              "Behavioral",
              "System Design",
              "Hiring Manager",
              "Onsite",
              "Final",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Date and time (in interview timezone)">
          <input
            type="datetime-local"
            name="startsAt"
            required
            value={localTime}
            onChange={(e) => {
              setLocalTime(e.target.value);
              setTzError("");
            }}
          />
        </Field>
        <Field
          label="Interview timezone"
          hint="IANA timezone such as America/Los_Angeles, America/New_York, or UTC."
        >
          <input
            name="timezone"
            required
            value={tz}
            onChange={(e) => {
              setTz(e.target.value);
              setTzError("");
            }}
          />
        </Field>
        {previewISO && (
          <div className="tz-preview">
            <small>
              <strong>In {tz}:</strong> {timeLabel(previewISO, tz)}
            </small>
            {userTimezone && userTimezone !== tz && (
              <small>
                <strong>In your timezone ({userTimezone}):</strong>{" "}
                {timeLabel(previewISO, userTimezone)}
              </small>
            )}
          </div>
        )}
        {tzError && (
          <p role="alert" className="form-error">
            {tzError}
          </p>
        )}
        <Field label="Meeting URL">
          <input
            name="meetingURL"
            type="url"
            defaultValue={details.meetingURL || ""}
          />
        </Field>
        <Field label="Interviewer">
          <input name="interviewer" />
        </Field>
        <button className="button" disabled={busy}>
          Confirm and create interview
        </button>
      </form>
    </Modal>
  );
}

export function BatInbox({
  notify,
  refresh,
  userTimezone = "America/Los_Angeles",
  stealthMode = false,
  alfredCommentary = true,
}: {
  notify: (m: string, e?: boolean) => void;
  refresh: () => void;
  userTimezone?: string;
  stealthMode?: boolean;
  alfredCommentary?: boolean;
}) {
  const [data, setData] = useState<Inbox | null>(null);
  const [category, setCategory] = useState("");
  const [review, setReview] = useState(true);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [syncActive, setSyncActive] = useState(false);
  const [viewEmail, setViewEmail] = useState<Mail | null>(null);
  const [interview, setInterview] = useState<Mail["actions"][number] | null>(
    null,
  );
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("sync") === "1") {
      setSyncActive(true);
      void api("gmail/sync", "POST")
        .then(() => notify("Sync queued."))
        .catch((e) => notify(e.message, true));
      window.history.replaceState(null, "", "/app/inbox");
    }
  }, [notify]);

  const reload = useCallback(
    () =>
      api<Inbox>(
        `inbox?${new URLSearchParams({ category, review: String(review), page: String(page) })}`,
      )
        .then((r) => {
          setData(r);
          setError("");
        })
        .catch((e) => setError(e.message)),
    [category, review, page],
  );

  // Visibility-aware adaptive polling: fast when sync is queued, relaxed otherwise.
  useEffect(() => {
    let active = true;
    const schedule = () => {
      if (!active) return;
      const delay = syncActive ? 5000 : 30000;
      pollRef.current = setTimeout(async () => {
        if (!active) return;
        if (!document.hidden) await reload();
        schedule();
      }, delay);
    };
    void reload();
    schedule();
    const onVisibility = () => {
      if (!document.hidden) void reload();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      if (pollRef.current) clearTimeout(pollRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reload, syncActive]);

  const act = useCallback(
    async (id: string, decision: string, details?: Record<string, unknown>) => {
      setBusy(true);
      try {
        const res = await api<{ ok: boolean; warnings?: string[] }>(
          `suggestions/${id}`,
          "POST",
          { decision, details },
        );
        setInterview(null);
        await reload();
        refresh();
        const extra = res.warnings?.length ? ` ${res.warnings.join(" ")}` : "";
        notify(
          (decision === "approved"
            ? "Suggestion approved. Case timeline updated."
            : "Suggestion dismissed.") + extra,
        );
      } catch (e) {
        notify(errorMessage(e), true);
      } finally {
        setBusy(false);
      }
    },
    [notify, refresh, reload],
  );

  // Keyboard triage shortcuts (J/K move, A approve first pending, D dismiss, E view).
  useEffect(() => {
    const items = data?.items || [];
    if (!items.length || viewEmail || interview) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName))
        return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "j") {
        setFocusedIndex((i) => Math.min(items.length - 1, i + 1));
      } else if (key === "k") {
        setFocusedIndex((i) => Math.max(0, i - 1));
      } else if (key === "e") {
        const m = items[focusedIndex];
        if (m?.demo) setViewEmail(m);
      } else if (key === "a" && !busy) {
        const m = items[focusedIndex];
        const pending = m?.actions.find((x) => x.decision === "pending");
        if (m?.applicationId && pending) {
          if (pending.kind === "interview") setInterview(pending);
          else void act(pending.id, "approved");
        }
      } else if (key === "d" && !busy) {
        const m = items[focusedIndex];
        const pending = m?.actions.find((x) => x.decision === "pending");
        if (pending) void act(pending.id, "dismissed");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, focusedIndex, busy, viewEmail, interview, act]);

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">INCOMING SIGNALS</div>
          <h1>Bat-Inbox</h1>
          <p>
            Job-search messages only. Every suggested change is yours to
            approve.
          </p>
        </div>
        <button
          className="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api("gmail/sync", "POST");
              setSyncActive(true);
              notify("Sync queued. The background worker will process it.");
            } catch (e) {
              notify(errorMessage(e), true);
            } finally {
              setBusy(false);
            }
          }}
        >
          Sync Gmail
        </button>
      </div>
      <div className="panel intelligence-filters">
        <Field label="Inbox section">
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
              setFocusedIndex(0);
            }}
          >
            <option value="">All job-search messages</option>
            {categories
              .filter((c) => c !== "UNKNOWN")
              .map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, " ")}
                </option>
              ))}
          </select>
        </Field>
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={review}
            onChange={(e) => {
              setReview(e.target.checked);
              setPage(1);
              setFocusedIndex(0);
            }}
          />{" "}
          Needs attention only
        </label>
        <span className="triage-hint muted">
          Shortcuts: <kbd>J</kbd>/<kbd>K</kbd> navigate · <kbd>A</kbd> approve ·{" "}
          <kbd>D</kbd> dismiss
        </span>
      </div>
      {error ? (
        <div className="panel empty">
          <p role="alert" className="form-error">
            {error}
          </p>
          <button className="button" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <Skeleton />
      ) : !data.items.length ? (
        <div className="panel empty">
          <h2>{alfredCopy.emptyInbox(alfredCommentary)}</h2>
          <p>
            Connect Gmail or try the fictional demo in Batcomputer Integrations.
          </p>
          <Link className="button secondary" href="/app/settings">
            Open integrations
          </Link>
        </div>
      ) : (
        data.items.map((m, idx) => (
          <article
            className={`panel mail-card ${idx === focusedIndex ? "focused" : ""}`}
            key={m.id}
            onFocusCapture={() => setFocusedIndex(idx)}
          >
            <div className="mail-heading">
              <div>
                <span className="eyebrow">
                  {m.category.replace(/_/g, " ")}
                  {m.demo ? " · DEMO / FICTIONAL" : ""}
                </span>
                <h2>{stealthMode ? "Protected Email Subject" : m.subject}</h2>
                <p className="muted">
                  {maskEmail(m.sender, stealthMode)} ·{" "}
                  {timeLabel(String(m.receivedAt), userTimezone)}
                </p>
              </div>
              {!m.demo && (
                <a
                  className="button secondary"
                  href={`https://mail.google.com/mail/?authuser=${encodeURIComponent(data.account)}#all/${encodeURIComponent(m.threadId)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View email
                </a>
              )}
              {m.demo && (
                <button
                  className="button secondary"
                  onClick={() => setViewEmail(m)}
                >
                  View demo email
                </button>
              )}
            </div>
            <p>{maskText(m.snippet, stealthMode)}</p>
            <div className="mail-evidence">
              <strong>Match confidence: {m.confidence}%</strong>
              <p>{(m.reasons as string[]).join(" · ")}</p>
              <Field label={`Linked case for ${m.subject}`}>
                <select
                  value={m.applicationId || ""}
                  disabled={busy}
                  onChange={async (e) => {
                    if (!e.target.value) return;
                    setBusy(true);
                    try {
                      await api(`inbox/${m.id}`, "PATCH", {
                        applicationId: e.target.value,
                      });
                      await reload();
                    } catch (e) {
                      notify(errorMessage(e), true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <option value="">Choose a case — uncertain match</option>
                  {data.apps.map((a) => (
                    <option key={a.id} value={a.id}>
                      {maskCompany(a.company, stealthMode)} ·{" "}
                      {stealthMode ? "Protected Role" : a.position}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="mail-actions">
              {m.actions.map((a) => {
                const payload = suggestionDetails(a.payload);
                const currentStatus = m.application?.status?.label;
                return (
                  <div key={a.id}>
                    <span>
                      {a.kind === "status" ? (
                        <>
                          Suggested status:{" "}
                          <span className="status-transition">
                            {currentStatus ? `${currentStatus} → ` : ""}
                            <strong>{payload.statusId}</strong>
                          </span>
                        </>
                      ) : a.kind === "interview" ? (
                        "Interview detected — confirm details"
                      ) : a.kind === "assessment" ? (
                        "Assessment deadline detected"
                      ) : a.kind === "followup" ? (
                        "Interview availability reply recommended"
                      ) : (
                        "Recruiter contact detected"
                      )}
                    </span>
                    {a.decision === "pending" ? (
                      <div className="button-row">
                        <button
                          className="button"
                          disabled={busy || !m.applicationId}
                          onClick={() =>
                            a.kind === "interview"
                              ? setInterview(a)
                              : void act(a.id, "approved")
                          }
                        >
                          {a.kind === "interview"
                            ? "Add interview"
                            : a.kind === "contact"
                              ? "Add contact"
                              : a.kind === "assessment"
                                ? "Add assessment reminder"
                                : a.kind === "followup"
                                  ? "Add reply reminder"
                                  : "Approve status"}
                        </button>
                        <button
                          className="button secondary"
                          disabled={busy}
                          onClick={() => void act(a.id, "dismissed")}
                        >
                          Dismiss
                        </button>
                      </div>
                    ) : (
                      <small className="muted">
                        {a.decision} ·{" "}
                        {a.decidedAt ? timeLabel(String(a.decidedAt)) : ""}
                      </small>
                    )}
                  </div>
                );
              })}
            </div>
          </article>
        ))
      )}
      {data && data.pages > 1 && (
        <div className="button-row">
          <button
            className="button secondary"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {data.pages}
          </span>
          <button
            className="button secondary"
            disabled={page === data.pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}
      {viewEmail && (
        <Modal
          open
          onClose={() => setViewEmail(null)}
          title={viewEmail.subject}
          description="Fictional demonstration email. No Gmail account is accessed."
        >
          <div className="form-body">
            <strong>{viewEmail.sender}</strong>
            <p>{viewEmail.snippet}</p>
            <p className="muted">
              Received {timeLabel(String(viewEmail.receivedAt), userTimezone)}.
              This view shows the stored demo excerpt.
            </p>
          </div>
        </Modal>
      )}
      {interview && (
        <InterviewConfirmModal
          action={interview}
          busy={busy}
          userTimezone={userTimezone}
          onClose={() => setInterview(null)}
          onConfirm={(details) => void act(interview.id, "approved", details)}
        />
      )}
    </>
  );
}

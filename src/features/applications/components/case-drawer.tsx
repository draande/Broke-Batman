"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, X, Clock3, Mail } from "lucide-react";
import { api, dateLabel, timeLabel, errorMessage } from "@/lib/client";
import {
  maskCompany,
  maskPosition,
  maskPerson,
  maskEmail,
  maskText,
} from "@/lib/stealth";
import type { Application } from "@/types/domain";
import { Badge, Skeleton } from "@/components/ui";
import { AskAlfred } from "./ask-alfred";

export function CaseDrawer({
  id,
  stealth,
  timezone,
  onClose,
  notify,
}: {
  id: string;
  stealth: boolean;
  timezone: string;
  onClose: () => void;
  notify: (message: string, error?: boolean) => void;
}) {
  const [app, setApp] = useState<Application | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"overview" | "notes" | "alfred">("overview");

  useEffect(() => {
    let live = true;
    api<Application>(`applications/${id}`)
      .then((res) => {
        if (live) {
          setApp(res);
          setError("");
        }
      })
      .catch((e) => {
        if (live) setError(errorMessage(e));
      });
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="drawer-backdrop">
      <button
        type="button"
        className="drawer-scrim"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
      />
      <aside
        className="case-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Case quick dossier"
      >
        <div className="drawer-head">
          <div>
            <div className="eyebrow">CASE DOSSIER</div>
            <h2>{app ? maskCompany(app.company, stealth) : "Loading case…"}</h2>
            {app && <p>{maskPosition(app.position, stealth)}</p>}
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Close drawer"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : !app ? (
          <Skeleton />
        ) : (
          <>
            <div className="drawer-meta">
              <Badge status={app.status} />
              <Link
                href={`/app/cases/${app.id}`}
                className="button secondary small"
              >
                Open full dossier <ExternalLink size={13} />
              </Link>
            </div>

            <div className="tabs drawer-tabs" role="tablist">
              {(
                [
                  ["overview", "Overview"],
                  ["notes", "Notes & Contacts"],
                  ["alfred", "Ask Alfred"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  className={tab === key ? "active" : ""}
                  onClick={() => setTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="drawer-body">
              {tab === "overview" && (
                <>
                  <dl className="overview-grid">
                    <div>
                      <dt>Location</dt>
                      <dd>
                        {app.location || "—"} · {app.workMode}
                      </dd>
                    </div>
                    <div>
                      <dt>Applied</dt>
                      <dd>{dateLabel(app.dateApplied, timezone)}</dd>
                    </div>
                    <div>
                      <dt>Source</dt>
                      <dd>{app.source}</dd>
                    </div>
                    <div>
                      <dt>Skills</dt>
                      <dd>
                        {app.skills.map((s) => s.skill.name).join(", ") || "—"}
                      </dd>
                    </div>
                  </dl>
                  <h3>Recent timeline</h3>
                  {app.activities.slice(0, 6).map((a) => (
                    <div className="timeline-row" key={a.id}>
                      <Clock3 size={15} />
                      <div>
                        <strong>{maskText(a.message, stealth)}</strong>
                        <small>{timeLabel(a.createdAt, timezone)}</small>
                      </div>
                    </div>
                  ))}
                </>
              )}

              {tab === "notes" && (
                <>
                  <h3>Contacts</h3>
                  {app.contacts.length ? (
                    app.contacts.map((c) => (
                      <div className="detail-record" key={c.id}>
                        <strong>
                          {maskPerson(c.name, stealth)}{" "}
                          <span className="pill">{c.role}</span>
                        </strong>
                        {c.email && (
                          <span className="text-link">
                            <Mail size={13} /> {maskEmail(c.email, stealth)}
                          </span>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="muted">No contacts recorded yet.</p>
                  )}
                  <h3>Field notes</h3>
                  {app.notes.length ? (
                    app.notes.map((n) => (
                      <div className="detail-record" key={n.id}>
                        <p className="pre-wrap">{maskText(n.body, stealth)}</p>
                        <small>{dateLabel(n.createdAt, timezone)}</small>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No notes recorded yet.</p>
                  )}
                </>
              )}

              {tab === "alfred" && <AskAlfred appId={app.id} notify={notify} />}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  CircleCheck,
  ArrowUpRight,
  CalendarPlus,
  List,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { Bootstrap } from "@/types/domain";
import { api, timeLabel, errorMessage } from "@/lib/client";
import { Empty } from "@/components/ui";

type CalendarItem = {
  id: string;
  title: string;
  company: string;
  href: string;
  date: Date;
  kind: "interview" | "followup" | "deadline";
};

function CalendarMonth({ items }: { items: CalendarItem[] }) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const startDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = new Date().toISOString().slice(0, 10);

  const cells = useMemo(() => {
    const byDay = new Map<string, CalendarItem[]>();
    for (const item of items) {
      const key = item.date.toISOString().slice(0, 10);
      const list = byDay.get(key) || [];
      list.push(item);
      byDay.set(key, list);
    }
    const list: { key: string; day: number | null; items: CalendarItem[] }[] =
      [];
    for (let i = 0; i < startDay; i++) {
      list.push({ key: `pad-${i}`, day: null, items: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      list.push({ key, day: d, items: byDay.get(key) || [] });
    }
    return list;
  }, [items, year, month, startDay, daysInMonth]);

  return (
    <section className="panel calendar-panel">
      <div className="calendar-head">
        <h2>
          {cursor.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          })}
        </h2>
        <div className="button-row">
          <button
            className="icon-button"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="button secondary small"
            onClick={() => {
              const n = new Date();
              setCursor(new Date(n.getFullYear(), n.getMonth(), 1));
            }}
          >
            Today
          </button>
          <button
            className="icon-button"
            aria-label="Next month"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="calendar-grid calendar-weekdays">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="calendar-grid">
        {cells.map((cell) => (
          <div
            key={cell.key}
            className={`calendar-cell ${cell.day === null ? "pad" : ""} ${cell.key === todayKey ? "today" : ""}`}
          >
            {cell.day !== null && (
              <>
                <span className="calendar-day">{cell.day}</span>
                {cell.items.slice(0, 3).map((ev) => (
                  <Link
                    key={ev.id}
                    href={ev.href}
                    className={`calendar-event ${ev.kind}`}
                    title={`${ev.title} · ${ev.company}`}
                  >
                    {ev.company}
                  </Link>
                ))}
                {cell.items.length > 3 && (
                  <small className="muted">+{cell.items.length - 3} more</small>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export function Missions({
  data,
  refresh,
  notify,
}: {
  data: Bootstrap;
  refresh: () => void;
  notify: (m: string, error?: boolean) => void;
}) {
  const [filter, setFilter] = useState("upcoming");
  const [view, setView] = useState<"list" | "calendar">("list");

  const now = new Date();
  const interviews = data.interviews.filter((i) =>
    filter === "completed"
      ? i.outcome !== "Scheduled"
      : i.outcome === "Scheduled" &&
        (filter === "upcoming"
          ? new Date(i.startsAt) >= now
          : new Date(i.startsAt) < now),
  );
  const followups = data.followUps.filter((f) =>
    filter === "completed"
      ? !!f.completedAt
      : !f.completedAt &&
        (filter === "overdue" ? new Date(f.dueAt) < now : true),
  );
  const filteredDeadlines = data.deadlines.filter((d) =>
    filter === "overdue"
      ? new Date(d.dueAt) < now
      : filter === "upcoming"
        ? new Date(d.dueAt) >= now
        : false,
  );

  const calendarItems: CalendarItem[] = [
    ...data.interviews
      .filter((i) => i.outcome === "Scheduled")
      .map((i) => ({
        id: `i-${i.id}`,
        title: `${i.type} interview`,
        company: i.application.company,
        href: `/app/cases/${i.applicationId}`,
        date: new Date(i.startsAt),
        kind: "interview" as const,
      })),
    ...data.followUps
      .filter((f) => !f.completedAt)
      .map((f) => ({
        id: `f-${f.id}`,
        title: f.title,
        company: f.application.company,
        href: `/app/cases/${f.applicationId}`,
        date: new Date(f.dueAt),
        kind: "followup" as const,
      })),
    ...data.deadlines.map((d) => ({
      id: `d-${d.id}`,
      title: "Deadline",
      company: d.company,
      href: `/app/cases/${d.id}`,
      date: new Date(d.dueAt),
      kind: "deadline" as const,
    })),
  ];

  async function complete(appId: string, id: string, completed: boolean) {
    try {
      await api(`applications/${appId}/follow-ups/${id}`, "PUT", { completed });
      refresh();
      notify(completed ? "Mission complete." : "Mission reopened.");
    } catch (e) {
      notify(errorMessage(e), true);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">KEEP THE SIGNAL ALIVE</div>
          <h1>Missions</h1>
          <p>
            Interviews, deadlines, and follow-ups. Nothing slips through the
            cracks.
          </p>
        </div>
        <div className="button-row">
          <a
            href="/api/calendar"
            className="button secondary ics-link"
            download="broke-batman-missions.ics"
          >
            <CalendarPlus size={16} /> Export .ics
          </a>
          <Link href="/app/cases" className="button secondary">
            Choose a case to schedule
          </Link>
        </div>
      </div>
      <div className="missions-toolbar">
        <div className="segmented mission-filters">
          {["upcoming", "overdue", "completed"].map((s) => (
            <button
              key={s}
              className={filter === s ? "active" : ""}
              onClick={() => setFilter(s)}
            >
              {s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        <div className="segmented compact">
          <button
            aria-label="List view"
            className={view === "list" ? "active" : ""}
            onClick={() => setView("list")}
          >
            <List size={17} />
          </button>
          <button
            aria-label="Calendar view"
            className={view === "calendar" ? "active" : ""}
            onClick={() => setView("calendar")}
          >
            <CalendarDays size={17} />
          </button>
        </div>
      </div>
      {view === "calendar" ? (
        <CalendarMonth items={calendarItems} />
      ) : (
        <div className="analytics-grid">
          <section className="panel">
            <h2>
              {filter === "overdue"
                ? "Past scheduled interviews"
                : "Interviews"}
            </h2>
            {interviews.length ? (
              interviews.map((i) => (
                <Link
                  className="mission roomy"
                  href={`/app/cases/${i.applicationId}`}
                  key={i.id}
                >
                  <span className="mission-icon">
                    <CalendarDays size={20} />
                  </span>
                  <div>
                    <strong>
                      {i.type} interview · {i.application.company}
                    </strong>
                    <p>{i.application.position}</p>
                    <small>
                      {timeLabel(i.startsAt, i.timezone)} · {i.timezone}
                    </small>
                  </div>
                  <ArrowUpRight size={17} />
                </Link>
              ))
            ) : (
              <Empty
                title="The Bat-Signal remains dark."
                text="Scheduled interviews appear here. Record outcomes from the case."
              />
            )}
          </section>
          <section className="panel">
            <h2>Follow-ups</h2>
            {followups.length ? (
              followups.map((f) => (
                <div className="mission roomy" key={f.id}>
                  <button
                    className={`icon-button ${f.completedAt ? "gold" : ""}`}
                    aria-label={`${f.completedAt ? "Reopen" : "Complete"} ${f.title}`}
                    onClick={() =>
                      complete(f.applicationId, f.id, !f.completedAt)
                    }
                  >
                    <CircleCheck size={22} />
                  </button>
                  <Link href={`/app/cases/${f.applicationId}`}>
                    <strong>{f.title}</strong>
                    <p>{f.application.company}</p>
                    <small
                      className={
                        !f.completedAt && new Date(f.dueAt) < now
                          ? "danger"
                          : ""
                      }
                    >
                      {timeLabel(f.dueAt, data.user.preference.timezone)}
                      {!f.completedAt && new Date(f.dueAt) < now
                        ? " · Overdue"
                        : ""}
                    </small>
                  </Link>
                </div>
              ))
            ) : (
              <Empty
                title="No missions tonight."
                text="No follow-ups in this view. Enjoy it while it lasts."
              />
            )}
          </section>
          <section className="panel">
            <h2>Application deadlines</h2>
            {filteredDeadlines.length ? (
              filteredDeadlines.map((d) => (
                <Link
                  className="mission roomy"
                  key={d.id}
                  href={`/app/cases/${d.id}`}
                >
                  <CalendarDays size={20} />
                  <div>
                    <strong>{d.company}</strong>
                    <p>{d.position}</p>
                    <small>
                      {timeLabel(d.dueAt, data.user.preference.timezone)}
                    </small>
                  </div>
                  <ArrowUpRight size={17} />
                </Link>
              ))
            ) : (
              <p className="muted">
                {filter === "completed"
                  ? "Deadlines are tracked for active and overdue cases."
                  : "No deadlines in this view. Add one when opening or editing a case."}
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}

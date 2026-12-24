"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  CircleCheck,
  Radio,
  Target,
  XCircle,
  Flame,
  Clock3,
  ArrowRight,
} from "lucide-react";
import type { Bootstrap } from "@/types/domain";
import { timeLabel } from "@/lib/client";
import { Empty, SkylineStrip, BatSignalGraphic } from "@/components/ui";
import { alfredCopy } from "@/lib/brand";
import { maskCompany, maskPosition } from "@/lib/stealth";
const Chart = dynamic(
  () =>
    import("@/features/intelligence/components/charts").then((m) => m.Chart),
  {
    loading: () => <div className="skeleton chart" />,
  },
);
export function Dashboard({
  data,
  add,
  onOpenSignal,
  urgentCount = 0,
}: {
  data: Bootstrap;
  add: () => void;
  onOpenSignal?: () => void;
  urgentCount?: number;
}) {
  const a = data.analytics,
    p = data.user.preference;
  const stealth = !!p.stealthMode;
  const commentary = p.alfredCommentary !== false;
  const cinematic = p.cinematicEffects !== false;
  const now = new Date();
  const nextInterview = data.interviews
    .filter((i) => i.outcome === "Scheduled" && new Date(i.startsAt) > now)
    .sort((x, y) => +new Date(x.startsAt) - +new Date(y.startsAt))[0];
  const overdueFollowUp = data.followUps
    .filter((f) => !f.completedAt && new Date(f.dueAt) < now)
    .sort((x, y) => +new Date(x.dueAt) - +new Date(y.dueAt))[0];
  const nextFollowUp = data.followUps
    .filter((f) => !f.completedAt && new Date(f.dueAt) >= now)
    .sort((x, y) => +new Date(x.dueAt) - +new Date(y.dueAt))[0];

  const briefing =
    nextInterview && +new Date(nextInterview.startsAt) - +now <= 48 * 3600000
      ? {
          eyebrow: "IMMINENT INTERVIEW",
          title: `${nextInterview.type} interview · ${maskCompany(nextInterview.application.company, stealth)}`,
          sub: `${maskPosition(nextInterview.application.position, stealth)} · ${timeLabel(nextInterview.startsAt, nextInterview.timezone)}`,
          href: `/app/cases/${nextInterview.applicationId}`,
          cta: "Open interview notes",
        }
      : overdueFollowUp
        ? {
            eyebrow: "OVERDUE FOLLOW-UP",
            title: `${stealth ? "Protected Follow-up" : overdueFollowUp.title} · ${maskCompany(overdueFollowUp.application.company, stealth)}`,
            sub: `${maskPosition(overdueFollowUp.application.position, stealth)} · Due ${timeLabel(overdueFollowUp.dueAt, p.timezone)}`,
            href: `/app/cases/${overdueFollowUp.applicationId}`,
            cta: "Open case",
          }
        : nextFollowUp
          ? {
              eyebrow: "NEXT SCHEDULED TASK",
              title: `${stealth ? "Protected Task" : nextFollowUp.title} · ${maskCompany(nextFollowUp.application.company, stealth)}`,
              sub: `Due ${timeLabel(nextFollowUp.dueAt, p.timezone)}`,
              href: `/app/cases/${nextFollowUp.applicationId}`,
              cta: "Review task",
            }
          : null;
  const missions = [
    ...data.interviews
      .filter(
        (i) => i.outcome === "Scheduled" && new Date(i.startsAt) > new Date(),
      )
      .map((i) => ({
        id: i.id,
        app: i.application,
        title: `${i.type} interview`,
        date: i.startsAt,
        type: "Interview",
      })),
    ...data.followUps
      .filter((f) => !f.completedAt)
      .map((f) => ({
        id: f.id,
        app: f.application,
        title: f.title,
        date: f.dueAt,
        type: "Follow-up",
      })),
    ...data.deadlines
      .filter((d) => new Date(d.dueAt) > new Date())
      .map((d) => ({
        id: d.id,
        app: d,
        title: "Application deadline",
        date: d.dueAt,
        type: "Deadline",
      })),
  ]
    .sort((x, y) => +new Date(x.date) - +new Date(y.date))
    .slice(0, 5);
  const metrics = [
    {
      title: "Total applications",
      value: a.total,
      Icon: BriefcaseBusiness,
      sub: "Every opportunity, accounted for",
    },
    {
      title: "This week",
      value: a.thisWeek,
      Icon: CalendarDays,
      sub: "Rolling seven days",
    },
    {
      title: "Interviews",
      value: a.interviews,
      Icon: Radio,
      sub: "Cases that reached an interview",
    },
    {
      title: "Offers",
      value: a.offers,
      Icon: CircleCheck,
      sub: "Gotham has a new employer",
    },
    {
      title: "Rejections",
      value: a.rejections,
      Icon: XCircle,
      sub: "Another one for the rogues’ gallery",
    },
    {
      title: "Response rate",
      value: `${a.responseRate}%`,
      Icon: ArrowUpRight,
      sub: "Responses / submitted cases",
    },
  ];
  return (
    <>
      <div className="dashboard-banner">
        <SkylineStrip />
        <div className="page-heading">
          <div>
            <div className="eyebrow">
              MISSION CONTROL <span className="signal" />
            </div>
            <h1>
              Good evening,{" "}
              {stealth ? "Detective" : data.user.name.split(" ")[0]}.
            </h1>
            <p>
              {a.offers > 0
                ? alfredCopy.offerBanner(commentary)
                : "Gotham isn't paying the bills. Time to find employment."}
            </p>
          </div>
          <button className="button" onClick={add}>
            + Open a case
          </button>
        </div>
      </div>

      <section
        className={`panel gotham-briefing deco-frame ${cinematic && a.offers > 0 ? "cinematic-reveal" : ""}`}
        aria-label="Gotham Briefing"
      >
        <div className="briefing-left">
          <div className="eyebrow">
            GOTHAM BRIEFING · {briefing ? briefing.eyebrow : "STANDBY"}
          </div>
          {briefing ? (
            <>
              <h2>{briefing.title}</h2>
              <p>{briefing.sub}</p>
            </>
          ) : (
            <>
              <h2>No urgent case demanding the rooftop.</h2>
              <p>{alfredCopy.noPendingBriefing(commentary)}</p>
            </>
          )}
        </div>
        <div className="briefing-actions">
          {briefing ? (
            <Link href={briefing.href} className="button">
              {briefing.cta} <ArrowRight size={15} />
            </Link>
          ) : (
            <Link href="/app/cases" className="button secondary">
              Review saved roles
            </Link>
          )}
          <button
            type="button"
            className={`button secondary signal-chip ${urgentCount > 0 ? "lit" : ""}`}
            onClick={onOpenSignal}
          >
            <BatSignalGraphic size={17} lit={urgentCount > 0} />
            {urgentCount > 0
              ? `${urgentCount} Bat-Signal item${urgentCount === 1 ? "" : "s"}`
              : "Bat-Signal dark"}
          </button>
        </div>
      </section>
      <div className="metrics">
        {metrics.map(({ title, value, Icon, sub }) => (
          <article className="panel metric" key={title}>
            <div>
              <span>{title}</span>
              <Icon size={17} />
            </div>
            <strong>{value}</strong>
            <small>{sub}</small>
          </article>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel pipeline">
          <div className="section-head">
            <div>
              <h2>Application pipeline</h2>
              <p>Your next chapter, in motion.</p>
            </div>
            <Link href="/app/cases" className="text-link">
              View cases <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="pipeline-stages">
            {a.pipeline.map((s, i) => (
              <div key={s.name}>
                <span className="stage-number">0{i + 1}</span>
                <strong>{s.value}</strong>
                <span>{s.name}</span>
                <div className={`stage-track s${i}`}>
                  <i
                    style={{
                      width: `${Math.max(4, a.total ? (s.value / a.total) * 100 : 0)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel goal">
          <div className="section-head">
            <h2>Weekly target</h2>
            <Target size={19} />
          </div>
          <div className="goal-number">
            {a.thisWeek}
            <span>/ {p.weeklyTarget}</span>
          </div>
          <p>applications in the last 7 days</p>
          <div className="progress">
            <i
              style={{
                width: `${Math.min(100, (a.thisWeek / p.weeklyTarget) * 100)}%`,
              }}
            />
          </div>
          <Link href="/app/settings" className="text-link">
            Adjust your target <ArrowRight size={14} />
          </Link>
        </section>
        <section className="panel">
          <div className="section-head">
            <div>
              <h2>Application activity</h2>
              <p>A steady signal beats a single burst.</p>
            </div>
            <span className="pill">LAST 8 WEEKS</span>
          </div>
          <Chart data={a.weekly} />
        </section>
        <section className="panel missions-panel">
          <div className="section-head">
            <div>
              <h2>Missions</h2>
              <p>What needs your attention.</p>
            </div>
            <Link className="text-link" href="/app/missions">
              <ArrowUpRight size={18} />
              <span className="sr-only">View all missions</span>
            </Link>
          </div>
          {missions.length ? (
            missions.map((m) => (
              <Link
                className="mission"
                href={`/app/cases/${m.app.id}`}
                key={`${m.type}${m.id}`}
              >
                <span
                  className={`mission-icon ${new Date(m.date) < new Date() ? "overdue" : ""}`}
                >
                  <CalendarDays size={18} />
                </span>
                <div>
                  <strong>{stealth ? "Protected Mission" : m.title}</strong>
                  <p>{maskCompany(m.app.company, stealth)}</p>
                  <small
                    className={new Date(m.date) < new Date() ? "danger" : ""}
                  >
                    {timeLabel(m.date, p.timezone)}
                    {new Date(m.date) < new Date() ? " · Overdue" : ""}
                  </small>
                </div>
                <ArrowUpRight size={15} />
              </Link>
            ))
          ) : (
            <Empty
              title="The Bat-Signal remains dark."
              text="Schedule an interview or follow-up from a case."
            />
          )}
        </section>
        <section className="panel activity-panel">
          <div className="section-head">
            <h2>Recent activity</h2>
            <Clock3 size={18} />
          </div>
          {data.activity.length ? (
            data.activity.map((item) => (
              <Link
                className="activity-row"
                href={`/app/cases/${item.application.id}`}
                key={item.id}
              >
                <span className="activity-dot" />
                <div>
                  <strong>
                    {stealth ? "Activity recorded" : item.message}
                  </strong>
                  <p>
                    {maskCompany(item.application.company, stealth)}{" "}
                    <span>
                      · {maskPosition(item.application.position, stealth)}
                    </span>
                  </p>
                </div>
                <small>{timeLabel(item.createdAt, p.timezone)}</small>
              </Link>
            ))
          ) : (
            <Empty
              action={
                <button className="button" onClick={add}>
                  Open a case
                </button>
              }
            />
          )}
        </section>
        {p.streakEnabled && (
          <section className="panel streak">
            <Flame size={26} />
            <strong>{a.streak} day streak</strong>
            {a.streak >= 7 && (
              <small>{alfredCopy.streakSeven(commentary)}</small>
            )}
            <p>
              {a.today} application{a.today === 1 ? "" : "s"} today.
            </p>
            <small>
              Justice doesn&apos;t take weekends off. Unfortunately, neither
              does LinkedIn.
            </small>
          </section>
        )}
      </div>
    </>
  );
}
export function AnalyticsPage({ data }: { data: Bootstrap }) {
  const a = data.analytics;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PATTERNS. SIGNALS. OPPORTUNITIES.</div>
          <h1>Batcomputer Intelligence</h1>
          <p>Understand what&apos;s working. Make your next move count.</p>
        </div>
        <Link className="button secondary" href="/api/export?format=csv">
          Export cases <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="metrics">
        {[
          { label: "Response rate", value: `${a.responseRate}%` },
          {
            label: "Positive response",
            value: `${a.positiveResponseRate}%`,
          },
          { label: "Interview rate", value: `${a.interviewRate}%` },
          { label: "Offer rate", value: `${a.offerRate}%` },
          {
            label: "Average response",
            value:
              a.averageResponseDays === null
                ? "—"
                : `${a.averageResponseDays} ${a.averageResponseDays === 1 ? "day" : "days"}`,
          },
          {
            label: "Median response",
            value:
              a.medianResponseDays === null
                ? "—"
                : `${a.medianResponseDays} ${a.medianResponseDays === 1 ? "day" : "days"}`,
          },
        ].map((m) => (
          <div className="panel metric" key={m.label}>
            <span>{m.label}</span>
            <strong>{m.value}</strong>
          </div>
        ))}
      </div>
      <div className="analytics-grid">
        <section className="panel funnel">
          <div className="section-head">
            <h2>Hiring funnel</h2>
            <span className="pill">HISTORICAL REACH</span>
          </div>
          <p className="muted">
            Submitted cases that reached each stage. Withdrawn and ghosted cases
            are not responses.
          </p>
          {a.funnel.map((f, i) => (
            <div className="funnel-row" key={f.name}>
              <span>{f.name}</span>
              <div>
                <i
                  style={{
                    width: `${a.applied ? Math.max(2, (f.value / a.applied) * 100) : 0}%`,
                    opacity: 1 - i * 0.12,
                  }}
                />
              </div>
              <strong>{f.value}</strong>
              <small>{i ? `${f.conversion}% from previous` : "Baseline"}</small>
            </div>
          ))}
        </section>
        <section className="panel">
          <h2>Applications over time</h2>
          <Chart data={a.weekly} />
        </section>
        {[
          { title: "Applications by source", data: a.bySource },
          { title: "Applications by work mode", data: a.byWorkMode },
          { title: "Applications by company", data: a.byCompany },
          { title: "Applications by status", data: a.byStatus },
        ].map((c) => (
          <section className="panel" key={c.title}>
            <h2>{c.title}</h2>
            <Chart bar data={c.data} />
          </section>
        ))}
        <section className="panel">
          <h2>Average time between stages</h2>
          <p className="muted">
            Days between recorded changes. Based on preserved case history.
          </p>
          {a.averageStageDays.length ? (
            a.averageStageDays.map((s) => (
              <div className="stat-row" key={s.name}>
                <span>{s.name}</span>
                <strong>{s.value} days</strong>
              </div>
            ))
          ) : (
            <p className="muted">
              Move cases through stages to start measuring.
            </p>
          )}
        </section>
        <section className="panel outcomes">
          <h2>Search outcomes</h2>
          <div className="stat-row">
            <span>Submitted applications</span>
            <strong>{a.applied}</strong>
          </div>
          <div className="stat-row">
            <span>Offers reached</span>
            <strong>{a.offers}</strong>
          </div>
          <div className="stat-row">
            <span>Current rejections</span>
            <strong>{a.rejections}</strong>
          </div>
          <div className="stat-row">
            <span>Currently ghosted</span>
            <strong>{a.ghosted}</strong>
          </div>
          <p className="muted">
            Analytics exclude archived cases. Rates use submitted applications;
            historical reach uses status history.
          </p>
        </section>
      </div>
    </>
  );
}

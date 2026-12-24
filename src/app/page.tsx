import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  ScanLine,
  ChartNoAxesCombined,
  Layers,
  Inbox,
  Crosshair,
} from "lucide-react";
import { Mark, BatSignalGraphic } from "@/components/ui";

export default function Landing() {
  return (
    <main className="landing deco-landing">
      <nav className="landing-nav">
        <Link href="/" className="brand">
          <Mark size={38} />
          <span>
            BROKE BATMAN<small>JOB SEARCH COMMAND CENTER</small>
          </span>
        </Link>
        <div className="landing-nav-actions">
          <Link href="/login?demo=1" className="text-link">
            Try Demo
          </Link>
          <Link href="/login" className="button secondary">
            Enter the Batcave <ArrowUpRight size={16} />
          </Link>
        </div>
      </nav>

      <section className="hero poster-hero">
        <div className="hero-inner">
          <div className="eyebrow">
            <span className="signal" /> GOTHAM ART DECO WORKSTATION
          </div>
          <h1>
            Saving Gotham.
            <br />
            <span>Seeking employment.</span>
          </h1>
          <p className="hero-tag">Gotham isn&apos;t paying the bills.</p>
          <p className="hero-lead">
            The Batmobile needs gas. Wayne Manor has property taxes. Track every
            application, recruiter email, interview, and offer in one sharp
            command center.
          </p>
          <div className="hero-buttons">
            <Link className="button" href="/register">
              Enter the Batcave <ArrowRight size={18} />
            </Link>
            <Link href="/login?demo=1" className="button secondary">
              View Demo <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="hero-foot">
            <ShieldCheck size={16} /> Private by design · Read-only Gmail · Zero
            auto-send
          </div>
        </div>
        <div className="poster-skyline" aria-hidden="true">
          <img src="/brand/skyline.svg" alt="" />
        </div>
      </section>

      <section className="preview deco-frame">
        <div className="preview-top">
          <span>
            <BatSignalGraphic size={20} lit /> BATCOMPUTER BRIEFING
          </span>
          <span className="eyebrow">
            SIGNAL ACTIVE <i className="signal" />
          </span>
        </div>
        <div className="preview-content">
          <div>
            <div className="eyebrow">MISSION CONTROL</div>
            <h2>Good evening, Bruce.</h2>
            <p>
              One priority briefing. Four Gotham themes. Stealth Mode for screen
              sharing.
            </p>
            <div className="preview-metrics">
              <div>
                <small>ACTIVE CASES</small>
                <strong className="tabular">24</strong>
              </div>
              <div>
                <small>INTERVIEWS</small>
                <strong className="tabular">12</strong>
              </div>
              <div>
                <small>OFFERS</small>
                <strong className="gold tabular">4</strong>
              </div>
            </div>
          </div>
          <div className="radar-art">
            <img src="/brand/bat-signal.svg" alt="" width={148} height={148} />
          </div>
        </div>
        <div className="preview-pipeline">
          {["Saved", "Applied", "Interviewing", "Offer"].map((s, i) => (
            <div key={s}>
              <span className="mono">0{i + 1}</span>
              <strong>{s}</strong>
              <div style={{ width: `${92 - i * 18}%` }} />
            </div>
          ))}
        </div>
      </section>

      <section className="feature-grid">
        {[
          {
            Icon: Layers,
            tag: "CASE FILES",
            title: "Track Every Case",
            text: "URL-persisted filters, Kanban, inline status updates, dossier drawers, notes, and duplicate review.",
          },
          {
            Icon: Inbox,
            tag: "BAT-INBOX",
            title: "Review Recruiter Signals",
            text: "Evidence-backed matching, before/after status preview, J/K/A/D keyboard triage, and explicit approval.",
          },
          {
            Icon: ScanLine,
            tag: "ASK ALFRED",
            title: "Brief, Gap-Check & Tailor",
            text: "Parse job postings, inspect skill gaps against your profile, and draft professional follow-ups locally.",
          },
          {
            Icon: ChartNoAxesCombined,
            tag: "BATCOMPUTER",
            title: "Honest Hiring Analytics",
            text: "Historical funnel, positive & median response times, source conversion, and offer comparisons.",
          },
        ].map(({ Icon, tag, title, text }) => (
          <article className="panel deco-card" key={title}>
            <div className="eyebrow">
              <Icon className="gold" size={16} /> {tag}
            </div>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>

      <section className="panel theme-strip">
        <div className="eyebrow">
          <Crosshair size={14} className="gold" /> UTILITY BELT
        </div>
        <div className="theme-strip-grid">
          {[
            { name: "Batcave", dot: "#E4BA58", bg: "#101318" },
            { name: "Wayne Manor", dot: "#8A5F1A", bg: "#F5F1E8" },
            { name: "Gotham Noir", dot: "#F2CF3B", bg: "#0D0E10" },
            { name: "Beyond", dot: "#E03A4A", bg: "#0A0B0E" },
          ].map((t) => (
            <div className="theme-chip" key={t.name}>
              <span
                className="swatch-dot"
                style={{ background: t.bg, borderColor: t.dot }}
              >
                <i style={{ background: t.dot }} />
              </span>
              <strong>{t.name}</strong>
            </div>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <span>BROKE BATMAN © {new Date().getFullYear()}</span>
        <span>
          Independent original vigilante-inspired project. Not affiliated with
          DC Comics or Warner Bros.
        </span>
      </footer>
    </main>
  );
}

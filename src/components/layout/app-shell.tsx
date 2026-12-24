"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Inbox,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ArrowDownUp,
  Settings2,
  Search,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Command,
  Plus,
  EyeOff,
  ScanEye,
} from "lucide-react";
import { useEasterEggs } from "./use-easter-eggs";
import { api, errorMessage } from "@/lib/client";
import type { Bootstrap, Preference } from "@/types/domain";
import { Mark, Skeleton, BatSignalGraphic, Modal } from "@/components/ui";
import { alfredCopy, THEMES } from "@/lib/brand";
import {
  Dashboard,
  AnalyticsPage,
} from "@/features/intelligence/components/dashboard";
import { Cases } from "@/features/applications/components/cases";
import { CaseDetail } from "@/features/applications/components/case-detail";
import { Missions } from "@/components/missions";
import { Settings } from "@/components/settings";
import { Transfers } from "@/components/transfers";
import { ApplicationForm } from "@/features/applications/components/application-form";
import { CommandPalette } from "@/components/layout/command-palette";
import { FollowupPicker } from "@/features/applications/components/followup-picker";
import { BatInbox } from "@/features/inbox/components/bat-inbox";
import { SearchIntelligence } from "@/features/intelligence/components/search-intelligence";
import { NotificationCenter } from "@/components/layout/notification-center";
import { UtilityBeltButton } from "@/components/layout/utility-belt";

const links = [
  { path: "/app", label: "Mission control", Icon: LayoutDashboard },
  { path: "/app/cases", label: "Cases", Icon: BriefcaseBusiness },
  { path: "/app/inbox", label: "Bat-Inbox", Icon: Inbox },
  { path: "/app/missions", label: "Missions", Icon: CalendarDays },
  { path: "/app/analytics", label: "Intelligence", Icon: ChartNoAxesCombined },
  { path: "/app/skills", label: "Skills", Icon: ShieldCheck },
  { path: "/app/companies", label: "Companies", Icon: Building2 },
  { path: "/app/transfers", label: "Import & export", Icon: ArrowDownUp },
];

type NoticeItem = {
  id: string;
  title: string;
  href: string;
  readAt: string | null;
  createdAt: string;
};

function applyDocumentPrefs(pref: Partial<Preference>) {
  const doc = document.documentElement;
  if (pref.theme) {
    doc.dataset.theme = pref.theme;
    try {
      localStorage.setItem("bat_theme", pref.theme);
    } catch {
      /* ignore */
    }
  }
  if (pref.stealthMode !== undefined) {
    if (pref.stealthMode) doc.dataset.stealth = "on";
    else delete doc.dataset.stealth;
    try {
      localStorage.setItem("bat_stealth", pref.stealthMode ? "1" : "0");
    } catch {
      /* ignore */
    }
  }
  if (pref.detectiveVision !== undefined) {
    if (pref.detectiveVision) doc.dataset.detective = "on";
    else delete doc.dataset.detective;
    try {
      localStorage.setItem("bat_detective", pref.detectiveVision ? "1" : "0");
    } catch {
      /* ignore */
    }
  }
  if (pref.cinematicEffects !== undefined) {
    if (pref.cinematicEffects === false) doc.dataset.cinematic = "off";
    else delete doc.dataset.cinematic;
    try {
      localStorage.setItem(
        "bat_cinematic",
        pref.cinematicEffects === false ? "0" : "1",
      );
    } catch {
      /* ignore */
    }
  }
}

export function AppShell() {
  const pathname = usePathname();
  const [data, setData] = useState<Bootstrap | null>(null);
  const [error, setError] = useState("");
  const [add, setAdd] = useState(false);
  const [command, setCommand] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [followup, setFollowup] = useState(false);
  const [signalOpen, setSignalOpen] = useState(false);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [theme, setThemeState] = useState("dark");
  const [prefBusy, setPrefBusy] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    error: boolean;
  } | null>(null);
  const [version, setVersion] = useState(0);

  const notify = useCallback(
    (message: string, isError = false) => setToast({ message, error: isError }),
    [],
  );
  useEasterEggs(notify);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const setTheme = useCallback((t: string) => {
    setThemeState(t);
    applyDocumentPrefs({ theme: t });
  }, []);

  useEffect(() => {
    let active = true;
    api<Bootstrap>("bootstrap")
      .then((result) => {
        if (active) {
          setData(result);
          setThemeState(result.user.preference.theme);
          applyDocumentPrefs(result.user.preference);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [version, setTheme]);

  useEffect(() => {
    if (!data) return;
    let active = true;
    api<NoticeItem[]>("notifications")
      .then((items) => {
        if (active) setNotices(items);
      })
      .catch(() => {
        /* Handled silently by notification center */
      });
    return () => {
      active = false;
    };
  }, [data, version]);

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommand((o) => !o);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => setMobile(false), [pathname]);

  const updatePreference = useCallback(
    async (patch: Partial<Preference>) => {
      if (!data) return;
      const previous = data.user.preference;
      const next: Preference = { ...previous, ...patch };
      setPrefBusy(true);
      setData({ ...data, user: { ...data.user, preference: next } });
      if (patch.theme) setThemeState(patch.theme);
      applyDocumentPrefs(next);
      try {
        await api("preferences", "PUT", next);
      } catch (e) {
        setData({ ...data, user: { ...data.user, preference: previous } });
        setThemeState(previous.theme);
        applyDocumentPrefs(previous);
        notify(errorMessage(e), true);
      } finally {
        setPrefBusy(false);
      }
    },
    [data, notify],
  );

  const resetUtilityBelt = useCallback(
    () =>
      void updatePreference({
        theme: "dark",
        detectiveVision: false,
        stealthMode: false,
        alfredCommentary: true,
        cinematicEffects: true,
      }),
    [updatePreference],
  );

  async function toggleTheme() {
    if (!data) return;
    const next = theme === "light" ? "dark" : "light";
    await updatePreference({ theme: next });
  }

  const pref = data?.user.preference;
  const stealth = !!pref?.stealthMode;
  const detective = !!pref?.detectiveVision;
  const commentary = pref?.alfredCommentary !== false;
  const urgentItems = notices.filter((n) => !n.readAt);
  const signalLit = urgentItems.length > 0;

  const current =
    links.find((l) => l.path === pathname)?.label ||
    (pathname === "/app/settings" ? "Preferences" : "Case dossier");
  const detail = pathname.startsWith("/app/cases/")
    ? pathname.split("/")[3]
    : null;
  const addCase = () => setAdd(true);
  const activeThemeLabel =
    THEMES.find((t) => t.id === theme)?.label || "Batcave";

  return (
    <div className="app-layout">
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <Link className="brand" href="/app">
          <Mark size={38} />
          <span>
            BROKE BATMAN<small>JOB SEARCH COMMAND CENTER</small>
          </span>
        </Link>
        <div className="workspace-label">
          <span className="workspace-icon">B</span>
          <div>
            {data?.user.email.endsWith("@demo.example")
              ? "Fictional demo workspace"
              : "Personal workspace"}
            <small>{activeThemeLabel.toUpperCase()}</small>
          </div>
          <span className="signal" />
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {links.map(({ path, label, Icon }) => (
            <Link
              aria-current={pathname === path ? "page" : undefined}
              className={
                pathname === path || (path === "/app/cases" && detail)
                  ? "active"
                  : ""
              }
              href={path}
              key={path}
            >
              <Icon size={18} />
              {label}
              {path === "/app/cases" && data && (
                <span className="nav-count">{data.analytics.total}</span>
              )}
              {path === "/app/missions" &&
                data &&
                data.followUps.some(
                  (f) => !f.completedAt && new Date(f.dueAt) < new Date(),
                ) && <span className="nav-alert" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-note">
          <div className="eyebrow">
            <ShieldCheck size={14} /> THE LONG GAME
          </div>
          <p>
            One application closer
            <br />
            to hanging up the cape.
          </p>
          <button onClick={addCase}>
            <Plus size={14} />
            Open a new case
          </button>
        </div>
        <div className="sidebar-bottom">
          <Link href="/app/settings">
            <Settings2 size={17} />
            Preferences
          </Link>
          <button onClick={() => void toggleTheme()}>
            {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}{" "}
            {theme === "light" ? "Batcave Mode" : "Daylight Mode"}
          </button>
          <button
            onClick={async () => {
              try {
                await api("auth/logout", "POST");
                window.location.assign("/");
              } catch (e) {
                notify(errorMessage(e), true);
              }
            }}
          >
            <LogOut size={17} />
            Sign out
          </button>
          <div className="user-card">
            <span>{stealth ? "•" : data?.user.name[0] || "B"}</span>
            <div>
              <strong>
                {stealth ? "Masked Identity" : data?.user.name || "Loading…"}
              </strong>
              <small>
                {data?.user.email.endsWith("@demo.example")
                  ? "FICTIONAL DEMO DATA"
                  : "PERSONAL ACCOUNT"}
              </small>
            </div>
          </div>
        </div>
      </aside>
      <div className="app-content">
        {stealth && (
          <div className="stealth-banner" role="status">
            <span>
              <EyeOff size={15} /> <strong>Stealth Mode active</strong> —
              Display masking enabled for screen sharing. Underlying records are
              untouched.
            </span>
            <button
              type="button"
              className="button secondary small"
              onClick={() => void updatePreference({ stealthMode: false })}
            >
              Exit Stealth Mode
            </button>
          </div>
        )}
        {detective && !stealth && (
          <div className="detective-banner" role="status">
            <span>
              <ScanEye size={15} /> <strong>Detective Vision active</strong> —
              Showing evidence behind stale cases, skill gaps, duplicates &amp;
              uncertain matches.
            </span>
            <button
              type="button"
              className="button secondary small"
              onClick={() => void updatePreference({ detectiveVision: false })}
            >
              Disable
            </button>
          </div>
        )}
        <header className="topbar">
          <div>
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu size={20} />
            </button>
            <span className="breadcrumb">
              <span className="breadcrumb-root">Workspace </span>
              <span>/</span> <strong>{current}</strong>
            </span>
          </div>
          <button className="global-search" onClick={() => setCommand(true)}>
            <Search size={16} />
            <span>Search the Batcomputer</span>
            <kbd>
              <Command size={11} /> K
            </kbd>
          </button>
          {pref && (
            <UtilityBeltButton
              preference={pref}
              onChange={(patch) => void updatePreference(patch)}
              onReset={resetUtilityBelt}
              busy={prefBusy}
            />
          )}
          <button
            type="button"
            className={`bat-signal-button ${signalLit ? "lit" : ""}`}
            aria-label={`Bat-Signal, ${urgentItems.length} urgent items`}
            onClick={() => setSignalOpen(true)}
          >
            <BatSignalGraphic size={20} lit={signalLit} />
            {signalLit && (
              <span className="nav-count">{urgentItems.length}</span>
            )}
          </button>
          <NotificationCenter notify={notify} />
          <span className="system-status">
            <span className="signal" />
            SYSTEM ONLINE
          </span>
        </header>
        <main className="main">
          {error ? (
            <div className="panel empty">
              <h2>Unable to load the command center.</h2>
              <p className="form-error" role="alert">
                {error}
              </p>
              <button className="button" onClick={refresh}>
                Try again
              </button>
            </div>
          ) : !data ? (
            <Skeleton />
          ) : detail ? (
            <CaseDetail
              key={detail}
              id={detail}
              data={data}
              refresh={refresh}
              notify={notify}
            />
          ) : pathname === "/app" ? (
            <>
              <Dashboard
                data={data}
                add={addCase}
                onOpenSignal={() => setSignalOpen(true)}
                urgentCount={urgentItems.length}
              />
              <SearchIntelligence
                mode="dashboard"
                notify={notify}
                version={version}
              />
            </>
          ) : pathname === "/app/cases" ? (
            <Cases
              data={data}
              add={addCase}
              refresh={refresh}
              notify={notify}
            />
          ) : pathname === "/app/missions" ? (
            <Missions data={data} refresh={refresh} notify={notify} />
          ) : pathname === "/app/analytics" ? (
            <>
              <AnalyticsPage data={data} />
              <SearchIntelligence
                mode="analytics"
                notify={notify}
                version={version}
              />
            </>
          ) : pathname === "/app/inbox" ? (
            <BatInbox
              notify={notify}
              refresh={refresh}
              userTimezone={data.user.preference.timezone}
              stealthMode={stealth}
              alfredCommentary={commentary}
            />
          ) : pathname === "/app/skills" || pathname === "/app/companies" ? (
            <SearchIntelligence
              mode={pathname === "/app/skills" ? "skills" : "companies"}
              notify={notify}
              version={version}
            />
          ) : pathname === "/app/settings" ? (
            <Settings
              data={data}
              refresh={refresh}
              notify={notify}
              setTheme={setTheme}
              onUpdatePreference={(patch) => void updatePreference(patch)}
              onResetUtilityBelt={resetUtilityBelt}
            />
          ) : pathname === "/app/transfers" ? (
            <Transfers refresh={refresh} notify={notify} />
          ) : (
            <div className="empty">
              <h1>Lost in Gotham?</h1>
              <Link href="/app">Return to Batcave</Link>
            </div>
          )}
          <footer className="app-footer">
            <span>
              <Mark size={16} /> BROKE BATMAN
            </span>
            <span>Built somewhere beneath Wayne Manor.</span>
          </footer>
        </main>
      </div>
      {add && data && (
        <ApplicationForm
          open
          onClose={() => setAdd(false)}
          statuses={data.statuses}
          onSaved={() => {
            refresh();
            notify(alfredCopy.caseSaved(commentary));
          }}
        />
      )}
      <CommandPalette
        notify={notify}
        open={command}
        onClose={() => setCommand(false)}
        add={addCase}
        toggleTheme={() => void toggleTheme()}
        addFollowup={() => setFollowup(true)}
        onSetTheme={(t) => void updatePreference({ theme: t })}
        onToggleMode={(key, val) => void updatePreference({ [key]: val })}
        preference={pref}
      />
      {signalOpen && (
        <Modal
          open
          onClose={() => setSignalOpen(false)}
          title={signalLit ? "Bat-Signal Active" : "Bat-Signal Dark"}
          description={
            signalLit
              ? `${urgentItems.length} item${urgentItems.length === 1 ? "" : "s"} awaiting your review.`
              : alfredCopy.batSignalQuiet(commentary)
          }
        >
          <div className="form-body">
            {!urgentItems.length ? (
              <p className="muted">{alfredCopy.batSignalQuiet(commentary)}</p>
            ) : (
              urgentItems.map((n) => (
                <Link
                  key={n.id}
                  href={n.href}
                  className="notice unread"
                  onClick={() => setSignalOpen(false)}
                >
                  <strong>{stealth ? "Protected Signal" : n.title}</strong>
                  <small className="muted">Open action →</small>
                </Link>
              ))
            )}
          </div>
        </Modal>
      )}
      {followup && data && (
        <FollowupPicker
          timezone={data.user.preference.timezone}
          onClose={() => setFollowup(false)}
          onSaved={() => {
            refresh();
            notify("Follow-up scheduled.");
          }}
        />
      )}
      {toast && (
        <div
          className={`toast ${toast.error ? "error" : ""}`}
          role={toast.error ? "alert" : "status"}
        >
          {toast.message}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  ScanLine,
  Inbox,
  ShieldCheck,
  CalendarDays,
  RefreshCw,
  Download,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Sun,
  ArrowUpRight,
  Mail,
  UserRound,
  CalendarPlus,
  Palette,
  ScanEye,
  EyeOff,
  MessageSquareQuote,
} from "lucide-react";
import { Modal } from "@/components/ui";
import { api } from "@/lib/client";
import { THEMES } from "@/lib/brand";
import {
  maskCompany,
  maskEmail,
  maskPerson,
  maskPosition,
  maskText,
} from "@/lib/stealth";
import type { Preference } from "@/types/domain";

type SearchResult = {
  apps: {
    id: string;
    company: string;
    position: string;
    createdAt: string;
    status: { label: string; category: string };
  }[];
  mails: {
    id: string;
    subject: string;
    sender: string;
    category: string;
    applicationId: string | null;
    receivedAt: string;
  }[];
  contacts: {
    id: string;
    name: string;
    email: string;
    role: string;
    applicationId: string;
    application: { company: string };
  }[];
};

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  return index < 0 ? (
    <>{text}</>
  ) : (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  );
}

export function CommandPalette({
  open,
  onClose,
  add,
  toggleTheme,
  addFollowup,
  notify,
  onSetTheme,
  onToggleMode,
  preference,
}: {
  open: boolean;
  onClose: () => void;
  add: () => void;
  toggleTheme: () => void;
  addFollowup: () => void;
  notify: (message: string, error?: boolean) => void;
  onSetTheme?: (theme: string) => void;
  onToggleMode?: (
    key:
      | "detectiveVision"
      | "stealthMode"
      | "alfredCommentary"
      | "cinematicEffects",
    value: boolean,
  ) => void;
  preference?: Preference;
}) {
  const stealth = !!preference?.stealthMode;
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult>({
    apps: [],
    mails: [],
    contacts: [],
  });
  const [error, setError] = useState("");
  const [index, setIndex] = useState(0);

  const commands = [
    { label: "Add Application", Icon: Plus, action: add },
    { label: "Analyze Posting", Icon: ScanLine, action: add },
    {
      label: "Bat-Inbox",
      Icon: Inbox,
      action: () => router.push("/app/inbox"),
    },
    {
      label: "Skills Profile",
      Icon: ShieldCheck,
      action: () => router.push("/app/skills"),
    },
    {
      label: "Missions & Calendar",
      Icon: CalendarDays,
      action: () => router.push("/app/missions"),
    },
    {
      label: "Export Calendar (.ics)",
      Icon: CalendarPlus,
      action: () => {
        window.location.assign("/api/calendar");
        notify("Calendar export started.");
      },
    },
    {
      label: "Sync Gmail",
      Icon: RefreshCw,
      action: () => {
        void api("gmail/sync", "POST")
          .then(() => notify("Sync queued."))
          .catch((e) => notify(e.message, true));
        router.push("/app/inbox");
      },
    },
    {
      label: "Export Data",
      Icon: Download,
      action: () => router.push("/app/transfers"),
    },
    {
      label: "Search Cases",
      Icon: BriefcaseBusiness,
      action: () => router.push("/app/cases"),
    },
    {
      label: "View Analytics",
      Icon: ChartNoAxesCombined,
      action: () => router.push("/app/analytics"),
    },
    { label: "Add Follow-Up", Icon: CalendarDays, action: addFollowup },
    { label: "Toggle Daylight Mode", Icon: Sun, action: toggleTheme },
    ...(onSetTheme
      ? THEMES.map((t) => ({
          label: `Theme: ${t.label}`,
          Icon: Palette,
          action: () => onSetTheme(t.id),
        }))
      : []),
    ...(onToggleMode && preference
      ? [
          {
            label: `${preference.detectiveVision ? "Disable" : "Enable"} Detective Vision`,
            Icon: ScanEye,
            action: () =>
              onToggleMode("detectiveVision", !preference.detectiveVision),
          },
          {
            label: `${preference.stealthMode ? "Exit" : "Enable"} Stealth Mode`,
            Icon: EyeOff,
            action: () => onToggleMode("stealthMode", !preference.stealthMode),
          },
          {
            label: `${preference.alfredCommentary !== false ? "Disable" : "Enable"} Alfred's Commentary`,
            Icon: MessageSquareQuote,
            action: () =>
              onToggleMode(
                "alfredCommentary",
                preference.alfredCommentary === false,
              ),
          },
        ]
      : []),
  ].filter((c) => c.label.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults({ apps: [], mails: [], contacts: [] });
      setIndex(0);
      return;
    }
    if (!query.trim()) {
      setResults({ apps: [], mails: [], contacts: [] });
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      api<SearchResult>(`search?${new URLSearchParams({ q: query })}`)
        .then((r) => {
          if (active) {
            setResults(r);
            setError("");
          }
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  const actions = [
    ...commands.map((c) => c.action),
    ...results.apps.map((a) => () => router.push(`/app/cases/${a.id}`)),
    ...results.contacts.map(
      (c) => () => router.push(`/app/cases/${c.applicationId}`),
    ),
    ...results.mails.map(
      (m) => () =>
        router.push(
          m.applicationId ? `/app/cases/${m.applicationId}` : "/app/inbox",
        ),
    ),
  ];

  const run = (action: () => void) => {
    onClose();
    action();
  };

  const contactOffset = commands.length + results.apps.length;
  const mailOffset = contactOffset + results.contacts.length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Command center"
      description="Search cases, contacts, emails, or run a command. Arrow keys navigate; Enter selects."
    >
      <div className="command-search">
        <Search size={19} />
        <input
          autoFocus
          placeholder="Search cases, contacts, emails, or commands…"
          aria-label="Command search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIndex((i) => Math.min(actions.length - 1, i + 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setIndex((i) => Math.max(0, i - 1));
            }
            if (e.key === "Enter" && actions[index]) {
              e.preventDefault();
              run(actions[index]);
            }
          }}
        />
      </div>
      <div className="command-results">
        {commands.map((c, i) => (
          <button
            className={index === i ? "selected" : ""}
            key={c.label}
            onClick={() => run(c.action)}
          >
            <c.Icon size={17} />
            {c.label}
            <ArrowUpRight size={14} />
          </button>
        ))}
        {results.apps.map((a, i) => (
          <button
            key={`app-${a.id}`}
            className={index === commands.length + i ? "selected" : ""}
            onClick={() => run(() => router.push(`/app/cases/${a.id}`))}
          >
            <BriefcaseBusiness size={17} />
            <span>
              <strong>
                <Highlight
                  text={maskCompany(a.company, stealth)}
                  query={stealth ? "" : query}
                />
              </strong>
              <small>
                <Highlight
                  text={maskPosition(a.position, stealth)}
                  query={stealth ? "" : query}
                />{" "}
                · {a.status.label} ·{" "}
                {Math.floor((Date.now() - Date.parse(a.createdAt)) / 86400000)}{" "}
                days old
              </small>
            </span>
            <ArrowUpRight size={14} />
          </button>
        ))}
        {results.contacts.map((c, i) => (
          <button
            key={`contact-${c.id}`}
            className={index === contactOffset + i ? "selected" : ""}
            onClick={() =>
              run(() => router.push(`/app/cases/${c.applicationId}`))
            }
          >
            <UserRound size={17} />
            <span>
              <strong>
                <Highlight
                  text={maskPerson(c.name, stealth)}
                  query={stealth ? "" : query}
                />
              </strong>
              <small>
                {c.role} · {maskCompany(c.application.company, stealth)}
                {c.email ? ` · ${maskEmail(c.email, stealth)}` : ""}
              </small>
            </span>
            <ArrowUpRight size={14} />
          </button>
        ))}
        {results.mails.map((m, i) => (
          <button
            key={`mail-${m.id}`}
            className={index === mailOffset + i ? "selected" : ""}
            onClick={() =>
              run(() =>
                router.push(
                  m.applicationId
                    ? `/app/cases/${m.applicationId}`
                    : "/app/inbox",
                ),
              )
            }
          >
            <Mail size={17} />
            <span>
              <strong>
                <Highlight
                  text={
                    stealth ? "Protected Signal" : maskText(m.subject, false)
                  }
                  query={stealth ? "" : query}
                />
              </strong>
              <small>
                {m.category.replace(/_/g, " ")} · {maskEmail(m.sender, stealth)}
              </small>
            </span>
            <ArrowUpRight size={14} />
          </button>
        ))}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {query && !actions.length && !error && (
          <p className="muted">
            No matching cases, contacts, emails, or commands.
          </p>
        )}
      </div>
      <div className="command-footer">
        <span>↑ ↓ to navigate</span>
        <span>↵ to open</span>
        <span>esc to close</span>
      </div>
    </Modal>
  );
}

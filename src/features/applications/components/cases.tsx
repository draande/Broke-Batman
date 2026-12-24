"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  List,
  Columns3,
  SlidersHorizontal,
  ArrowUpRight,
  MapPin,
  Archive,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  PanelRightOpen,
  ScanEye,
} from "lucide-react";
import { api, dateLabel, errorMessage } from "@/lib/client";
import { formatSalaryRange } from "@/lib/email-templates";
import {
  maskCompany,
  maskPosition,
  maskInitials,
  maskSalary,
} from "@/lib/stealth";
import type { Application, BoardItem, Bootstrap } from "@/types/domain";
import { Badge, Empty, Modal, Skeleton } from "@/components/ui";
import { CaseDrawer } from "@/features/applications/components/case-drawer";

type Result = {
  items: Application[];
  total: number;
  pages: number;
  page: number;
  pageSize: number;
};

type BoardResult = {
  items: BoardItem[];
  total: number;
};

const PRESETS: { id: string; label: string; apply: Record<string, string> }[] =
  [
    { id: "all", label: "Active", apply: { archived: "false" } },
    {
      id: "applied",
      label: "Applied",
      apply: { archived: "false", statusId: "applied" },
    },
    {
      id: "interview",
      label: "Interviewing",
      apply: { archived: "false", category: "interview" },
    },
    {
      id: "offer",
      label: "Offers",
      apply: { archived: "false", statusId: "offer" },
    },
    { id: "archived", label: "Archived", apply: { archived: "true" } },
  ];

const FILTER_KEYS = [
  "statusId",
  "category",
  "company",
  "location",
  "workMode",
  "employmentType",
  "source",
  "from",
  "to",
  "sort",
  "direction",
  "archived",
];

export function Cases({
  data,
  add,
  notify,
  refresh,
}: {
  data: Bootstrap;
  add: () => void;
  notify: (message: string, error?: boolean) => void;
  refresh: () => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [result, setResult] = useState<Result | null>(null);
  const [board, setBoard] = useState<BoardResult | null>(null);
  const [view, setView] = useState<string>(() =>
    searchParams.get("view") === "board" ? "board" : "table",
  );
  const [q, setQ] = useState(() => searchParams.get("q") || "");
  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [filters, setFilters] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const key of FILTER_KEYS) {
      const value = searchParams.get(key);
      if (value) init[key] = value;
    }
    return init;
  });
  const [showFilters, setShowFilters] = useState(false);
  const [hideEmptyCols, setHideEmptyCols] = useState(false);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [page, setPage] = useState(() =>
    Math.max(1, Number(searchParams.get("page") || 1) || 1),
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [moving, setMoving] = useState<string[]>([]);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const stealth = !!data.user.preference.stealthMode;
  const detective = !!data.user.preference.detectiveVision;
  const pendingMoves = useRef(new Set<string>());
  const requestVersion = useRef(0);

  // Sync filters, view, search query, and page to the URL for shareable refreshes.
  useEffect(() => {
    const params = new URLSearchParams();
    if (view === "board") params.set("view", "board");
    if (query) params.set("q", query);
    if (page > 1 && view === "table") params.set("page", String(page));
    for (const [k, v] of Object.entries(filters)) {
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    router.replace(qs ? `/app/cases?${qs}` : "/app/cases", { scroll: false });
  }, [view, query, page, filters, router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(q);
      if (q !== query) setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [q, query]);

  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    try {
      if (view === "board") {
        const params = new URLSearchParams({
          ...filters,
          ...(query ? { q: query } : {}),
        });
        const response = await api<BoardResult>(`board?${params}`);
        if (version === requestVersion.current) {
          setBoard(response);
          setSelected([]);
        }
      } else {
        const params = new URLSearchParams({
          ...filters,
          q: query,
          page: String(page),
          pageSize: "10",
        });
        const response = await api<Result>(`applications?${params}`);
        if (version === requestVersion.current) {
          setResult(response);
          setSelected([]);
        }
      }
    } catch (e) {
      if (version === requestVersion.current) setError(errorMessage(e));
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [filters, query, page, view]);

  useEffect(() => {
    void load();
  }, [load, reload, data.analytics.total]);

  const filter = (key: string, value: string) => {
    setFilters((f) => {
      const next = { ...f };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
    setPage(1);
  };

  const toggleSort = (column: string) => {
    setFilters((f) => ({
      ...f,
      sort: column,
      direction: f.sort === column && f.direction === "asc" ? "desc" : "asc",
    }));
    setPage(1);
  };

  async function bulk(action: string) {
    setBusy(true);
    try {
      await api("applications/bulk", "POST", { ids: selected, action });
      notify(
        `${selected.length} case${selected.length === 1 ? "" : "s"} ${action === "delete" ? "deleted" : action === "archive" ? "archived" : "restored"}.`,
      );
      setDeleteOpen(false);
      setReload((n) => n + 1);
      refresh();
    } catch (e) {
      notify(errorMessage(e), true);
    } finally {
      setBusy(false);
    }
  }

  async function move(id: string, statusId: string) {
    if (pendingMoves.current.has(id)) return;
    const status = data.statuses.find((s) => s.id === statusId);
    if (!status) return;
    const prevBoard = board;
    const prevResult = result;
    pendingMoves.current.add(id);
    setMoving([...pendingMoves.current]);

    if (view === "board" && board) {
      setBoard({
        ...board,
        items: board.items.map((a) =>
          a.id === id ? { ...a, statusId, status } : a,
        ),
      });
    } else if (view === "table" && result) {
      setResult({
        ...result,
        items: result.items.map((a) =>
          a.id === id ? { ...a, statusId, status } : a,
        ),
      });
    }

    try {
      await api(`applications/${id}`, "PATCH", { statusId });
      notify(`Case moved to ${status.label}.`);
      refresh();
    } catch (e) {
      if (prevBoard) setBoard(prevBoard);
      if (prevResult) setResult(prevResult);
      notify(errorMessage(e), true);
    } finally {
      pendingMoves.current.delete(id);
      setMoving([...pendingMoves.current]);
    }
  }

  const allSelected =
    !!result?.items.length &&
    result.items.every((a) => selected.includes(a.id));
  const totalCount = view === "board" ? board?.total : result?.total;
  const boardItems = board?.items || [];
  const visibleStatuses =
    view === "board" && hideEmptyCols
      ? data.statuses.filter((s) => boardItems.some((a) => a.statusId === s.id))
      : data.statuses;

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR OPPORTUNITY DOSSIER</div>
          <h1>
            Cases <span className="count">{totalCount ?? "—"}</span>
          </h1>
          <p>Every lead. Every conversation. Every next step.</p>
        </div>
        <button className="button" onClick={add}>
          + Open a case
        </button>
      </div>
      <section className="panel cases-panel">
        <div className="preset-pills" role="group" aria-label="Filter presets">
          {PRESETS.map((preset) => {
            const isActive =
              (filters.archived || "false") === preset.apply.archived &&
              (filters.statusId || "") === (preset.apply.statusId || "") &&
              (filters.category || "") === (preset.apply.category || "");
            return (
              <button
                key={preset.id}
                type="button"
                className={`preset-pill ${isActive ? "active" : ""}`}
                onClick={() => {
                  setFilters({ ...preset.apply });
                  setPage(1);
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="cases-toolbar">
          <label className="search-box">
            <Search size={17} />
            <input
              aria-label="Search cases"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search cases, notes, skills…"
            />
          </label>
          <div className="toolbar-actions">
            {view === "board" && (
              <label className="checkbox-field compact-check">
                <input
                  type="checkbox"
                  checked={hideEmptyCols}
                  onChange={(e) => setHideEmptyCols(e.target.checked)}
                />
                Hide empty columns
              </label>
            )}
            <button
              className={`button secondary ${showFilters ? "chosen" : ""}`}
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal size={16} />
              Filters
            </button>
            <div className="segmented compact">
              <button
                aria-label="Table view"
                className={view === "table" ? "active" : ""}
                onClick={() => {
                  setView("table");
                  setPage(1);
                }}
              >
                <List size={17} />
              </button>
              <button
                aria-label="Kanban view"
                className={view === "board" ? "active" : ""}
                onClick={() => {
                  setView("board");
                  setPage(1);
                }}
              >
                <Columns3 size={17} />
              </button>
            </div>
          </div>
        </div>
        {showFilters && (
          <div className="filter-grid">
            {[
              {
                key: "statusId",
                label: "Status",
                options: data.statuses.map((s) => ({
                  value: s.id,
                  label: s.label,
                })),
              },
              {
                key: "company",
                label: "Company",
                options: data.choices.companies.map((s) => ({
                  value: s,
                  label: s,
                })),
              },
              {
                key: "location",
                label: "Location",
                options: data.choices.locations.map((s) => ({
                  value: s,
                  label: s,
                })),
              },
              {
                key: "workMode",
                label: "Work mode",
                options: ["Remote", "Hybrid", "On-site"].map((s) => ({
                  value: s,
                  label: s,
                })),
              },
              {
                key: "employmentType",
                label: "Employment",
                options: [
                  "Full-time",
                  "Internship",
                  "Part-time",
                  "Contract",
                ].map((s) => ({ value: s, label: s })),
              },
              {
                key: "source",
                label: "Source",
                options: data.choices.sources.map((s) => ({
                  value: s,
                  label: s,
                })),
              },
            ].map((f) => (
              <label className="field" key={f.key}>
                <span>{f.label}</span>
                <select
                  value={filters[f.key] || ""}
                  onChange={(e) => filter(f.key, e.target.value)}
                >
                  <option value="">All</option>
                  {f.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label className="field">
              <span>Applied from</span>
              <input
                type="date"
                value={filters.from || ""}
                onChange={(e) => filter("from", e.target.value)}
              />
            </label>
            <label className="field">
              <span>Applied until</span>
              <input
                type="date"
                value={filters.to || ""}
                onChange={(e) => filter("to", e.target.value)}
              />
            </label>
            <label className="field">
              <span>Sort by</span>
              <select
                value={filters.sort || "createdAt"}
                onChange={(e) => filter("sort", e.target.value)}
              >
                {[
                  "createdAt",
                  "company",
                  "position",
                  "dateApplied",
                  "updatedAt",
                  "salaryMaximum",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/([A-Z])/g, " $1")}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Direction</span>
              <select
                value={filters.direction || "desc"}
                onChange={(e) => filter("direction", e.target.value)}
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
            </label>
            <label className="field">
              <span>Archive</span>
              <select
                value={filters.archived || "false"}
                onChange={(e) => filter("archived", e.target.value)}
              >
                <option value="false">Active cases</option>
                <option value="true">Archived cases</option>
              </select>
            </label>
            <button
              className="button secondary"
              onClick={() => {
                setFilters({});
                setQ("");
                setPage(1);
              }}
            >
              Clear filters
            </button>
          </div>
        )}
        {!!selected.length && view === "table" && (
          <div className="bulk-bar">
            <strong>{selected.length} selected</strong>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                bulk(filters.archived === "true" ? "restore" : "archive")
              }
            >
              {filters.archived === "true" ? (
                <RotateCcw size={15} />
              ) : (
                <Archive size={15} />
              )}{" "}
              {filters.archived === "true" ? "Restore" : "Archive"}
            </button>
            <button
              className="button danger-button"
              disabled={busy}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={15} />
              Delete
            </button>
          </div>
        )}
        {error && (
          <div className="form-error" role="alert">
            {error}
            <button className="button secondary" onClick={() => void load()}>
              Retry
            </button>
          </div>
        )}
        {loading && (view === "board" ? !board : !result) ? (
          <Skeleton />
        ) : view === "table" ? (
          result?.items.length ? (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Select all visible cases"
                          checked={allSelected}
                          onChange={() =>
                            setSelected(
                              allSelected ? [] : result.items.map((a) => a.id),
                            )
                          }
                        />
                      </th>
                      <th>
                        <button
                          className="sort-button"
                          onClick={() => toggleSort("company")}
                        >
                          Company{" "}
                          {filters.sort === "company"
                            ? filters.direction === "asc"
                              ? "↑"
                              : "↓"
                            : "↕"}
                        </button>
                      </th>
                      <th>
                        <button
                          className="sort-button"
                          onClick={() => toggleSort("position")}
                        >
                          Position{" "}
                          {filters.sort === "position"
                            ? filters.direction === "asc"
                              ? "↑"
                              : "↓"
                            : "↕"}
                        </button>
                      </th>
                      <th>Status</th>
                      <th>
                        <button
                          className="sort-button"
                          onClick={() => toggleSort("salaryMaximum")}
                        >
                          Salary{" "}
                          {filters.sort === "salaryMaximum"
                            ? filters.direction === "asc"
                              ? "↑"
                              : "↓"
                            : "↕"}
                        </button>
                      </th>
                      <th>Location</th>
                      <th>
                        <button
                          className="sort-button"
                          onClick={() => toggleSort("dateApplied")}
                        >
                          Applied{" "}
                          {filters.sort === "dateApplied"
                            ? filters.direction === "asc"
                              ? "↑"
                              : "↓"
                            : "↕"}
                        </button>
                      </th>
                      <th>Next event</th>
                      <th>Source</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.items.map((app) => {
                      const events = [
                        ...app.interviews
                          .filter((i) => i.outcome === "Scheduled")
                          .map((i) => ({
                            date: i.startsAt,
                            title: `${i.type} interview`,
                          })),
                        ...app.followUps
                          .filter((f) => !f.completedAt)
                          .map((f) => ({ date: f.dueAt, title: f.title })),
                        ...(app.applicationDeadline
                          ? [
                              {
                                date: app.applicationDeadline,
                                title: "Deadline",
                              },
                            ]
                          : []),
                      ]
                        .filter((e) => new Date(e.date) > new Date())
                        .sort((x, y) => +new Date(x.date) - +new Date(y.date));
                      return (
                        <tr key={app.id}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Select ${app.company}`}
                              checked={selected.includes(app.id)}
                              onChange={() =>
                                setSelected((s) =>
                                  s.includes(app.id)
                                    ? s.filter((id) => id !== app.id)
                                    : [...s, app.id],
                                )
                              }
                            />
                          </td>
                          <td>
                            <Link
                              className="company-cell"
                              href={`/app/cases/${app.id}`}
                            >
                              <span
                                className="company-avatar"
                                aria-hidden="true"
                              >
                                {maskInitials(app.company, stealth)}
                              </span>
                              <strong>
                                {maskCompany(app.company, stealth)}
                              </strong>
                            </Link>
                          </td>
                          <td>
                            <Link href={`/app/cases/${app.id}`}>
                              {maskPosition(app.position, stealth)}
                            </Link>
                            <small className="cell-sub">
                              {app.employmentType}
                            </small>
                            {detective &&
                              app.health &&
                              [
                                "STALE",
                                "FOLLOW-UP DUE",
                                "ACTION REQUIRED",
                              ].includes(app.health) && (
                                <small className="evidence-tag">
                                  <ScanEye size={11} />{" "}
                                  {app.health === "FOLLOW-UP DUE"
                                    ? "14+ days in Applied"
                                    : app.health === "STALE"
                                      ? "No response past stale threshold"
                                      : "Pending email suggestion"}
                                </small>
                              )}
                          </td>
                          <td>
                            <select
                              className="inline-status"
                              aria-label={`Change status for ${app.company}`}
                              disabled={moving.includes(app.id)}
                              value={app.statusId}
                              onChange={(e) =>
                                void move(app.id, e.target.value)
                              }
                            >
                              {data.statuses.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                            <small className="case-health">{app.health}</small>
                          </td>
                          <td className="tabular">
                            {maskSalary(
                              formatSalaryRange(
                                app.salaryMinimum,
                                app.salaryMaximum,
                                app.salaryCurrency,
                              ),
                              stealth,
                            )}
                          </td>
                          <td>
                            {app.location || "—"}
                            <small className="cell-sub">{app.workMode}</small>
                          </td>
                          <td className="tabular">
                            {dateLabel(app.dateApplied)}
                          </td>
                          <td>
                            {events[0] ? (
                              <>
                                <span className="tabular">
                                  {dateLabel(
                                    events[0].date,
                                    data.user.preference.timezone,
                                  )}
                                </span>
                                <small className="cell-sub">
                                  {events[0].title}
                                </small>
                              </>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td>
                            <span className="source">{app.source}</span>
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="icon-button"
                                aria-label={`Quick view ${app.company}`}
                                onClick={() => setDrawerId(app.id)}
                              >
                                <PanelRightOpen size={16} />
                              </button>
                              <Link
                                aria-label={`View ${app.company} case`}
                                href={`/app/cases/${app.id}`}
                                className="icon-button"
                              >
                                <ArrowUpRight size={17} />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mobile-cases">
                {result.items.map((app) => (
                  <Link
                    className="mobile-case"
                    href={`/app/cases/${app.id}`}
                    key={app.id}
                  >
                    <div>
                      <strong>{app.company}</strong>
                      <Badge status={app.status} />
                      <small className="case-health">{app.health}</small>
                    </div>
                    <h3>{app.position}</h3>
                    <p>
                      {app.location} · {app.workMode}
                      {app.salaryMinimum || app.salaryMaximum
                        ? ` · ${formatSalaryRange(app.salaryMinimum, app.salaryMaximum, app.salaryCurrency)}`
                        : ""}
                    </p>
                    <small>Applied {dateLabel(app.dateApplied)}</small>
                  </Link>
                ))}
              </div>
              <div className="pagination">
                <span>
                  {(page - 1) * 10 + 1}–{Math.min(page * 10, result.total)} of{" "}
                  {result.total} cases
                </span>
                <div>
                  <button
                    className="icon-button"
                    aria-label="Previous page"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <span>
                    Page {page} / {result.pages}
                  </span>
                  <button
                    className="icon-button"
                    aria-label="Next page"
                    disabled={page >= result.pages || loading}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            !error && (
              <Empty
                title={
                  query || Object.values(filters).some(Boolean)
                    ? "No cases match your filters."
                    : "No cases yet."
                }
                text={
                  query || Object.values(filters).some(Boolean)
                    ? "Try another company, role, or skill."
                    : "Apparently vigilantism doesn’t count as professional experience."
                }
                action={
                  <button className="button" onClick={add}>
                    Open a case
                  </button>
                }
              />
            )
          )
        ) : boardItems.length ? (
          <div className="kanban" aria-label="Application kanban board">
            {visibleStatuses.map((s) => (
              <section
                className={`kanban-column ${dragTarget === s.id ? "drag-over" : ""}`}
                key={s.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragTarget !== s.id) setDragTarget(s.id);
                }}
                onDragLeave={() => {
                  if (dragTarget === s.id) setDragTarget(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragTarget(null);
                  const id = e.dataTransfer.getData("text/plain");
                  if (boardItems.some((a) => a.id === id)) void move(id, s.id);
                }}
              >
                <div className="kanban-title">
                  <Badge status={s} />
                  <span>
                    {boardItems.filter((a) => a.statusId === s.id).length}
                  </span>
                </div>
                {boardItems
                  .filter((a) => a.statusId === s.id)
                  .map((app) => (
                    <article
                      key={app.id}
                      className="kanban-card"
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", app.id)
                      }
                      onDragEnd={() => setDragTarget(null)}
                    >
                      <Link href={`/app/cases/${app.id}`}>
                        <div className="company-avatar">
                          {app.company
                            .split(" ")
                            .map((w) => w[0])
                            .slice(0, 2)
                            .join("")}
                        </div>
                        <h3>{app.company}</h3>
                        <span className="case-health">{app.health}</span>
                        <p>{app.position}</p>
                        <small>
                          <MapPin size={12} />
                          {app.location || app.workMode}
                        </small>
                      </Link>
                      <select
                        aria-label={`Move ${app.company} to status`}
                        disabled={moving.includes(app.id)}
                        value={app.statusId}
                        onChange={(e) => move(app.id, e.target.value)}
                      >
                        {data.statuses.map((status) => (
                          <option value={status.id} key={status.id}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                    </article>
                  ))}
                <div className="drop-hint">Drop a case here</div>
              </section>
            ))}
          </div>
        ) : (
          !error && (
            <Empty
              title="No cases match your board filters."
              text="Clear a filter or open a new case."
              action={
                <button className="button" onClick={add}>
                  Open a case
                </button>
              }
            />
          )
        )}
      </section>
      {drawerId && (
        <CaseDrawer
          id={drawerId}
          stealth={stealth}
          timezone={data.user.preference.timezone}
          onClose={() => setDrawerId(null)}
          notify={notify}
        />
      )}
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Permanently delete these cases?"
        description="This deletes their interviews, notes, contacts, and history. This action cannot be undone."
      >
        <div className="form-footer">
          <button
            className="button secondary"
            onClick={() => setDeleteOpen(false)}
          >
            Keep cases
          </button>
          <button
            className="button danger-button"
            disabled={busy}
            onClick={() => bulk("delete")}
          >
            Delete {selected.length} cases
          </button>
        </div>
      </Modal>
    </>
  );
}

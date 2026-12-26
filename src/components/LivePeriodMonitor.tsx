"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  Check,
  ChevronRight,
  CircleDot,
  Clock,
  X,
} from "lucide-react";
import { CustomSelect } from "./CustomSelect";
import {
  canPlace,
  schoolClock,
  time,
  type DayEdit,
  type DayCell,
  type LivePeriod,
  type Plan,
} from "@/lib/timetable";

export type Selection = {
  period: number;
  group?: string;
  teacher?: string;
  version: string;
};
type Props = {
  plan: Plan;
  periods: LivePeriod[];
  date: string;
  clock: string;
  names: Record<string, string>;
  version: string;
  busy: boolean;
  selection?: Selection;
  select: (s?: Selection) => void;
  save: (move: DayEdit) => Promise<string>;
  notice: string;
};
const short = (g: string) => g.replace(" (Section ", " (");
const tag = (c: DayCell) =>
  !c.teacher ? "Free" : c.confirmed ? "Substitute" : "Regular";
function Status({ cell }: { cell: DayCell }) {
  return (
    <span className="tt-status" data-status={tag(cell)}>
      {tag(cell)}
    </span>
  );
}
function Action({
  title,
  detail,
  children,
  onClick,
  disabled = false,
}: {
  title: string;
  detail: string;
  children?: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      className="tt-action"
    >
      <span>
        <b>{title}</b>
        <small>{detail}</small>
      </span>
      {children}
      {onClick && !disabled && <ChevronRight size={19} aria-hidden />}
    </button>
  );
}
function Editor({
  selection: s,
  select,
  periods,
  plan,
  names,
  save,
  busy,
  version,
  clock,
}: Props & { selection: Selection }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [who, pick] = useState(s.teacher || "");
  const [where, choose] = useState(s.group || "");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const p = periods[s.period];
  if (!p) return null;
  const source = p.cells.find((c) => c.teacher && c.teacher === who);
  const target = p.cells.find((c) => c.group === where);
  const ready = target && who && canPlace(p, who, target);
  const changed =
    version !== s.version || clock >= time(plan, s.period).slice(-5);
  const candidates = target
    ? [
        ...target.options,
        ...p.cells
          .map((c) => c.teacher)
          .filter((id) => id && canPlace(p, id, target)),
      ]
    : [];
  const options =
    target?.cover && !target.confirmed && candidates.includes(target.cover)
      ? [target.cover, ...candidates.filter((id) => id !== target.cover)]
      : candidates;
  const destinations = p.cells
    .filter((c) => canPlace(p, who, c))
    .sort((a, b) => Number(!!a.teacher) - Number(!!b.teacher));
  const title = !who
    ? "Choose a teacher"
    : !target
      ? "Choose a class"
      : source && target.teacher
        ? "Confirm swap"
        : "Confirm change";
  const close = () => {
    if (!busy) select(undefined);
  };
  async function confirm() {
    if (!ready || !target || busy || changed) return;
    setError("");
    const result = await save({
      teacher: who,
      period: s.period,
      group: where,
      expected: target.teacher,
      source: source?.group || "",
    });
    if (result) setError(result);
    else select(undefined);
  }
  return (
    <dialog
      className="tt-sheet"
      aria-labelledby="tt-editor-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <div>
          <small>
            Today only · P{s.period + 1} · {time(plan, s.period)}
          </small>
          <h2 id="tt-editor-title">{title}</h2>
        </div>
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          <X size={22} />
        </button>
      </header>
      <div className="tt-sheet-body" key={title}>
        {changed ? (
          <p role="alert">
            The timetable or period has changed. Close this window and check
            again.
          </p>
        ) : !who && target ? (
          <>
            <p className="tt-context">
              {short(where)} · {target.subject}
              {target.teacher ? " · " + names[target.teacher] : ""}
            </p>
            {options.map((id) => {
              const origin = p.cells.find((c) => c.teacher === id);
              return (
                <Action
                  key={id}
                  title={names[id]}
                  detail={
                    origin
                      ? (target.teacher ? "Swap with " : "Move from ") +
                        short(origin.group)
                      : "Available"
                  }
                  onClick={() => pick(id)}
                >
                  {id === target.cover && !target.confirmed && (
                    <span className="tt-status">Suggested</span>
                  )}
                </Action>
              );
            })}
            {!options.length && (
              <p>No eligible teacher is available for this class.</p>
            )}
          </>
        ) : !target ? (
          <>
            <p className="tt-context">
              {names[who]} · {source ? short(source.group) : "Free this period"}
            </p>
            {destinations.map((c) => (
              <Action
                key={c.group}
                title={short(c.group)}
                detail={
                  c.teacher
                    ? (source ? "Swap with " : "Replace ") + names[c.teacher]
                    : c.subject
                }
                onClick={() => choose(c.group)}
              >
                <Status cell={c} />
              </Action>
            ))}
            {!destinations.length && (
              <p>No eligible class or swap for this teacher in this period.</p>
            )}
          </>
        ) : ready ? (
          <>
            <div className="tt-transfer">
              <b>{names[who]}</b>
              <ArrowRight size={18} />
              <b>{short(where)}</b>
            </div>
            <p>
              {target.duty < 0 || target.supervisors.includes(who)
                ? "Class supervision"
                : target.subject}
            </p>
            {target.teacher && (
              <div className="tt-transfer">
                <b>{names[target.teacher]}</b>
                <ArrowRight size={18} />
                <b>{source ? short(source.group) : "Free"}</b>
              </div>
            )}
            {source && !target.teacher && (
              <p className="tt-warning">
                {short(source.group)} will be free. Arrange cover for this class
                too.
              </p>
            )}
            <p>Only this period changes. Affected teachers will be notified.</p>
            <button
              type="button"
              className="tt-confirm"
              disabled={busy}
              onClick={confirm}
            >
              <Check size={19} />
              {busy
                ? "Saving…"
                : source && target.teacher
                  ? "Confirm swap"
                  : "Confirm"}
            </button>
            <button
              type="button"
              className="tt-back"
              disabled={busy}
              onClick={() => {
                setError("");
                pick(s.teacher || "");
                choose(s.group || "");
              }}
            >
              Back to options
            </button>
          </>
        ) : (
          <p role="alert">This assignment is no longer available.</p>
        )}
        {error && (
          <p className="tt-warning" role="alert">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}

export default function LivePeriodMonitor(props: Props) {
  const {
    periods,
    clock,
    plan,
    select,
    selection,
    version,
    busy,
    names,
    date,
    notice,
  } = props;
  const now = schoolClock(plan, clock);
  const [custom, setPeriod] = useState(-1);
  const [filter, show] = useState("Free classes");
  const p = periods[custom] || periods[now.index];
  if (!p)
    return <div className="tt-live">Sunday · No periods scheduled today.</div>;
  const ended = time(plan, p.period).slice(-5) <= clock;
  const open = p.cells.filter((c) => !c.teacher),
    assigned = p.cells.filter((c) => c.teacher);
  const filters = [
    ["Free classes", open.length],
    ["Free staff", p.free.length],
    ["Teaching", assigned.length],
  ] as const;
  const list = filter === "Teaching" ? assigned : open;
  const caption = custom < 0 ? now.label : "Selected";
  const locked = ended || busy;
  const edit = (teacher?: string, group?: string) =>
    select({ teacher, group, period: p.period, version });
  return (
    <section className="tt-live" aria-label="Live period monitor">
      <div className="tt-line">
        <h2>
          <CircleDot aria-hidden size={18} />
          Live period monitor
        </h2>
        <span>
          <Clock size={14} />
          {clock} IST
        </span>
      </div>
      <p className="tt-sub">
        {date} · {caption}
        {ended ? " · Period ended" : ""}
      </p>
      <CustomSelect
        ariaLabel="Select period"
        value={String(custom)}
        options={[
          {
            value: "-1",
            label:
              now.label +
              " · P" +
              (now.index + 1) +
              " · " +
              time(plan, now.index),
          },
          ...periods.map((x) => ({
            value: String(x.period),
            label: "Period " + (x.period + 1) + " · " + time(plan, x.period),
          })),
        ]}
        onChange={(v) => {
          setPeriod(Number(v));
          show("Free classes");
        }}
      />
      <div className="tt-filters">
        {filters.map(([title, n]) => (
          <button
            type="button"
            key={title}
            aria-pressed={filter === title}
            onClick={() => show(title)}
          >
            <b>{n}</b>
            {title}
          </button>
        ))}
      </div>
      {notice && (
        <p className="tt-context" role="status">
          {notice}
        </p>
      )}
      <div className="tt-list" key={p.period+"-"+filter}>
        {filter === "Free staff" ? (
          <>
            {p.free.length > 0 ? (
              <>
                {!ended && <p>Tap a teacher to choose a class.</p>}
                {p.free.map((id) => (
                  <Action
                    key={id}
                    disabled={locked}
                    title={names[id]}
                    detail="Free this period"
                    onClick={() => edit(id)}
                  />
                ))}
              </>
            ) : (
              <p>No free teachers in this period.</p>
            )}
          </>
        ) : (
          <>
            {filter === "Teaching" && !ended && (
              <p>
                Tap a teacher to move or swap. Tap Change to replace them.
              </p>
            )}
            {list.map((c) =>
              c.teacher ? (
                <div key={c.group} className="tt-teaching">
                  <Action
                    title={names[c.teacher]}
                    detail={short(c.group) + " · " + c.subject}
                    onClick={() => edit(c.teacher)}
                    disabled={locked}
                  >
                    <ArrowRightLeft size={16} />
                  </Action>
                  <button
                    type="button"
                    aria-label={"Change teacher for " + c.group}
                    className="tt-replace"
                    disabled={locked}
                    onClick={() => edit(undefined, c.group)}
                  >
                    <Status cell={c} />
                    Change
                  </button>
                </div>
              ) : (
                <Action
                  key={c.group}
                  disabled={locked}
                  title={short(c.group) + " · " + c.subject}
                  detail={
                    c.cover
                      ? "Suggested · " + names[c.cover]
                      : c.options.length
                        ? "Choose a free teacher"
                        : "Check transfer options"
                  }
                  onClick={() => edit(undefined, c.group)}
                >
                  <Status cell={c} />
                </Action>
              ),
            )}
            {!list.length && (
              <p>
                {filter === "Teaching"
                  ? "No teaching assignments."
                  : "All classes are covered for this period."}
              </p>
            )}
          </>
        )}
      </div>
      {p.unavailable.length > 0 && (
        <details className="tt-away">
          <summary>Unavailable staff ({p.unavailable.length})</summary>
          {p.unavailable.map((id) => names[id]).join(", ")}
        </details>
      )}
      {selection && (
        <Editor
          {...props}
          selection={selection}
          key={
            selection.period + "-" + selection.teacher + "-" + selection.group
          }
        />
      )}
    </section>
  );
}

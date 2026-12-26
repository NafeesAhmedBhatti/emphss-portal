"use client";
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  useLayoutEffect,
} from "react";
import { Trophy, Check, ChevronDown, Clock3 } from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { CLASS_ORDER, getSubjectsForClass } from "@/lib/constants";
import {
  wings,
  fieldKey,
  type Assignment,
  type Wing,
  type Ranked,
  type Candidate,
} from "@/lib/teacher-awards";

const url = "/api/awards/teachers";
const button =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-white hover:bg-[#1b4264] disabled:opacity-50";
const badge =
  "rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700";
type View = {
  visible: boolean;
  session: string;
  self?: string;
  admin: boolean;
  principal: boolean;
  round: number;
  deadline?: number;
  closed?: boolean;
  done: boolean;
  canVote: boolean;
  electorate?: number;
  mine: { teacherId: string; wing: Wing }[];
  slate?: (Candidate & { myReview?: number[] })[];
  ranked: Record<Wing, Ranked[]> | null;
};
type Task = {
  action: string;
  label: string;
  id?: string;
  wing?: Wing;
  values?: number[];
};
function headers(): Record<string, string> {
  try {
    const token = localStorage.getItem("emphss_student_token");
    if (token) return { "x-emphss-student-token": token };
  } catch {}
  return {};
}

function Board({
  list,
  wing,
  view,
  choose,
}: {
  list: Ranked[];
  wing: Wing;
  view: View;
  choose: (t: Task) => void;
}) {
  const root = useRef<HTMLOListElement>(null);
  const last = useRef(new Map<string, number>());
  const mine = view.mine.find((v) => v.wing === wing);
  const total = list.reduce((n, r) => n + r.points, 0);
  useLayoutEffect(() => {
    for (const child of Array.from(
      root.current?.children || [],
    ) as HTMLElement[]) {
      const y = child.offsetTop;
      const old = last.current.get(child.id);
      if (
        old !== undefined &&
        old !== y &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        child.animate(
          [
            { transform: "translateY(" + (old - y) + "px)" },
            { transform: "translateY(0)" },
          ],
          { duration: 380, easing: "ease-out" },
        );
      last.current.set(child.id, y);
    }
  }, [list]);
  return (
    <div
      id={"teachers-" + wing}
      className="min-w-0 scroll-mt-24 rounded-2xl border border-slate-200 bg-white"
    >
      <header className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-100 px-4 py-3">
        <h3 className="text-base font-extrabold text-[#0F2942]">{wing} Wing</h3>
        <span className={badge}>
          {view.done
            ? "Winner"
            : mine
              ? "Vote recorded"
              : total + (total === 1 ? " vote" : " votes")}
        </span>
      </header>
      <ol ref={root} className="relative divide-y divide-slate-100">
        {list.map((r) => {
          const match = view.mine.find((v) => v.teacherId === r.id);
          const self = r.id === view.self;
          return (
            <li
              key={r.id}
              id={wing + "-" + r.id}
              className={
                "flex items-center gap-2.5 px-3 py-3 sm:px-4 " +
                ((r.rank === 1 && r.points) || view.done
                  ? "bg-amber-50/60"
                  : "")
              }
            >
              <span
                className={
                  "grid size-8 shrink-0 place-items-center rounded-full text-xs font-black " +
                  (view.done || (r.rank === 1 && r.points)
                    ? "bg-amber-300 text-[#0F2942]"
                    : "bg-slate-100 text-slate-600")
                }
              >
                {view.done && r.rank === 1 ? (
                  <Trophy size={16} />
                ) : r.points ? (
                  r.rank
                ) : (
                  "–"
                )}
              </span>
              {r.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  loading="lazy"
                  src={r.photo}
                  onError={(event) => {
                    event.currentTarget.hidden = true;
                  }}
                  alt=""
                  className="size-9 rounded-full object-cover object-top"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="break-words text-[13px] font-bold text-[#0F2942]">
                  {r.name}
                </div>
                {!view.done && (
                  <>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1 flex-1 overflow-hidden rounded bg-slate-100">
                        <div
                          className="h-full rounded bg-[#24547b] transition-[width]"
                          style={{
                            width: (100 * r.points) / (total || 1) + "%",
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                        {r.points} {r.points === 1 ? "vote" : "votes"}
                      </span>
                    </div>
                    {match && match.wing !== wing && (
                      <p className="mt-1 text-xs text-slate-600">
                        Already voted for this teacher in {match.wing} Wing.
                        Choose another teacher.
                      </p>
                    )}
                  </>
                )}
              </div>
              {match?.wing === wing ? (
                <span className="flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <Check size={15} />
                  Voted
                </span>
              ) : (
                !mine &&
                view.canVote &&
                !match &&
                (self ? (
                  <span className={badge}>You</span>
                ) : (
                  <button
                    type="button"
                    aria-label={"Vote for " + r.name + " in " + wing}
                    className={button}
                    onClick={() =>
                      choose({
                        action: "vote",
                        wing,
                        id: r.id,
                        label: "Vote for " + r.name + " in " + wing + " Wing?",
                      })
                    }
                  >
                    Vote
                  </button>
                ))
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Review({
  teacher,
  save,
}: {
  teacher: Candidate & { myReview?: number[] };
  save: (t: Task) => void;
}) {
  const [values, set] = useState(teacher.myReview || [0, 0, 0, 0]);
  return (
    <details className="mt-1">
      <summary className="cursor-pointer py-1 text-xs font-bold text-[#195485]">
        {teacher.myReview ? "Edit my rating" : "Rate teacher"}
      </summary>
      <div className="my-2 grid gap-2 sm:grid-cols-2">
        {["Teaching quality", "Behaviour", "Discipline", "Responsibility"].map(
          (criterion, i) => (
            <div key={criterion}>
              <div className="mb-1 text-xs">{criterion}</div>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    className={
                      "size-9 rounded-lg text-xs font-bold " +
                      (values[i] === n
                        ? "bg-[#0F2942] text-white"
                        : "bg-slate-100")
                    }
                    key={n}
                    aria-label={criterion + " " + n}
                    aria-pressed={values[i] === n}
                    onClick={() => set(values.map((v, j) => (i === j ? n : v)))}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ),
        )}
      </div>
      <button
        className={button}
        disabled={values.includes(0)}
        onClick={() =>
          save({
            action: "rate",
            id: teacher.id,
            values,
            label: "Save rating for " + teacher.name + "?",
          })
        }
      >
        Save rating
      </button>
    </details>
  );
}

export function TeacherAwards({
  manage = false,
  session = "",
  onVisibility,
}: {
  manage?: boolean;
  session?: string;
  onVisibility?: (v: boolean) => void;
}) {
  const [view, set] = useState<View>();
  const [task, setTask] = useState<Task & { round: number; session: string }>();
  function choose(t?: Task) {
    setTask(
      t && view
        ? { ...t, round: view.round, session: view.session }
        : undefined,
    );
  }
  const [busy, setBusy] = useState(false);
  const [msg, say] = useState("");
  const [error, setError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const version = ++seq.current;
    try {
      const res = await fetch(
        url +
          (manage ? "?manage=1" : "?session=" + encodeURIComponent(session)),
        { headers: headers(), cache: "no-store" },
      );
      if (!res.ok) throw Error();
      const data = await res.json();
      if (version === seq.current) {
        set(data);
        onVisibility?.(data.visible);
        setError(false);
      }
    } catch {
      if (version === seq.current) setError(true);
    }
  }, [manage, session, onVisibility]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    if (!view?.round || view.done || error || task || busy) return;
    const tick = () => {
      if (!document.hidden) void load();
    };
    const timer = setInterval(tick, 20000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load, view?.round, view?.done, error, task, busy]);
  useEffect(() => {
    if (task && !dialog.current?.open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [task]);
  async function submit() {
    if (!view || !task || busy) return;
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify({
          ...task,
        }),
      });
      const data = await res.json();
      say(
        res.ok
          ? task.action === "vote"
            ? "Vote recorded in " + task.wing + " Wing."
            : task.action === "rate"
              ? "Rating saved."
              : "Award updated."
          : data.error,
      );
    } catch {
      say("Connection interrupted. Verify the current status before retrying.");
    } finally {
      await load();
      choose(undefined);
      setBusy(false);
    }
  }
  if (error)
    return (
      <button className={button} onClick={load}>
        Retry teacher awards
      </button>
    );
  if (!view?.visible || (session && view.session !== session)) return null;
  const first = view.session === "2026-27";
  const title = view.done
    ? "Winners"
    : view.round === 2
      ? "Grand Finale"
      : view.round === 1
        ? "Qualifying Round"
        : "Candidate review";
  const eligible = view.slate?.filter((t) => t.eligible).length;
  const action = !view.round
    ? { action: "open", label: "Start Qualifying Round" }
    : view.round === 1
      ? { action: "final", label: "Start Grand Finale" }
      : { action: "publish", label: "Publish winners" };
  return (
    <section
      id="teacher-awards"
      className="scroll-mt-24 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 text-slate-800 shadow-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 bg-[#0F2942] px-4 py-4 text-white sm:px-6">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
            <Trophy size={15} />
            {title} · {view.session}
          </div>
          <h2 className="font-heading mt-1 text-xl font-extrabold text-white sm:text-2xl">
            Teacher of the Year
          </h2>
        </div>
        {!!view.deadline && !view.done && (
          <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs">
            <Clock3 size={14} />
            {view.closed ? "Voting closed" : "Deadline"} ·{" "}
            {new Date(view.deadline).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
            })}{" "}
            IST
          </div>
        )}
      </header>
      <div className="space-y-3 p-3 sm:p-5">
        {manage && view.slate && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-xl">
                <strong className="text-sm">
                  {eligible} eligible · {view.slate.length} staff
                </strong>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {first
                    ? "Inaugural session. All eligible staff enter voting without a score cutoff."
                    : "Published subject results 70 • Punctuality 15 • Principal rating 15. A complete score of 70 or above qualifies."}
                </p>
                {!view.done && (
                  <p className="mt-1 text-xs text-slate-600">
                    5 days qualifying · Top 3 per wing plus ties · 3 days finale
                    with fresh votes. Each wing needs 25% participation and at least 15 votes (or all voters in smaller groups).
                  </p>
                )}
              </div>
              {view.admin && !view.done && (
                <div className="flex flex-wrap gap-2">
                  {!!view.round && (
                    <button
                      className={badge}
                      onClick={() =>
                        choose({
                          action: "extend",
                          label: "Extend both wings by one day?",
                        })
                      }
                    >
                      Extend 1 day
                    </button>
                  )}
                  <button className={button} onClick={() => choose(action)}>
                    {action.label}
                  </button>
                </div>
              )}
            </div>
            <details className="rounded-xl border border-slate-200 bg-white px-3">
              <summary className="flex cursor-pointer items-center justify-between py-3 text-sm font-bold">
                {view.principal && !view.round
                  ? "Rate teachers"
                  : "Review staff and wings"}
                <ChevronDown size={16} />
              </summary>
              {view.slate.map((t) => (
                <div
                  key={t.id}
                  className="border-t border-slate-100 py-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <strong>{t.name}</strong>
                    <span className={badge}>{t.wings.join(" + ")}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    {!first && (
                      <>
                        Results{" "}
                        {t.academic === null
                          ? "pending"
                          : (t.academic * 0.7).toFixed(2)}{" "}
                        / 70 · Punctuality{" "}
                        {t.punctuality === null
                          ? "pending"
                          : (t.punctuality * 0.15).toFixed(2)}{" "}
                        / 15 ·{" "}
                      </>
                    )}
                    Principal {t.rating?.toFixed(2) ?? "pending"} / 15{" "}
                    {!first && (
                      <strong>
                        {" "}
                        · {t.score?.toFixed(2) ?? "Incomplete"}{" "}
                        {t.eligible ? "✓" : ""}
                      </strong>
                    )}
                  </div>
                  {view.principal && !view.round && view.self !== t.id && (
                    <Review teacher={t} save={choose} />
                  )}
                </div>
              ))}
            </details>
          </>
        )}
        {!!view.round && !view.done && (
          <p className="text-xs leading-relaxed font-medium text-slate-600">
            Choose a different teacher in each wing. One vote per wing in each
            round. Every vote counts equally.
          </p>
        )}
        {msg && (
          <p
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold"
          >
            {msg}
          </p>
        )}
        {view.ranked && view.electorate && !view.done && (
          <p className="text-xs text-slate-600">
            {wings
              .map(
                (w) =>
                  w +
                  " turnout " +
                  (
                    (100 *
                      view.ranked![w].reduce((sum, r) => sum + r.points, 0)) /
                    view.electorate!
                  ).toFixed(1) +
                  "%",
              )
              .join(" · ")}
          </p>
        )}
        {view.ranked && !view.done && (
          <div className="flex gap-2 md:hidden">
            {wings.map((w) => (
              <a
                className={badge + " flex-1 text-center py-2"}
                key={w}
                href={"#teachers-" + w}
              >
                {w} Wing ↓
              </a>
            ))}
          </div>
        )}
        {view.ranked && (
          <div className="grid items-start gap-3 md:grid-cols-2">
            {wings.map((w) => (
              <Board
                key={w}
                list={view.ranked![w]}
                wing={w}
                view={view}
                choose={choose}
              />
            ))}
          </div>
        )}
      </div>
      <dialog
        ref={dialog}
        onCancel={(event) => {
          if (busy) event.preventDefault();
          else choose(undefined);
        }}
        className="fixed inset-0 m-auto w-[min(90vw,24rem)] rounded-2xl p-5 text-[#0F2942] shadow-xl backdrop:bg-slate-950/45"
      >
        <h3 className="text-lg font-bold">{task?.label}</h3>
        <p className="my-3 text-sm text-slate-600">
          {task?.action === "vote"
            ? "Your vote is final for this round."
            : task?.action === "open"
              ? "This freezes the candidate list and opens both wings for voting."
              : task?.action === "final"
                ? "This closes qualifying immediately. Votes start again at zero."
                : task?.action === "publish"
                  ? "Voting will close immediately and both winners will be public."
                  : "Confirm to save."}
        </p>
        <div className="flex justify-end gap-3">
          <button
            className={badge}
            disabled={busy}
            onClick={() => choose(undefined)}
          >
            Cancel
          </button>
          <button className={button} disabled={busy} onClick={submit}>
            {busy ? "Saving…" : "Confirm"}
          </button>
        </div>
      </dialog>
    </section>
  );
}

export function TeachingFields({
  id,
  classes,
  onChange,
}: {
  id: string | null;
  classes: string[];
  onChange: (v: { rows: Assignment[]; session?: string }) => void;
}) {
  const [rows, set] = useState<Assignment[]>([]);
  const [session, select] = useState("");
  const [section, change] = useState<Record<string, string>>({});
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!id) return;
    let active = true;
    fetch(url + "?profile=" + encodeURIComponent(id), { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data = await res.json();
        if (active) {
          set(data.rows);
          select(data.session);
          onChange(data);
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [id, onChange]);
  const list = CLASS_ORDER.filter(
    (c) => classes.includes(c) || classes.includes(c.split(" (")[0]),
  );
  if (!list.length) return null;
  return (
    <details className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-extrabold text-[#0F2942] sm:text-sm">
        <div className="min-w-0">
          <span>Class-Wise Subject Mapping</span>
          {session && (
            <span className="ml-1.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
              {session}
            </span>
          )}
        </div>
        <span className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-600">
          {rows.length > 0 ? `${rows.length} selected` : "Optional"} ▾
        </span>
      </summary>
      <p className="mt-1.5 pb-2 text-[11.5px] leading-relaxed text-slate-500">
        Optional: Pick exact subjects per class for Teacher of the Year &amp;
        Award Rolls. Tap a subject below to toggle.
      </p>
      {failed ? (
        <p className="text-xs font-semibold text-rose-700">
          Unable to load assignments. Reopen your profile.
        </p>
      ) : id && !session ? (
        <p className="text-xs text-slate-500">Loading…</p>
      ) : (
        <div className="space-y-2.5 pt-1">
          {list.map((c) => {
            const fixed = c.match(/Section ([A-Z])/)?.[1];
            const sec = fixed || section[c] || "A";
            return (
              <div
                className="rounded-xl border border-slate-200/80 bg-white p-3"
                key={c}
              >
                <p className="text-xs font-extrabold text-[#0F2942]">
                  {c === "Nursery" || c === "LKG" || c.startsWith("UKG")
                    ? c
                    : `Class ${c}`}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {getSubjectsForClass(c).map((subject) => {
                    const item = { className: c, section: sec, subject };
                    const checked = rows.some(
                      (x) => fieldKey(x) === fieldKey(item),
                    );
                    return (
                      <button
                        type="button"
                        key={subject}
                        aria-pressed={checked}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                          checked
                            ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                            : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0F2942]/40 hover:bg-white"
                        }`}
                        onClick={() => {
                          const next = checked
                            ? rows.filter((x) => fieldKey(x) !== fieldKey(item))
                            : [...rows, item];
                          set(next);
                          onChange({ rows: next, session });
                        }}
                      >
                        {subject}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </details>
  );
}

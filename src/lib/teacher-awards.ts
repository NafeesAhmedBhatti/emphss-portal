export const wings = ["Junior", "Senior"] as const;
export type Wing = (typeof wings)[number];
export type Assignment = {
  className: string;
  section: string;
  subject: string;
};
export type Candidate = {
  id: string;
  name: string;
  wings: Wing[];
  academic: number | null;
  punctuality: number | null;
  rating: number | null;
  score: number | null;
  eligible: boolean;
};
export type Season = {
  teaching?: Record<string, { from: string; rows: Assignment[] }[]>;
  firstPublished?: Record<string, string>;
  reviews?: Record<string, Record<string, { values: number[]; at: string }>>;
  slate?: Candidate[];
  round?: number;
  deadline?: number;
  finalists?: Record<Wing, string[]>;
  winners?: Record<Wing, string>;
  electorate?: number;
  history?: { action: string; at: string }[];
};
export type Ranked = {
  photo?: string;
  id: string;
  name: string;
  points: number;
  rank: number;
};
export class AwardError extends Error {}
export function excluded(code: string, name: string) {
  return (
    code === "EMPHSS-T23" ||
    /\b[ae]ht[aei]sham\s+bhatti\b/i.test(name.trim().replace(/\s+/g, " "))
  );
}
export function teacherWings(
  code: string,
  classes: string,
  session: string,
): Wing[] {
  const list = classes.split(",").map((c) => c.trim());
  if (
    /all wings|school office/i.test(classes) ||
    (code === "EMPHSS-T08" && session === "2026-27")
  )
    return [...wings];
  const junior = list.some((c) => /^(nursery|lkg|ukg|1st|2nd|3rd)\b/i.test(c));
  const senior = list.some((c) =>
    /^(4th|5th|6th|7th|8th|9th|10th|11th|12th)\b/i.test(c),
  );
  return junior ? (senior ? [...wings] : ["Junior"]) : ["Senior"];
}
export function grade(
  session: string,
  academic: number | null,
  punctuality: number | null,
  reviews: number[][],
) {
  const rating = reviews.length
    ? (reviews.flat().reduce((a, b) => a + b, 0) * 15) / (20 * reviews.length)
    : null;
  const score =
    academic === null || punctuality === null || rating === null
      ? null
      : Math.round((academic * 0.7 + punctuality * 0.15 + rating) * 10000) /
        10000;
  return {
    academic,
    punctuality,
    rating,
    score,
    eligible: session === "2026-27" || (score !== null && score >= 70),
  };
}
export function fieldKey(row: Assignment) {
  return [row.className, row.section, row.subject]
    .map((x) => x.trim().toLowerCase())
    .join("|");
}
export function ownerAt(state: Season, row: Assignment, at: string) {
  const owners = Object.entries(state.teaching || {}).filter(([, versions]) => {
    const rows = versions.findLast((v) => v.from <= at)?.rows;
    return rows?.some((item) => fieldKey(item) === fieldKey(row));
  });
  return owners.length === 1 ? owners[0][0] : undefined;
}
export function allowedIds(state: Season, wing: Wing) {
  return state.round === 2
    ? state.finalists?.[wing] || []
    : (state.slate || [])
        .filter((c) => c.eligible && c.wings.includes(wing))
        .map((c) => c.id);
}
export function ranking(
  state: Season,
  wing: Wing,
  counts: Map<string, number>,
): Ranked[] {
  const rows = allowedIds(state, wing)
    .map((id) => ({
      id,
      name: state.slate!.find((c) => c.id === id)!.name,
      points: counts.get(id) || 0,
      rank: 0,
    }))
    .sort((a, b) => b.points - a.points);
  rows.forEach((r, i) => {
    r.rank = i && rows[i - 1].points === r.points ? rows[i - 1].rank : i + 1;
  });
  return rows;
}
export function nextRound(rows: Ranked[], final: boolean, wing: Wing) {
  if (!rows[0]?.points)
    throw new AwardError(
      "No votes yet in " + wing + " Wing. Extend the round.",
    );
  if (final && rows[1]?.rank === 1)
    throw new AwardError(
      "First place tied in " + wing + " Wing. Extend voting.",
    );
  return rows
    .filter((r) => r.rank <= (final ? 1 : 3) && r.points > 0)
    .map((r) => r.id);
}
export function ballotError(
  state: Season,
  wing: Wing,
  id: string,
  voter: string,
  previous: { wing: string; teacherId: string }[],
  now: number,
) {
  if (!state.round || state.winners || now >= (state.deadline || 0))
    return "Voting is closed.";
  if (voter === "teacher:" + id) return "You cannot vote for yourself.";
  if (!allowedIds(state, wing).includes(id))
    return "This teacher is not on this ballot.";
  const duplicate = previous.find((v) => v.teacherId === id);
  if (duplicate)
    return (
      "Already voted for this teacher in " +
      duplicate.wing +
      " Wing. Choose another teacher."
    );
  if (previous.some((v) => v.wing === wing))
    return "You already voted in this wing.";
  return null;
}

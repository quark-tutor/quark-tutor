// What a family's guardians allow (founding rules 2 and 5), as pure functions over rows already
// read. The daily wall (kernel/planner/wall-loader.ts) and every Cartridge boot
// (kernel/turns/persist.ts) ask the same questions here, so a tile that is not on the wall cannot
// be opened by its id either.
//
//   - A Cartridge that is not approved is refused.
//   - The child's own family_cartridges row wins over the household's. `enabled = false` or no
//     slots turns the Cartridge off. With no row at all, the six Wonder Wall tiles are on and any
//     other Cartridge is off until a guardian turns it on.
//   - Any guardian's blackball that has not been lifted stops the Cartridge, value point or topic
//     it names.

export type LineupRow = {
  child_id: string | null;
  cartridge_id: string;
  enabled: boolean;
  slots_per_day: number;
  settings: unknown;
};

export type BlackballRow = { cartridge_id: string | null; topic: string | null; point_number: number | null };

export type CartridgeRow = {
  id: string;
  title: string;
  status: string;
  kind: string;
  domains: string[] | null;
  skill_keys: string[] | null;
};

export type RefusalCode = "unknown_cartridge" | "cartridge_not_approved" | "cartridge_disabled" | "blackballed" | "no_unit_today";

// A child's own setting, or the household's, or null when no guardian has set one.
export function lineupRowFor(rows: readonly LineupRow[], cartridgeId: string, childId: string): LineupRow | null {
  const mine = rows.filter((row) => row.cartridge_id === cartridgeId);
  return mine.find((row) => row.child_id === childId) ?? mine.find((row) => row.child_id === null) ?? null;
}

// The plain words of a topic, tag or key: "Ancient Rome", "ancient-rome" and "history.ancient_rome"
// all hold "ancient rome". Accents, kahakō and ʻokina are set aside, so "Hokulea" finds "Hōkūleʻa".
function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[\p{M}ʻʼ'‘’]/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

// Whether a blackballed topic names this tag: the same words, or whole words inside it. It errs
// toward stopping more ("rome" stops "ancient-rome"), and never matches part of a word ("war" does
// not stop "warm").
export function topicMatches(topic: string, tag: string): boolean {
  const wanted = words(topic);
  const found = words(tag);
  if (wanted.length === 0) return false;
  return found.some((_, at) => wanted.every((word, i) => found[at + i] === word));
}

export type Subjects = {
  subjectTags?: readonly string[] | null;
  domains?: readonly string[] | null;
  subjectKey?: string | null;
  valuesPoints?: readonly number[] | null;
};

// Whether any active blackball stops content about these subjects.
export function subjectsBlackballed(blackballs: readonly BlackballRow[], subjects: Subjects): boolean {
  const tags = [...(subjects.subjectTags ?? []), ...(subjects.domains ?? []), ...(subjects.subjectKey ? [subjects.subjectKey] : [])];
  return blackballs.some(
    (ball) =>
      (ball.point_number !== null && (subjects.valuesPoints ?? []).includes(ball.point_number)) ||
      (ball.topic !== null && tags.some((tag) => topicMatches(ball.topic!, tag))),
  );
}

// Why this child may not open this Cartridge, or null when they may. An exploration Cartridge is
// judged unit by unit as well; one that teaches with no unit (Boat) is stopped by a topic that
// names what the Cartridge itself is about.
export function cartridgeRefusal(
  cartridge: CartridgeRow | undefined,
  rules: { lineup: readonly LineupRow[]; blackballs: readonly BlackballRow[]; childId: string; onByDefault: boolean },
): RefusalCode | null {
  if (!cartridge) return "unknown_cartridge";
  if (cartridge.status !== "approved") return "cartridge_not_approved";
  const row = lineupRowFor(rules.lineup, cartridge.id, rules.childId);
  if (row ? !row.enabled || row.slots_per_day < 1 : !rules.onByDefault) return "cartridge_disabled";
  if (rules.blackballs.some((ball) => ball.cartridge_id === cartridge.id)) return "blackballed";
  if (
    cartridge.kind !== "exploration" &&
    subjectsBlackballed(rules.blackballs, { domains: cartridge.domains, subjectTags: cartridge.skill_keys })
  ) {
    return "blackballed";
  }
  return null;
}

// A unit's payload with its "More like this" branch taken out when the family has blackballed what
// the branch is about, or when the branch does not say what it is about and so cannot be checked.
export function withoutBlackballedBranch(payload: Record<string, unknown>, blackballs: readonly BlackballRow[]): Record<string, unknown> {
  const branch = payload.relatedUnit as Subjects | undefined;
  if (!branch) return payload;
  const named = Array.isArray(branch.subjectTags) && branch.subjectTags.length > 0;
  if (named && !subjectsBlackballed(blackballs, branch)) return payload;
  const { relatedUnit: _taken, ...rest } = payload;
  return rest;
}

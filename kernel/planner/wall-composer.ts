// Kernel Daily Wall Composer (`docs/05-wonder-wall-cartridges.md`).
// Pure functions for:
// 1. Rotating enabled Cartridges daily so every Cartridge gets a turn at the front of the wall.
// 2. Deduplicating topics/works across all Cartridges in the same week, on every subject tag a unit carries
//    (preventing v1's double-Harrison bug), and recycling units that were scheduled but never finished.
// 3. The Avoidance ("Bronze Serpent") Rule: when a child skips an enabled Cartridge for >= 3 days, NEVER lock
//    favorite tiles—instead lower the opening doorstep and lead with the child's strongest Lens.

export type LensId = "build" | "story" | "compete" | "collect" | "explore" | "care" | "humor";

export type CartridgeSlotConfig = {
  cartridgeId: string;
  label: string;
  enabled: boolean;
};

export type ChildTileHistory = {
  cartridgeId: string;
  daysSinceLastOpened: number;
  deepChoicesByLens: Partial<Record<LensId, number>>;
};

export type ComposedWallTile = {
  cartridgeId: string;
  label: string;
  position: number;
  lowerDoorstep: boolean; // True when skipped >= 3 days: step down ZPD friction & shorten Layer 1
  preferredLens: LensId;
};

const DEFAULT_LENS_ORDER: readonly LensId[] = ["explore", "story", "build", "collect", "humor", "care", "compete"];
export const AVOIDANCE_DAYS_THRESHOLD = 3;

// Finds the lens where the child has voluntarily pulled "Go Deeper" most often.
export function strongestLensOf(deepChoicesByLens: Partial<Record<LensId, number>>): LensId {
  let best: LensId = "explore";
  let bestScore = -1;
  for (const lens of DEFAULT_LENS_ORDER) {
    const count = deepChoicesByLens[lens] ?? 0;
    if (count > bestScore) {
      bestScore = count;
      best = lens;
    }
  }
  return best;
}

// Deterministic day count from YYYY-MM-DD so daily tile rotation never drifts with timezones.
export function dayIndexFromIso(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utcMs = Date.UTC(y, (m || 1) - 1, d || 1);
  return Math.floor(utcMs / 86_400_000);
}

// Composes today's Wonder Wall order and avoidance accommodations without ever locking or mandating a tile.
export function composeDailyWall(
  lineup: readonly CartridgeSlotConfig[],
  todayIso: string,
  historyByCartridge: ReadonlyMap<string, ChildTileHistory>,
  globalDeepChoicesByLens: Partial<Record<LensId, number>>,
): ComposedWallTile[] {
  const enabled = lineup.filter((c) => c.enabled);
  if (enabled.length === 0) return [];

  const shift = ((dayIndexFromIso(todayIso) % enabled.length) + enabled.length) % enabled.length;
  const rotated = [...enabled.slice(shift), ...enabled.slice(0, shift)];
  const favoriteLens = strongestLensOf(globalDeepChoicesByLens);

  return rotated.map((slot, idx) => {
    const hist = historyByCartridge.get(slot.cartridgeId);
    const avoided = (hist?.daysSinceLastOpened ?? 0) >= AVOIDANCE_DAYS_THRESHOLD;
    // If avoided, open via the child's overall favorite lens; otherwise rotate lenses naturally.
    const naturalLens = DEFAULT_LENS_ORDER[(dayIndexFromIso(todayIso) + idx) % DEFAULT_LENS_ORDER.length];
    return {
      cartridgeId: slot.cartridgeId,
      label: slot.label,
      position: idx,
      lowerDoorstep: avoided,
      preferredLens: avoided ? favoriteLens : naturalLens,
    };
  });
}

// What a unit teaches, as the week's deduplication compares it.
export type UnitSubjects = {
  unitId: string;
  subjectKey: string; // Canonical subject/person/work identifier so two tiles never teach the same thing in one week
  subjectTags: readonly string[]; // Every subject the unit spans: a topic rarely sits in one box
};

export type CandidateUnit = UnitSubjects & {
  cartridgeId: string;
  domains?: readonly string[];
  compatibleLenses: LensId[];
  seenByChild: boolean; // finished before: never scheduled again
  scheduledBefore?: boolean; // put on an earlier day's wall and not finished: still available
  bandDistance?: number; // 0 when written for the child's reading band, more the further it is from it
};

const normalizeSubject = (subject: string) => subject.trim().toLowerCase().replace(/[\s_-]+/g, "-");

export function subjectsOf(unit: UnitSubjects): Set<string> {
  return new Set([unit.subjectKey, ...unit.subjectTags].map(normalizeSubject).filter(Boolean));
}

// Two different units that share any subject. A unit never clashes with itself, so one that was
// scheduled earlier in the week and left unopened can come back.
export function unitsClash(a: UnitSubjects, b: UnitSubjects): boolean {
  if (a.unitId === b.unitId) return false;
  const mine = subjectsOf(a);
  return [...subjectsOf(b)].some((subject) => mine.has(subject));
}

// Picks one unfinished unit per tile, refusing any unit that shares a subject with another unit on
// the week's walls or already picked for today.
//   - Units for the child's reading band come first; another band is used only when that one has none.
//   - Then the tile's preferred lens (the child's strongest, when the doorstep is lowered).
//   - Then a unit scheduled before and left unfinished, so it is recycled rather than forgotten.
//   - A pick that would leave a later tile with nothing gives way to one that does not.
export function pickDeduplicatedUnits(
  tiles: readonly ComposedWallTile[],
  pool: readonly CandidateUnit[],
  scheduledThisWeek: readonly UnitSubjects[] = [],
): Map<string, CandidateUnit> {
  const chosen = new Map<string, CandidateUnit>();

  const candidatesFor = (tile: ComposedWallTile, taken: readonly UnitSubjects[]): CandidateUnit[] => {
    const open = pool.filter(
      (unit) => unit.cartridgeId === tile.cartridgeId && !unit.seenByChild && !taken.some((other) => unitsClash(unit, other)),
    );
    const nearest = Math.min(...open.map((unit) => unit.bandDistance ?? 0));
    const score = (unit: CandidateUnit) =>
      (unit.compatibleLenses.includes(tile.preferredLens) ? 2 : 0) + (unit.scheduledBefore ? 1 : 0);
    // Array.prototype.sort is stable, so equal scores keep the pool's own order.
    return open.filter((unit) => (unit.bandDistance ?? 0) === nearest).sort((a, b) => score(b) - score(a));
  };

  const taken: UnitSubjects[] = [...scheduledThisWeek];
  tiles.forEach((tile, at) => {
    const candidates = candidatesFor(tile, taken);
    if (candidates.length === 0) return;
    const waiting = tiles.slice(at + 1).filter((later) => candidatesFor(later, taken).length > 0);
    const pick = candidates.find((unit) => waiting.every((later) => candidatesFor(later, [...taken, unit]).length > 0)) ?? candidates[0];
    chosen.set(tile.cartridgeId, pick);
    taken.push(pick);
  });

  return chosen;
}

// The Monday of a date's week, as YYYY-MM-DD: what `assignments.week_start` holds. The parent's
// Sunday check looks over the week that is about to start.
export function weekStartOf(isoDate: string): string {
  const day = dayIndexFromIso(isoDate); // day 0 was a Thursday
  return new Date((day - ((day + 3) % 7)) * 86_400_000).toISOString().slice(0, 10);
}

// Kernel Daily Wall Composer (`docs/05-wonder-wall-cartridges.md`).
// Pure functions for:
// 1. Rotating enabled Cartridges daily so every Cartridge gets a turn at the front of the wall.
// 2. Deduplicating topics/works across all Cartridges in the same week (preventing v1's double-Harrison bug).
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

export type CandidateUnit = {
  unitId: string;
  cartridgeId: string;
  subjectKey: string; // Canonical subject/person/work identifier so two tiles never teach the same thing in one week
  compatibleLenses: LensId[];
  seenByChild: boolean;
};

// Picks one unseen unit per Cartridge with strict cross-cartridge subject deduplication,
// recycling previously scheduled-but-unopened units (`seenByChild === false`) automatically.
export function pickDeduplicatedUnits(
  tiles: readonly ComposedWallTile[],
  pool: readonly CandidateUnit[],
  alreadyUsedSubjectsThisWeek: ReadonlySet<string> = new Set(),
): Map<string, CandidateUnit> {
  const usedSubjects = new Set<string>(alreadyUsedSubjectsThisWeek);
  const chosen = new Map<string, CandidateUnit>();

  for (const tile of tiles) {
    const candidates = pool.filter(
      (u) => u.cartridgeId === tile.cartridgeId && !u.seenByChild && !usedSubjects.has(u.subjectKey),
    );
    if (candidates.length === 0) continue;

    // Prefer a unit compatible with the tile's target lens (especially crucial when lowering the doorstep on an avoided tile).
    const lensMatch = candidates.find((u) => u.compatibleLenses.includes(tile.preferredLens)) ?? candidates[0];
    chosen.set(tile.cartridgeId, lensMatch);
    usedSubjects.add(lensMatch.subjectKey);
  }

  return chosen;
}

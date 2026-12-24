import { describe, expect, it } from "vitest";
import {
  composeDailyWall,
  pickDeduplicatedUnits,
  unitsClash,
  weekStartOf,
  type CandidateUnit,
  type CartridgeSlotConfig,
  type ChildTileHistory,
  type ComposedWallTile,
} from "./wall-composer";

const LINEUP: CartridgeSlotConfig[] = [
  { cartridgeId: "look", label: "Look", enabled: true },
  { cartridgeId: "wonder", label: "Wonder", enabled: true },
  { cartridgeId: "listen", label: "Listen", enabled: true },
  { cartridgeId: "world", label: "World", enabled: true },
  { cartridgeId: "story", label: "Story", enabled: true },
  { cartridgeId: "boat", label: "Boat", enabled: true },
];

describe("Daily Wall Composer & Avoidance ('Bronze Serpent') Rule", () => {
  it("rotates enabled Cartridges by one position each day so every tile gets front billing", () => {
    const day1 = composeDailyWall(LINEUP, "2026-12-05", new Map(), {});
    const day2 = composeDailyWall(LINEUP, "2026-12-06", new Map(), {});
    expect(day1).toHaveLength(6);
    expect(day2[0].cartridgeId).toBe(day1[1].cartridgeId);
    expect(day2[5].cartridgeId).toBe(day1[0].cartridgeId);
  });

  it("lowers the doorstep and applies strongest lens when a Cartridge is skipped >= 3 days, without locking other tiles", () => {
    const history = new Map<string, ChildTileHistory>([
      ["listen", { cartridgeId: "listen", daysSinceLastOpened: 4, deepChoicesByLens: {} }],
      ["story", { cartridgeId: "story", daysSinceLastOpened: 0, deepChoicesByLens: { story: 8 } }],
    ]);
    const wall = composeDailyWall(LINEUP, "2026-12-05", history, { build: 9, story: 5 });
    const listenTile = wall.find((t) => t.cartridgeId === "listen")!;
    const storyTile = wall.find((t) => t.cartridgeId === "story")!;

    expect(listenTile.lowerDoorstep).toBe(true);
    expect(listenTile.preferredLens).toBe("build"); // Opens avoided Listen via child's strongest lens!
    expect(storyTile.lowerDoorstep).toBe(false);
    expect(wall).toHaveLength(6); // Story is still right on the wall, never locked behind Listen
  });

  it("prevents two Cartridges in the same week from picking the same underlying subject (Harrison sea-clock bug)", () => {
    const wall = composeDailyWall(LINEUP, "2026-12-05", new Map(), {});
    const pool: CandidateUnit[] = [
      {
        unitId: "look-harrison",
        cartridgeId: "look",
        subjectKey: "person.john-harrison-sea-clock",
        subjectTags: ["john-harrison", "longitude"],
        compatibleLenses: ["build"],
        seenByChild: false,
      },
      {
        unitId: "world-harrison",
        cartridgeId: "world",
        subjectKey: "person.john-harrison-sea-clock",
        subjectTags: ["john-harrison", "longitude"],
        compatibleLenses: ["story"],
        seenByChild: false,
      },
      {
        unitId: "look-perspective",
        cartridgeId: "look",
        subjectKey: "art.linear-perspective",
        subjectTags: ["linear-perspective"],
        compatibleLenses: ["build", "explore"],
        seenByChild: false,
      },
      {
        unitId: "world-polynesian-wayfinding",
        cartridgeId: "world",
        subjectKey: "history.polynesian-wayfinding",
        subjectTags: ["wayfinding"],
        compatibleLenses: ["explore", "story"],
        seenByChild: false,
      },
    ];

    const picks = pickDeduplicatedUnits(wall, pool);
    const lookPick = picks.get("look")!;
    const worldPick = picks.get("world")!;
    expect(lookPick).toBeDefined();
    expect(worldPick).toBeDefined();
    expect(lookPick.subjectKey).not.toBe(worldPick.subjectKey);
  });
});

describe("picking the week's units", () => {
  const tile = (cartridgeId: string, over: Partial<ComposedWallTile> = {}): ComposedWallTile => ({
    cartridgeId,
    label: cartridgeId,
    position: 0,
    lowerDoorstep: false,
    preferredLens: "explore",
    ...over,
  });
  const unit = (unitId: string, cartridgeId: string, tags: string[], over: Partial<CandidateUnit> = {}): CandidateUnit => ({
    unitId,
    cartridgeId,
    subjectKey: `key.${unitId}`,
    subjectTags: tags,
    compatibleLenses: ["build"],
    seenByChild: false,
    ...over,
  });
  const ids = (picks: Map<string, CandidateUnit>) => Object.fromEntries([...picks].map(([id, pick]) => [id, pick.unitId]));

  it("keeps two units that share any one tag out of the same day, however the tag is written", () => {
    const pool = [
      unit("canoe-hulls", "wonder", ["Voyaging Canoe", "balance"]),
      unit("telescope", "wonder", ["mirrors"]),
      unit("star-path", "world", ["stars", "voyaging-canoe"]),
    ];
    // World has only one unit, so Wonder gives way to it, whichever tile comes first.
    expect(ids(pickDeduplicatedUnits([tile("wonder"), tile("world")], pool))).toEqual({ wonder: "telescope", world: "star-path" });
    expect(ids(pickDeduplicatedUnits([tile("world"), tile("wonder")], pool))).toEqual({ wonder: "telescope", world: "star-path" });
    expect(unitsClash(pool[0], pool[2])).toBe(true);
    expect(unitsClash(pool[1], pool[2])).toBe(false);
    expect(unitsClash(unit("a", "look", [], { subjectKey: "Star_Path" }), unit("b", "world", ["star path"]))).toBe(true);
  });

  it("keeps a shared tag out of the rest of the week, and leaves a tile empty rather than repeat a subject", () => {
    const pool = [unit("canoe-hulls", "wonder", ["voyaging-canoe"])];
    const starPath = { unitId: "star-path", subjectKey: "history.star-path", subjectTags: ["voyaging-canoe"] };
    expect(pickDeduplicatedUnits([tile("wonder")], pool, [starPath]).size).toBe(0);
    expect(ids(pickDeduplicatedUnits([tile("wonder")], pool, []))).toEqual({ wonder: "canoe-hulls" });
  });

  it("brings back a unit that was scheduled and never finished, even in the same week, and never one that was finished", () => {
    const left = unit("left-unopened", "look", ["raphael"], { scheduledBefore: true });
    const pool = [unit("brand-new", "look", ["hokusai"]), left, unit("finished", "look", ["monet"], { seenByChild: true, compatibleLenses: ["explore"] })];
    expect(ids(pickDeduplicatedUnits([tile("look")], pool, [left]))).toEqual({ look: "left-unopened" });
  });

  it("puts the preferred lens before a unit left over, and the child's reading band before either", () => {
    const pool = [
      unit("left-unopened", "look", ["a"], { scheduledBefore: true }),
      unit("their-lens", "look", ["b"], { compatibleLenses: ["care"] }),
      unit("their-lens-other-band", "look", ["c"], { compatibleLenses: ["care"], scheduledBefore: true, bandDistance: 1 }),
    ];
    const lowered = tile("look", { lowerDoorstep: true, preferredLens: "care" });
    expect(ids(pickDeduplicatedUnits([lowered], pool))).toEqual({ look: "their-lens" });
    expect(ids(pickDeduplicatedUnits([lowered], pool.slice(2)))).toEqual({ look: "their-lens-other-band" });
  });

  it("starts the week on Monday", () => {
    expect(weekStartOf("2026-12-21")).toBe("2026-12-21"); // a Monday
    expect(weekStartOf("2026-12-23")).toBe("2026-12-21");
    expect(weekStartOf("2026-12-27")).toBe("2026-12-21");
    expect(weekStartOf("2026-12-28")).toBe("2026-12-28");
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28");
  });
});

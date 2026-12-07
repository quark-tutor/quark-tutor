import { describe, expect, it } from "vitest";
import {
  composeDailyWall,
  pickDeduplicatedUnits,
  type CandidateUnit,
  type CartridgeSlotConfig,
  type ChildTileHistory,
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
        compatibleLenses: ["build"],
        seenByChild: false,
      },
      {
        unitId: "world-harrison",
        cartridgeId: "world",
        subjectKey: "person.john-harrison-sea-clock",
        compatibleLenses: ["story"],
        seenByChild: false,
      },
      {
        unitId: "look-perspective",
        cartridgeId: "look",
        subjectKey: "art.linear-perspective",
        compatibleLenses: ["build", "explore"],
        seenByChild: false,
      },
      {
        unitId: "world-polynesian-wayfinding",
        cartridgeId: "world",
        subjectKey: "history.polynesian-wayfinding",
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

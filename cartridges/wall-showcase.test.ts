import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

import {
  collectWallSpeakableLines,
  INQUIRY_UNITS,
  injectMediaOriginCsp,
  STRICT_CSP,
  WALL_CARTRIDGES,
  type CartridgeMedia,
} from "./wall-cartridges";
import { GET as sayGet } from "@/app/api/speech/say/route";
import { judgeByWordRule } from "@/kernel/bridge/protocol";
import { speechCacheKey, TUTOR_VOICE, WALL_AUDIO_DIR } from "@/kernel/speech/google-cloud";
import { splitIntoPhrases } from "@/kernel/speech/pronunciation";

const PUBLIC_DIR = join(process.cwd(), "public");
const HAWAIIAN_RE = /[ʻāēīōūĀĒĪŌŪ]|\b(pahoehoe|kilauea|kawaihae|kalo|uala|hilo|hokupaa|honolua)\b/i;

describe("Wonder Wall preview showcase — public-domain media, CSP lock, forgiving matching, and pre-baked Sulafat audio", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("gives every Inquiry tile (and Look's related branch) a real local public-domain image with attribution and zero external URLs", async () => {
    const mediaItems: { label: string; media: CartridgeMedia }[] = [];

    for (const c of WALL_CARTRIDGES) {
      if (c.id === "boat") continue;
      expect(c.unit, `${c.id} must have an InquiryUnit`).toBeDefined();
      expect(c.unit?.media, `${c.id} must carry public-domain media`).toBeDefined();
      mediaItems.push({ label: c.id, media: c.unit!.media! });
      if (c.unit?.relatedUnit) {
        expect(c.unit.relatedUnit.media, `${c.id} relatedUnit must carry media`).toBeDefined();
        mediaItems.push({ label: `${c.id}.related`, media: c.unit.relatedUnit.media! });
      }
      // Never embed third-party image URLs in the Cartridge HTML
      expect(c.srcDoc).not.toMatch(/https?:\/\//i);
    }

    expect(mediaItems).toHaveLength(6);

    for (const { label, media } of mediaItems) {
      expect(media.src, `${label} media.src must be under /wall-media/`).toMatch(/^\/wall-media\/[a-z0-9-]+\.(webp|jpg|jpeg)$/);
      expect(media.alt.trim().length, `${label} alt`).toBeGreaterThan(15);
      expect(media.caption.trim().length, `${label} caption`).toBeGreaterThan(5);
      expect(media.source.trim().length, `${label} source`).toBeGreaterThan(5);
      expect(media.license.trim().length, `${label} license`).toBeGreaterThan(3);

      const diskPath = join(PUBLIC_DIR, media.src.replace(/^\//, ""));
      expect(existsSync(diskPath), `${label} file must exist at ${diskPath}`).toBe(true);
      const size = statSync(diskPath).size;
      expect(size, `${label} image size`).toBeGreaterThan(10_000);
      expect(size, `${label} image size should stay lean`).toBeLessThanOrEqual(300_000);
    }

    // Bach manuscript on Listen must be a wide, legible landscape close-up
    const bachMeta = await sharp(join(PUBLIC_DIR, "wall-media", "listen-bach-canon.webp")).metadata();
    expect(bachMeta.width ?? 0).toBeGreaterThanOrEqual(1000);
    expect((bachMeta.width ?? 0) / (bachMeta.height ?? 1)).toBeGreaterThan(1.5);
  });

  it("uses clean English, valid embedded scripts, calm unhighlighted reading, large images with click-to-zoom, ResizeObserver auto-sizing, clean clues, and plain-English Listen Layer 2", () => {
    const shellCss = readFileSync(join(process.cwd(), "app", "kernel.module.css"), "utf8");
    expect(shellCss).toContain("max-width: 1200px;");
    expect(shellCss).not.toMatch(/\.sandboxFrame\s*\{[^}]*height:\s*580px/);

    for (const c of WALL_CARTRIDGES) {
      expect(c.tagline).not.toMatch(HAWAIIAN_RE);
      expect(c.srcDoc).not.toMatch(HAWAIIAN_RE);

      const scriptMatch = c.srcDoc.match(/<script>([\s\S]*?)<\/script>/);
      expect(scriptMatch, `${c.id} must have embedded script`).toBeTruthy();
      expect(() => new vm.Script(scriptMatch![1], { filename: `${c.id}.srcdoc.js` })).not.toThrow();

      // Exact phrases array passed in ReadableLine, auto-resize bridge wired, and ZERO yellow highlighting
      expect(c.srcDoc).toContain("phrases:");
      expect(c.srcDoc).toContain("cartridge:resize");
      expect(c.srcDoc).toContain("ResizeObserver");
      expect(c.srcDoc).not.toContain("#ffe58f");
      expect(c.srcDoc).not.toContain(".phrase.active");

      if (!c.unit) continue;
      // Large default image sizing (not 290px thumbnails), click-to-zoom toggle, and no redundant clue-below status banner
      expect(c.srcDoc).toContain("max-height: 520px;");
      expect(c.srcDoc).not.toContain("max-height: 290px;");
      expect(c.srcDoc).toContain("visual-zoom-btn");
      expect(c.srcDoc).not.toContain("check the clue below");
      expect(c.srcDoc).not.toContain("Here's a clue to look closer.");

      for (const layer of [...c.unit.layers, ...(c.unit.relatedUnit?.layers ?? [])]) {
        const joined = `${layer.phrases.join(" ")} ${layer.question}`;
        expect(joined).not.toMatch(HAWAIIAN_RE);
        const segmented = splitIntoPhrases(joined);
        expect(segmented.length, `${c.id} "${layer.title}" Read-Along phrase alignment`).toBe(layer.phrases.length + 1);
      }
    }

    // Listen Layer 2 uses plain English + audible clashing comparison without music-theory jargon
    const listenL2Text = `${INQUIRY_UNITS.listen.layers[1].phrases.join(" ")} ${INQUIRY_UNITS.listen.layers[1].question}`;
    expect(listenL2Text).not.toMatch(/\b(measure one|measure two|chord family)\b/i);
    expect(listenL2Text).toContain("Play a Clashing Tune");
    expect(WALL_CARTRIDGES.find((c) => c.id === "listen")?.srcDoc).toContain("Play a Clashing Tune");
  });

  it("injects only a validated single origin into iframe CSP img-src while keeping connect-src none locked", () => {
    const sample = WALL_CARTRIDGES[0].srcDoc;
    expect(sample).toContain(STRICT_CSP);

    const injected = injectMediaOriginCsp(sample, "https://quarktutor.org");
    expect(injected).toContain("img-src https://quarktutor.org data:;");
    expect(injected).toContain("connect-src 'none';");
    expect(injected).toContain("default-src 'none';");
    expect(injected).not.toContain("allow-same-origin");

    // Malformed, wildcard, or injection attempts stay locked to `img-src data:;`
    for (const bad of ["*", "https:", "https://quarktutor.org/path", "https://evil.test; connect-src *", ""]) {
      expect(injectMediaOriginCsp(sample, bad)).toContain("img-src data:;");
    }
  });

  it("matches natural human phrasings reliably across all 5 Inquiry tiles while still rejecting genuinely wrong answers", () => {
    const cases: { label: string; accepted: string[]; right: string[]; wrong: string[] }[] = [
      {
        label: "Look L1 (School of Athens perspective)",
        accepted: INQUIRY_UNITS.look.layers[0].accepted,
        right: [
          "To draw your eye straight to the center",
          "So you look at Plato and Aristotle first",
          "It guides your attention to the middle of the room",
        ],
        wrong: ["Because he ran out of blue paint", "To point at the floor corner"],
      },
      {
        label: "Look L2 (Scale and depth)",
        accepted: INQUIRY_UNITS.look.layers[1].accepted,
        right: [
          "Things farther away look smaller to our eyes",
          "To show distance and depth",
          "It makes the hallway look deep and 3D",
        ],
        wrong: ["The back arches were built tiny", "He forgot to measure them"],
      },
      {
        label: "Look Related (Great Wave framing)",
        accepted: INQUIRY_UNITS.look.relatedUnit!.layers[0].accepted,
        right: [
          "The contrast makes the wave look huge next to a mountain",
          "Mount Fuji looks tiny so the wave feels giant",
          "It uses scale to make the wave feel massive",
        ],
        wrong: ["Because the ocean is blue", "There are boats in the water"],
      },
      {
        label: "Wonder L1 (JWST origami hexagons)",
        accepted: INQUIRY_UNITS.wonder.layers[0].accepted,
        right: [
          "So it could fold up to fit inside the rocket",
          "One solid mirror was too wide for a rocket nose cone",
          "It folds like origami for launch",
        ],
        wrong: ["Because hexagons look fancy", "Glass breaks in sunlight"],
      },
      {
        label: "Wonder L2 (JWST gold coating)",
        accepted: INQUIRY_UNITS.wonder.layers[1].accepted,
        right: [
          "Gold reflects infrared light much better than silver",
          "Silver absorbs too much faint infrared",
          "To catch faint ancient starlight",
        ],
        wrong: ["Because gold is cheaper than aluminum", "Astronauts like shiny yellow"],
      },
      {
        label: "Listen L1 (Musical round)",
        accepted: INQUIRY_UNITS.listen.layers[0].accepted,
        right: [
          "The exact same melody starting a few beats later",
          "It repeats the same tune later",
          "The same song",
        ],
        wrong: ["A brand-new melody", "A totally different song"],
      },
      {
        label: "Listen L2 (Clashing tune vs. round)",
        accepted: INQUIRY_UNITS.listen.layers[1].accepted,
        right: [
          "The overlapping notes clash and sound bad",
          "They collide and turn sour",
          "The voices don't harmonize or work together",
          "It sounds messy and out of tune",
        ],
        wrong: ["It sounds smooth and peaceful", "The tempo gets faster"],
      },
      {
        label: "World L1 (Pont du Gard gravity slope)",
        accepted: INQUIRY_UNITS.world.layers[0].accepted,
        right: [
          "Water can't flow uphill on its own",
          "Gravity only pulls water downhill so it needed a gentle slope",
          "They had no pumps to lift water back up from the river",
        ],
        wrong: ["So carts could cross the highway", "To block boats from sailing"],
      },
      {
        label: "World L2 (Pont du Gard mortarless arches)",
        accepted: INQUIRY_UNITS.world.layers[1].accepted,
        right: [
          "The wedge-shaped stones press tightly against each other",
          "Gravity and compression lock the arch blocks together",
          "The heavy weight pushes the arch stones tight",
        ],
        wrong: ["Hidden iron bolts inside", "Tree roots wrapped around it"],
      },
      {
        label: "Story L1 (Crow and Pitcher)",
        accepted: INQUIRY_UNITS.story.layers[0].accepted,
        right: [
          "He dropped pebbles into the jar to make the water rise",
          "Using small stones patiently",
          "Clever thinking and displacement",
        ],
        wrong: ["He broke the clay jug open", "He flew away to a lake"],
      },
      {
        label: "Story L2 (Force vs patience)",
        accepted: INQUIRY_UNITS.story.layers[1].accepted,
        right: [
          "Two pebbles wouldn't raise the water high enough to reach",
          "Each pebble only moves it a tiny bit so it took many pebbles",
          "The water was still too low",
        ],
        wrong: ["Because two stones are too heavy to carry", "The pitcher tipped over"],
      },
    ];

    for (const c of cases) {
      for (const ans of c.right) {
        expect(judgeByWordRule(c.accepted, ans), `${c.label} should accept "${ans}"`).toBe("right");
      }
      for (const bad of c.wrong) {
        expect(judgeByWordRule(c.accepted, bad), `${c.label} should reject "${bad}"`).toBe("not_yet");
      }
    }
  });

  it("serves every speakable showcase line (42/42) from public/wall-audio/ with Content-Length, Accept-Ranges, 206 Range support, and X-Speech-Cache: HIT in production at $0 cost", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS", "");
    vi.stubEnv("GOOGLE_CREDENTIALS_JSON", "");

    const speakable = collectWallSpeakableLines();
    expect(speakable).toHaveLength(42);

    for (const item of speakable) {
      const hash = speechCacheKey(TUTOR_VOICE, item.text, false);
      const mp3Path = join(WALL_AUDIO_DIR, `${hash}.mp3`);
      expect(existsSync(mp3Path), `Missing pre-baked MP3 for ${item.label}: ${mp3Path}`).toBe(true);
      const raw = readFileSync(mp3Path);
      expect(raw.byteLength, `MP3 too small for ${item.label}`).toBeGreaterThan(1_000);

      // Default request (ipa=1) AND explicit ipa=0 must both hit the exact same static MP3 at $0 in production
      for (const ipaParam of ["1", "0"]) {
        const req = new NextRequest(
          `https://quarktutor.org/api/speech/say?text=${encodeURIComponent(item.text)}&ipa=${ipaParam}`,
        );
        const res = await sayGet(req);
        expect(res.status, `${item.label} (ipa=${ipaParam}) status`).toBe(200);
        expect(res.headers.get("Content-Type")).toBe("audio/mpeg");
        expect(res.headers.get("Content-Length")).toBe(String(raw.byteLength));
        expect(res.headers.get("Accept-Ranges")).toBe("bytes");
        expect(res.headers.get("X-Speech-Cache")).toBe("HIT");
      }
    }

    // Verify HTTP 206 Partial Content byte-range responses (required by Chrome/Safari for finite audio.duration & seeking)
    const sampleLine = speakable[0];
    const sampleHash = speechCacheKey(TUTOR_VOICE, sampleLine.text, false);
    const sampleRaw = readFileSync(join(WALL_AUDIO_DIR, `${sampleHash}.mp3`));

    const rangeReq = new NextRequest(
      `https://quarktutor.org/api/speech/say?text=${encodeURIComponent(sampleLine.text)}&ipa=1`,
      { headers: { Range: "bytes=0-1023" } },
    );
    const rangeRes = await sayGet(rangeReq);
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get("Content-Length")).toBe("1024");
    expect(rangeRes.headers.get("Content-Range")).toBe(`bytes 0-1023/${sampleRaw.byteLength}`);
    expect(rangeRes.headers.get("Accept-Ranges")).toBe("bytes");
    expect(rangeRes.headers.get("X-Speech-Cache")).toBe("HIT");
    const sliceBytes = new Uint8Array(await rangeRes.arrayBuffer());
    expect(Buffer.compare(sliceBytes, sampleRaw.subarray(0, 1024))).toBe(0);

    // Out-of-bounds range returns 416
    const badRangeReq = new NextRequest(
      `https://quarktutor.org/api/speech/say?text=${encodeURIComponent(sampleLine.text)}&ipa=1`,
      { headers: { Range: `bytes=${sampleRaw.byteLength + 100}-` } },
    );
    const badRangeRes = await sayGet(badRangeReq);
    expect(badRangeRes.status).toBe(416);
    expect(badRangeRes.headers.get("Content-Range")).toBe(`bytes */${sampleRaw.byteLength}`);
  });
});

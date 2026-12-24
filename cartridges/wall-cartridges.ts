// Wonder Wall Sandboxed Cartridge Suite: Look · Wonder · Listen · World · Story + Boat
// Implements docs/05-wonder-wall-cartridges.md inside `<iframe sandbox="allow-scripts">` (CSP: connect-src 'none').
// - Layer 1 is a self-contained Doorway Beat (zero dictation forcing deeper layers).
// - Voluntary "Go Deeper" steps through variable-length `layers[]` and logs `{ layer_reached, chose_deeper }` telemetry.
// - Related-unit links let curious learners branch into a closely related Commons unit.
// - Same-origin public-domain artwork/photography loads strictly via `mediaOrigin` injected into CSP `img-src`.
// - A paired screen's unit comes from the Commons (`curriculum_units`) in `kernel:boot`'s `assignment`; with no
//   assignment (the public preview) a tile shows the showcase unit built into it. Boat takes its goods from `settings`.
// - Each of the answer judge's five verdicts (right, close, hint, not_yet, not_a_guess) has its own line written here
//   in advance, in effort words only. Nothing a model writes is ever shown, and a reply to a clue uses up no clue.

import { normalizeMediaOrigin } from "../kernel/bridge/protocol";

export type CartridgeMedia = {
  src: string; // A relative `/wall-media/...` path resolved against Kernel's `mediaOrigin`, or an inline `data:image/svg+xml` diagram
  alt: string;
  caption: string;
  source: string;
  license: string;
};

export type InquiryLayer = {
  title: string;
  phrases: string[];
  question: string;
  accepted: string[];
  rubric?: string; // What counts as right, for the live judge. The $0 word rule reads `accepted` alone.
  hints: string[];
  handoff: string;
};

export type InquiryUnit = {
  unitId: string;
  subjectKey: string;
  tagline?: string; // The line under the tile's word on a paired screen's wall
  skillKeys: string[];
  layers: InquiryLayer[];
  // A shorter Layer 1 opening, shown in place of its `phrases` when the Kernel lowers the doorstep
  // of a tile the child has been skipping. The question stays the same.
  doorstepPhrases?: string[];
  media?: CartridgeMedia;
  audioMotif?: "fifth" | "round";
  vocabNotes?: { word: string; note: string }[];
  relatedUnit?: {
    unitId: string;
    label: string;
    // What the branch is about, so a family's blackballs reach it too. A Commons branch without
    // these is taken out before a child sees the unit (kernel/planner/governance.ts).
    subjectKey?: string;
    subjectTags?: string[];
    domains?: string[];
    media?: CartridgeMedia;
    layers: InquiryLayer[];
  };
};

// Why a payload cannot be taught as an Inquiry unit, or null when it can. The server asks this of a
// unit from the Commons before it is booted, and the seed before it is saved. Media must be one of
// the site's own images or an inline SVG diagram: a Cartridge can load nothing else.
export function inquiryUnitProblem(payload: unknown): string | null {
  const unit = payload as Partial<InquiryUnit> | null | undefined;
  const text = (value: unknown) => typeof value === "string" && value.trim().length > 0;
  const texts = (value: unknown, least = 1) => Array.isArray(value) && value.length >= least && value.every(text);
  if (typeof unit !== "object" || unit === null || Array.isArray(unit)) return "the payload is not an object";
  if (!text(unit.unitId)) return "unitId is missing";
  if (!text(unit.subjectKey)) return "subjectKey is missing";
  if (!texts(unit.skillKeys, 0)) return "skillKeys must be a list of keys";
  if (unit.doorstepPhrases !== undefined && !texts(unit.doorstepPhrases)) return "doorstepPhrases must be a list of sentences";
  if (unit.vocabNotes !== undefined && !(Array.isArray(unit.vocabNotes) && unit.vocabNotes.every((v) => v && text(v.word) && text(v.note)))) {
    return "vocabNotes must each have a word and a note";
  }
  for (const [where, part] of [["", unit], ["relatedUnit ", unit.relatedUnit]] as const) {
    if (part === undefined) continue;
    if (!Array.isArray(part.layers) || part.layers.length === 0) return `${where}layers are missing`;
    for (const [i, layer] of part.layers.entries()) {
      const whole = layer && text(layer.title) && texts(layer.phrases) && text(layer.question) && texts(layer.accepted) && texts(layer.hints) && text(layer.handoff);
      if (!whole || (layer.rubric !== undefined && !text(layer.rubric))) return `${where}layer ${i + 1} is not complete`;
    }
    const src = part.media?.src;
    if (part.media !== undefined && !(typeof src === "string" && (/^\/wall-media\/[a-z0-9-]+\.(webp|jpg|jpeg|png)$/.test(src) || src.startsWith("data:image/svg+xml")))) {
      return `${where}media is not one of the site's images or an inline diagram`;
    }
  }
  return null;
}

export type WallCartridgeSpec = {
  id: "look" | "wonder" | "listen" | "world" | "story" | "boat";
  word: string;
  tagline: string;
  skillKeys: string[];
  unit?: InquiryUnit;
  srcDoc: string;
};

export type WallSpeakableLine = {
  cartridgeId: WallCartridgeSpec["id"];
  lineId: string;
  label: string;
  text: string;
};

export const BOAT_GOODS = [
  { id: "timber", name: "Cedar Timber", price: 3, maxCrates: 6 },
  { id: "rope", name: "Woven Rope", price: 4, maxCrates: 5 },
] as const;

// Every good Boat can stock, by id. A family's settings choose from these by id and set a price, so
// a trade prompt is always made of words Boat already knows (kernel/speech/allowlist.ts).
export const BOAT_SHELF: Readonly<Record<string, string>> = {
  timber: "Cedar Timber",
  rope: "Woven Rope",
  jars: "Clay Jars",
  salt: "Sea Salt",
};
export const BOAT_LIMITS = { min: 2, max: 12, goods: 4, defaultCrates: 6 } as const;
export type BoatGood = { id: string; name: string; price: number; maxCrates: number };

// The goods a boot's settings ask for, or the default 3s and 4s. An entry Boat cannot stock is left
// out. The Cartridge reads its settings by the same rules (readGoods in BOAT_SRCDOC).
export function boatGoodsFrom(settings: unknown): BoatGood[] {
  const asked = (settings as { goods?: unknown } | null | undefined)?.goods;
  const whole = (value: unknown): value is number =>
    Number.isInteger(value) && (value as number) >= BOAT_LIMITS.min && (value as number) <= BOAT_LIMITS.max;
  const goods: BoatGood[] = [];
  for (const item of Array.isArray(asked) ? (asked as Array<Partial<BoatGood> | null>) : []) {
    const id = item?.id;
    if (typeof id !== "string" || !Object.hasOwn(BOAT_SHELF, id) || !whole(item?.price)) continue;
    if (goods.length >= BOAT_LIMITS.goods || goods.some((good) => good.id === id)) continue;
    goods.push({ id, name: BOAT_SHELF[id], price: item.price, maxCrates: whole(item.maxCrates) ? item.maxCrates : BOAT_LIMITS.defaultCrates });
  }
  return goods.length > 0 ? goods : BOAT_GOODS.map((good) => ({ ...good }));
}

// "Harbor Market (3s & 4s)"
export function boatTagline(settings: unknown): string {
  const tables = [...new Set(boatGoodsFrom(settings).map((good) => good.price))].sort((a, b) => a - b);
  return `Harbor Market (${tables.map((table) => `${table}s`).join(" & ")})`;
}

export function formatBoatTradePrompt(goodName: string, crates: number, price: number): string {
  return `Buy ${crates} crates of ${goodName} at $${price} each. Tell the trader what you owe.`;
}

export const STRICT_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none';";

// Locks sandboxed iframe image loading strictly to Quark's own origin plus `data:`.
// Never relaxes `sandbox="allow-scripts"` or `connect-src 'none'`, and never permits wildcards or external hosts.
export function injectMediaOriginCsp(srcDoc: string, mediaOrigin: string | undefined | null): string {
  const safeOrigin = normalizeMediaOrigin(mediaOrigin);
  if (!safeOrigin) return srcDoc;
  return srcDoc.replace("img-src data:;", `img-src ${safeOrigin} data:;`);
}

const BASE_CSS = `
  * { box-sizing: border-box; }
  html, body {
    overflow: hidden;
  }
  body {
    margin: 0;
    padding: 14px;
    font-family: Georgia, "Iowan Old Style", Charter, serif;
    background: #faf7f0;
    color: #1e2420;
    line-height: 1.65;
  }
  .card {
    background: #ffffff;
    border: 1px solid #dfd8c8;
    border-radius: 14px;
    padding: 18px 20px 20px 20px;
    box-shadow: 0 2px 8px rgba(31, 36, 33, 0.05);
  }
  .eyebrow {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #5c665f;
    margin-bottom: 6px;
  }
  h2 { margin: 0 0 12px 0; font-size: 24px; color: #162019; }
  .visual-box {
    margin: 8px 0 14px 0;
    padding: 6px 6px 8px 6px;
    background: #f5f1e6;
    border: 1px solid #dfd7c5;
    border-radius: 10px;
    text-align: center;
  }
  .visual-box.zoomed {
    background: #ece5d5;
    border-color: #b7ad96;
  }
  .visual-figure {
    margin: 0;
  }
  .visual-zoom-btn {
    display: block;
    width: 100%;
    padding: 0;
    margin: 0;
    border: none;
    background: transparent;
    cursor: zoom-in;
  }
  .visual-box.zoomed .visual-zoom-btn {
    cursor: zoom-out;
  }
  .visual-img {
    display: block;
    margin: 0 auto;
    max-width: 100%;
    max-height: 520px;
    width: auto;
    height: auto;
    border-radius: 6px;
    object-fit: contain;
    background: #ede7d8;
  }
  @media (max-width: 720px) {
    .visual-img {
      max-height: 360px;
    }
  }
  .visual-box.zoomed .visual-img {
    max-height: none;
    width: 100%;
  }
  .visual-caption {
    margin-top: 8px;
    padding: 0 6px;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 12px;
    line-height: 1.4;
    color: #556058;
  }
  .zoom-hint {
    color: #1f4f3b;
    font-weight: 600;
  }
  .audio-bar {
    margin: 0 0 14px 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .question-box {
    margin-top: 14px;
    padding: 13px 16px;
    background: #f2efe6;
    border-left: 4px solid #2d6a4f;
    border-radius: 8px;
    font-weight: 600;
  }
  .clue {
    margin-top: 10px;
    padding: 11px 14px;
    background: #eef5f0;
    border-radius: 8px;
    font-size: 15px;
  }
  .choice-row {
    margin-top: 14px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .action-btn {
    font-family: system-ui, -apple-system, sans-serif;
    padding: 10px 16px;
    border-radius: 10px;
    border: 2px solid #1f4f3b;
    background: #1f4f3b;
    color: #ffffff;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
  }
  .action-btn.secondary {
    background: #fffdf8;
    color: #1f4f3b;
  }
  .vocab-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
    font-family: system-ui, sans-serif;
    font-size: 13px;
  }
  .vocab-chip {
    padding: 4px 10px;
    border-radius: 999px;
    background: #efeadd;
    border: 1px solid #d5ccb8;
    cursor: pointer;
  }
`;

function buildInquirySrcDoc(word: string, cartridgeId: string, unit: InquiryUnit): string {
  const unitJson = JSON.stringify(unit).replace(/<\//g, "<\\/");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="${STRICT_CSP}" />
  <style>${BASE_CSS}</style>
</head>
<body>
  <div class="card">
    <h2 id="title"></h2>
    <div id="visual-slot"></div>
    <div id="audio-slot"></div>
    <p id="body-text"></p>
    <div id="vocab-slot"></div>
    <div class="question-box" id="question-text"></div>
    <div id="clues"></div>
    <div id="status-msg" class="clue" style="display:none;"></div>
    <div id="deeper-choices" class="choice-row" style="display:none;"></div>
  </div>
  <script>
    // The showcase unit, shown when the Kernel assigns none.
    const BUILT_IN = ${unitJson};
    const CARTRIDGE_ID = ${JSON.stringify(cartridgeId)};
    const WORD_LABEL = ${JSON.stringify(word)};

    let revision = 0;
    let booted = false;
    let mediaOrigin = "";
    let renderedMediaKey = "";
    let renderedAudioKey = "";
    let mediaZoomed = false;
    let lastReportedHeight = 0;
    let unit = BUILT_IN;
    let doorstepLowered = false;
    let state = freshState();
    let openedAt = Date.now();
    let pendingGuess = "";
    let pendingMode = "talk";
    let pendingJudgeId = "";
    let pendingElapsed = 0;
    let synthCtx = null;

    function freshState() {
      return { unitId: unit.unitId, inRelated: false, layerIndex: 0, hintsShown: 0, layerCleared: false, branchedCount: 0 };
    }

    // An assigned unit, or null when the assignment does not carry one this card can teach.
    function readUnit(assigned) {
      const text = (v) => typeof v === "string" && v.length > 0;
      const texts = (v) => Array.isArray(v) && v.every((item) => typeof item === "string");
      const teachable = (layers) => Array.isArray(layers) && layers.length > 0 && layers.every((l) =>
        l && text(l.title) && texts(l.phrases) && l.phrases.length > 0 && text(l.question) && texts(l.accepted) && texts(l.hints) && text(l.handoff));
      if (!assigned || typeof assigned !== "object" || !text(assigned.unitId) || !teachable(assigned.layers)) return null;
      return {
        ...assigned,
        skillKeys: texts(assigned.skillKeys) ? assigned.skillKeys : [],
        relatedUnit: assigned.relatedUnit && teachable(assigned.relatedUnit.layers) ? assigned.relatedUnit : undefined
      };
    }

    // Pick up a saved card where the child left it. A save from another unit starts afresh; a save
    // from before cards carried a unitId belongs to the built-in one.
    function resume(saved) {
      if (!saved || typeof saved.layerIndex !== "number") return freshState();
      const savedUnitId = typeof saved.unitId === "string" ? saved.unitId : BUILT_IN.unitId;
      if (savedUnitId !== unit.unitId || (saved.inRelated && !unit.relatedUnit)) return freshState();
      const next = { ...freshState(), ...saved, unitId: unit.unitId };
      const layers = next.inRelated ? unit.relatedUnit.layers : unit.layers;
      if (!layers[next.layerIndex]) return freshState();
      next.hintsShown = Math.min(Math.max(0, Number(next.hintsShown) || 0), layers[next.layerIndex].hints.length);
      return next;
    }

    function activeLayers() {
      return state.inRelated && unit.relatedUnit ? unit.relatedUnit.layers : unit.layers;
    }

    function activeMedia() {
      return state.inRelated && unit.relatedUnit ? unit.relatedUnit.media : unit.media;
    }

    // The sentences on the card: Layer 1's shorter opening when the doorstep is lowered, if it has one.
    function activePhrases() {
      const short = unit.doorstepPhrases;
      const lowered = doorstepLowered && !state.inRelated && state.layerIndex === 0 && Array.isArray(short) && short.length > 0;
      return lowered ? short : activeLayers()[state.layerIndex].phrases;
    }

    function playWebAudioMotif(kind) {
      synthCtx = synthCtx || new (window.AudioContext || window.webkitAudioContext)();
      synthCtx.resume();
      const now = synthCtx.currentTime;
      const notes = kind === "fifth"
        ? [
            { f: 392.0, t: 0.0, d: 0.18 },
            { f: 392.0, t: 0.22, d: 0.18 },
            { f: 392.0, t: 0.44, d: 0.18 },
            { f: 311.13, t: 0.68, d: 0.75 }
          ]
        : kind === "clash"
          ? [
              // Ordinary diatonic melody (E-G-A-F-F-B-E-G-C) overlapped 0.9s later with itself:
              // Voice 1 starts cleanly alone, then collides in harsh minor/major seconds once Voice 2 joins in!
              { f: 329.63, t: 0.0, d: 0.26 }, { f: 392.0, t: 0.3, d: 0.26 }, { f: 440.0, t: 0.6, d: 0.26 },
              { f: 349.23, t: 0.9, d: 0.26 }, { f: 349.23, t: 1.2, d: 0.26 }, { f: 493.88, t: 1.5, d: 0.26 },
              { f: 329.63, t: 1.8, d: 0.26 }, { f: 392.0, t: 2.1, d: 0.26 }, { f: 523.25, t: 2.4, d: 0.48 },
              // Second voice entering 0.9s later with the exact same tune:
              { f: 329.63, t: 0.9, d: 0.26 }, { f: 392.0, t: 1.2, d: 0.26 }, { f: 440.0, t: 1.5, d: 0.26 },
              { f: 349.23, t: 1.8, d: 0.26 }, { f: 349.23, t: 2.1, d: 0.26 }, { f: 493.88, t: 2.4, d: 0.48 }
            ]
          : [
              // Two-voice canon ("round"): Voice 1 starts at 0s, Voice 2 enters 0.9s later with the exact same melody!
              { f: 261.63, t: 0.0, d: 0.26 }, { f: 293.66, t: 0.3, d: 0.26 }, { f: 329.63, t: 0.6, d: 0.26 }, { f: 261.63, t: 0.9, d: 0.26 },
              { f: 329.63, t: 1.2, d: 0.26 }, { f: 349.23, t: 1.5, d: 0.26 }, { f: 392.0, t: 1.8, d: 0.5 },
              // Second voice entering late on C4-D4-E4-C4:
              { f: 261.63, t: 0.9, d: 0.26 }, { f: 293.66, t: 1.2, d: 0.26 }, { f: 329.63, t: 1.5, d: 0.26 }, { f: 261.63, t: 1.8, d: 0.45 }
            ];
      notes.forEach((n) => {
        const osc = synthCtx.createOscillator();
        const gain = synthCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(n.f, now + n.t);
        gain.gain.setValueAtTime(0.001, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.22, now + n.t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(synthCtx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      });
    }

    function currentLines() {
      const layers = activeLayers();
      const L = layers[state.layerIndex];
      const lines = [
        {
          id: "card.read",
          label: WORD_LABEL + " (Layer " + (state.layerIndex + 1) + ")",
          text: activePhrases().join(" ") + " " + L.question,
          phrases: [...activePhrases(), L.question]
        }
      ];
      for (let i = 0; i < state.hintsShown; i++) {
        lines.push({ id: "card.hint." + i, label: "Clue " + (i + 1), text: L.hints[i], phrases: [L.hints[i]] });
      }
      return lines;
    }

    function reportHeight() {
      const card = document.querySelector(".card");
      if (!card) return;
      const h = Math.ceil(card.getBoundingClientRect().height + 28);
      if (h > 0 && Math.abs(h - lastReportedHeight) >= 2) {
        lastReportedHeight = h;
        window.parent.postMessage({ type: "cartridge:resize", payload: { height: h } }, "*");
      }
    }

    function applyZoomUi() {
      const box = document.getElementById("visual-box");
      const btn = document.getElementById("visual-zoom-btn");
      const hint = document.getElementById("visual-zoom-hint");
      if (!box || !btn || !hint) return;
      box.className = "visual-box" + (mediaZoomed ? " zoomed" : "");
      btn.setAttribute("aria-expanded", mediaZoomed ? "true" : "false");
      btn.setAttribute("aria-label", mediaZoomed ? "Shrink image back to card height" : "Zoom in on image");
      hint.textContent = mediaZoomed ? "Click image to shrink" : "Click image to zoom";
      requestAnimationFrame(reportHeight);
    }

    function renderMediaIfChanged() {
      const vSlot = document.getElementById("visual-slot");
      const media = activeMedia();
      const src = media && typeof media.src === "string" ? media.src : "";
      const isDiagram = src.startsWith("data:image/svg+xml");
      const canLoad = isDiagram || Boolean(mediaOrigin && src.startsWith("/wall-media/"));
      const nextKey = !canLoad ? "" : isDiagram ? src : mediaOrigin + src;
      if (nextKey === renderedMediaKey) return;
      renderedMediaKey = nextKey;
      mediaZoomed = false;
      vSlot.innerHTML = "";
      if (!canLoad || !media) return;

      const box = document.createElement("div");
      box.id = "visual-box";
      box.className = "visual-box";
      const figure = document.createElement("figure");
      figure.className = "visual-figure";

      const zoomBtn = document.createElement("button");
      zoomBtn.id = "visual-zoom-btn";
      zoomBtn.type = "button";
      zoomBtn.className = "visual-zoom-btn";
      zoomBtn.setAttribute("aria-expanded", "false");
      zoomBtn.setAttribute("aria-label", "Zoom in on image");
      zoomBtn.onclick = () => {
        mediaZoomed = !mediaZoomed;
        applyZoomUi();
      };

      const img = document.createElement("img");
      img.className = "visual-img";
      img.src = nextKey;
      img.alt = media.alt;
      img.referrerPolicy = "no-referrer";
      img.decoding = "async";
      img.onload = () => reportHeight();
      zoomBtn.appendChild(img);

      const cap = document.createElement("figcaption");
      cap.className = "visual-caption";
      cap.appendChild(document.createTextNode(media.caption + " — " + media.source + " (" + media.license + ") · "));
      const hint = document.createElement("span");
      hint.id = "visual-zoom-hint";
      hint.className = "zoom-hint";
      hint.textContent = "Click image to zoom";
      cap.appendChild(hint);

      figure.appendChild(zoomBtn);
      figure.appendChild(cap);
      box.appendChild(figure);
      vSlot.appendChild(box);
    }

    function renderAudioIfChanged() {
      const aSlot = document.getElementById("audio-slot");
      const motif = !state.inRelated && (unit.audioMotif === "fifth" || unit.audioMotif === "round") ? unit.audioMotif : "";
      const showClash = motif === "round" && state.layerIndex >= 1;
      const nextKey = motif ? motif + (showClash ? ":clash" : "") : "";
      if (nextKey === renderedAudioKey) return;
      renderedAudioKey = nextKey;
      aSlot.innerHTML = "";
      if (!nextKey) return;

      const bar = document.createElement("div");
      bar.className = "audio-bar";

      const btn = document.createElement("button");
      btn.className = "action-btn secondary";
      btn.type = "button";
      btn.id = "play-motif-btn";
      btn.textContent = motif === "fifth" ? "Play Four-Note Motif" : "Play Two-Voice Round";
      btn.onclick = () => playWebAudioMotif(motif);
      bar.appendChild(btn);

      if (showClash) {
        const clashBtn = document.createElement("button");
        clashBtn.className = "action-btn secondary";
        clashBtn.type = "button";
        clashBtn.id = "play-clash-btn";
        clashBtn.textContent = "Play a Clashing Tune";
        clashBtn.onclick = () => playWebAudioMotif("clash");
        bar.appendChild(clashBtn);
      }

      aSlot.appendChild(bar);
    }

    function render() {
      const layers = activeLayers();
      const L = layers[state.layerIndex];
      document.getElementById("title").textContent = L.title;

      renderMediaIfChanged();
      renderAudioIfChanged();

      const bodyEl = document.getElementById("body-text");
      bodyEl.textContent = activePhrases().join(" ");

      const vocabEl = document.getElementById("vocab-slot");
      vocabEl.innerHTML = "";
      if (!state.inRelated && Array.isArray(unit.vocabNotes) && unit.vocabNotes.length > 0) {
        const bar = document.createElement("div");
        bar.className = "vocab-bar";
        unit.vocabNotes.forEach((item) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "vocab-chip";
          chip.textContent = item.word;
          chip.onclick = () => showStatus(item.word + ": " + item.note);
          bar.appendChild(chip);
        });
        vocabEl.appendChild(bar);
      }

      const qEl = document.getElementById("question-text");
      qEl.className = "question-box";
      qEl.textContent = L.question;

      const cluesEl = document.getElementById("clues");
      cluesEl.innerHTML = "";
      for (let i = 0; i < state.hintsShown; i++) {
        const div = document.createElement("div");
        div.className = "clue";
        div.textContent = "Clue " + (i + 1) + ": " + L.hints[i];
        cluesEl.appendChild(div);
      }

      const deeperEl = document.getElementById("deeper-choices");
      deeperEl.innerHTML = "";
      if (state.layerCleared) {
        deeperEl.style.display = "flex";
        if (state.layerIndex + 1 < layers.length) {
          const nextBtn = document.createElement("button");
          nextBtn.type = "button";
          nextBtn.className = "action-btn";
          nextBtn.textContent = "Go deeper";
          nextBtn.onclick = () => chooseDeeper(false);
          deeperEl.appendChild(nextBtn);
        } else if (!state.inRelated && unit.relatedUnit) {
          const relBtn = document.createElement("button");
          relBtn.type = "button";
          relBtn.className = "action-btn";
          relBtn.textContent = "More like this: " + unit.relatedUnit.label;
          relBtn.onclick = () => chooseDeeper(true);
          deeperEl.appendChild(relBtn);
        }
        const doneBtn = document.createElement("button");
        doneBtn.type = "button";
        doneBtn.className = "action-btn secondary";
        doneBtn.textContent = "Back to wall";
        doneBtn.onclick = () => {
          window.parent.postMessage({
            type: "cartridge:completeTile",
            payload: { reason: "done_today", handoffLine: L.handoff }
          }, "*");
        };
        deeperEl.appendChild(doneBtn);
      } else {
        deeperEl.style.display = "none";
      }
      requestAnimationFrame(reportHeight);
    }

    function chooseDeeper(branchToRelated) {
      const layers = activeLayers();
      if (branchToRelated && unit.relatedUnit) {
        state = { unitId: unit.unitId, inRelated: true, layerIndex: 0, hintsShown: 0, layerCleared: false, branchedCount: state.branchedCount + 1 };
      } else {
        state = { ...state, layerIndex: state.layerIndex + 1, hintsShown: 0, layerCleared: false };
      }
      hideStatus();
      pendingJudgeId = "";
      openedAt = Date.now();
      window.parent.postMessage({
        type: "cartridge:commitTurn",
        payload: {
          requestId: "deep-" + Date.now(),
          expectedRevision: revision,
          nextState: state,
          event: {
            skillKeys: unit.skillKeys,
            mode: "explore",
            outcome: "info",
            hintsUsed: 0,
            durationMs: 0,
            inputMode: "tap",
            parentSummary: branchToRelated
              ? "Chose related topic '" + unit.relatedUnit.label + "' in " + WORD_LABEL + "."
              : "Chose Go Deeper to Layer " + (state.layerIndex + 1) + " in " + WORD_LABEL + ".",
            telemetry: {
              layer_reached: state.layerIndex + 1,
              layers_available: layers.length,
              chose_deeper: true,
              branched_related: Boolean(branchToRelated)
            }
          }
        }
      }, "*");
      syncToKernel(false);
    }

    function syncToKernel(isBoot) {
      render();
      window.parent.postMessage({
        type: isBoot ? "cartridge:ready" : "cartridge:updateLines",
        payload: {
          title: activeLayers()[state.layerIndex].title,
          readableLines: currentLines(),
          primaryLineId: "card.read",
          inputConfig: {
            enabled: !state.layerCleared,
            placeholder: state.layerCleared ? "Tap 'Go deeper' or 'Back to Wall' above..." : "Hold Talk to speak, or type your guess...",
            submitLabel: "That's my answer"
          }
        }
      }, "*");
    }

    function showStatus(text) {
      const s = document.getElementById("status-msg");
      s.style.display = "block";
      s.textContent = text;
      requestAnimationFrame(reportHeight);
    }

    function hideStatus() {
      const s = document.getElementById("status-msg");
      s.style.display = "none";
      s.textContent = "";
      requestAnimationFrame(reportHeight);
    }

    window.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && mediaZoomed) {
        mediaZoomed = false;
        applyZoomUi();
      }
    });

    window.addEventListener("message", (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg.type !== "string") return;

      if (msg.type === "kernel:boot") {
        booted = true;
        lastReportedHeight = 0;
        pendingJudgeId = "";
        revision = msg.payload.revision || 0;
        if (typeof msg.payload.mediaOrigin === "string") {
          mediaOrigin = msg.payload.mediaOrigin;
        }
        unit = readUnit(msg.payload.assignment) || BUILT_IN;
        doorstepLowered = unit !== BUILT_IN && msg.payload.assignment.lowerDoorstep === true;
        state = resume(msg.payload.state);
        hideStatus();
        openedAt = Date.now();
        syncToKernel(true);
      }

      if (msg.type === "kernel:readProgress") {
        // Keep printed page completely still and calm while Sulafat reads aloud.
        return;
      }

      // One answer is judged at a time: a second answer sent while the first is still with the judge is ignored.
      if (msg.type === "kernel:childInput" && !state.layerCleared && !pendingJudgeId) {
        pendingGuess = msg.payload.text;
        pendingMode = msg.payload.inputMode || "talk";
        // How long the child took: from the question (or the last clue) being shown to this answer.
        // The time the judge then takes is the judge's, not the child's.
        pendingElapsed = Date.now() - openedAt;
        const L = activeLayers()[state.layerIndex];
        const judgeId = "j-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
        pendingJudgeId = judgeId;
        setTimeout(() => { if (pendingJudgeId === judgeId) pendingJudgeId = ""; }, 15000);
        window.parent.postMessage({
          type: "cartridge:judge",
          payload: {
            requestId: judgeId,
            prompt: L.question,
            acceptedAnswers: L.accepted,
            childAnswer: pendingGuess,
            hintsShown: L.hints.slice(0, state.hintsShown),
            cardText: activePhrases().join(" "),
            ...(typeof L.rubric === "string" && L.rubric ? { rubric: L.rubric } : {})
          }
        }, "*");
      }

      if (msg.type === "kernel:judgeResult") {
        if (!pendingJudgeId || msg.payload.requestId !== pendingJudgeId) return;
        pendingJudgeId = "";
        const layers = activeLayers();
        const L = layers[state.layerIndex];
        // An answer to a clue only counts as one while a clue is showing.
        const v = msg.payload.verdict === "hint" && state.hintsShown === 0 ? "not_yet" : msg.payload.verdict;
        const elapsed = pendingElapsed;
        openedAt = Date.now();

        if (v === "not_a_guess") {
          showStatus("Have a guess first. Any honest try is fine.");
          return;
        }

        let outcome = "miss";
        let summary = "";

        if (v === "right") {
          outcome = "right";
          state = { ...state, layerCleared: true };
          summary = WORD_LABEL + " (" + L.title + "): answered Layer " + (state.layerIndex + 1) + " right.";
          showStatus("That's it! You can move on cleanly, or go deeper below if you're curious.");
        } else if (v === "hint") {
          // Thinking on the way: the clue is kept, no new clue is used, and the question is asked again.
          outcome = "hint";
          summary = WORD_LABEL + " (" + L.title + "): answered clue " + state.hintsShown + " on the way to the question.";
          showStatus("Good thinking. Now, the question: " + L.question);
        } else if (state.hintsShown < L.hints.length) {
          outcome = v === "close" ? "close" : "miss";
          state = { ...state, hintsShown: state.hintsShown + 1 };
          summary = WORD_LABEL + " (" + L.title + "): " + (v === "close" ? "close, " : "") + "opened clue " + state.hintsShown + ".";
          if (v === "close") showStatus("You're close.");
          else hideStatus();
        } else {
          outcome = "handoff";
          state = { ...state, layerCleared: true };
          summary = WORD_LABEL + " (" + L.title + "): handed off to parent.";
          showStatus("This one is for a person: " + L.handoff);
        }

        window.parent.postMessage({
          type: "cartridge:commitTurn",
          payload: {
            requestId: "c-" + Date.now(),
            expectedRevision: revision,
            nextState: state,
            event: {
              skillKeys: unit.skillKeys,
              mode: "explore",
              outcome,
              hintsUsed: state.hintsShown,
              durationMs: elapsed,
              inputMode: pendingMode,
              childInput: pendingGuess,
              parentSummary: summary,
              telemetry: {
                layer_reached: state.layerIndex + 1,
                layers_available: layers.length,
                chose_deeper: state.layerIndex > 0,
                branched_related: state.inRelated
              }
            }
          }
        }, "*");
        syncToKernel(false);
      }

      if (msg.type === "kernel:commitAck" && msg.payload.ok) {
        revision = msg.payload.revision;
      }
    });

    render();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => reportHeight());
      const cardEl = document.querySelector(".card");
      if (cardEl) ro.observe(cardEl);
    }
    window.addEventListener("resize", reportHeight);
    function announceHello() {
      if (!booted) window.parent.postMessage({ type: "cartridge:hello", payload: {} }, "*");
    }
    announceHello();
    const helloTimer = setInterval(() => {
      if (booted) clearInterval(helloTimer);
      else announceHello();
    }, 150);
  </script>
</body>
</html>`;
}

export const INQUIRY_UNITS: Record<"look" | "wonder" | "listen" | "world" | "story", InquiryUnit> = {
  look: {
    unitId: "look-school-of-athens",
    subjectKey: "art.linear-perspective",
    skillKeys: ["art.visual.perspective"],
    media: {
      src: "/wall-media/look-school-of-athens.webp",
      alt: "Raphael's fresco The School of Athens showing classical thinkers gathered beneath tall vaulted stone arches converging between Plato and Aristotle",
      caption: "Raphael, The School of Athens (1509–1511)",
      source: "Apostolic Palace, Vatican · Wikimedia Commons",
      license: "Public Domain",
    },
    layers: [
      {
        title: "The School of Athens: Linear Perspective",
        phrases: [
          "Raphael painted more than fifty ancient thinkers inside one vast stone hall on a completely flat plaster wall.",
          "Trace the ceiling arches, the floor tiles, and the wall ledges with your eyes: every straight line tilts inward toward a single hidden spot right between the two figures walking in the center, Plato and Aristotle.",
          "Painters call this geometry linear perspective.",
        ],
        question:
          "Why did Raphael aim every straight line in the building toward the space between Plato and Aristotle instead of toward a corner of the wall?",
        accepted: [
          "plato",
          "aristotle",
          "center",
          "middle",
          "focal point",
          "focus",
          "draw eye",
          "pull eye",
          "guide eye",
          "lead eye",
          "attention",
          "look first",
          "main subject",
          "important",
          "stand out",
          "two men",
          "two figures",
        ],
        rubric:
          "Right: the lines pull the eye to Plato and Aristotle, or make them the center of attention. Saying they are the most important people there, so you look at them first, counts. Only describing them ('two guys in robes') does not say why, so it is not_yet.",
        hints: [
          "Follow the lines of the stone ceiling arches inward and notice who stands directly where those lines meet.",
          "In a room crowded with fifty thinkers, how does aiming every building line at two figures guide where you look first?",
        ],
        handoff:
          "Stand at one end of a hallway at home with Mom or Dad and point to the vanishing point where the floor and ceiling lines seem to meet.",
      },
      {
        title: "Scale and Depth",
        phrases: [
          "Because all those angled lines meet at a single vanishing point between Plato and Aristotle, your eye reads the flat wall as a deep hall stretching far back.",
          "Now compare the thinkers leaning over books near the bottom steps with the arched doorway far behind Plato and Aristotle.",
        ],
        question:
          "Even though the real stone arches in the back are just as tall as the front arch, why did Raphael paint the distant arches much smaller?",
        accepted: [
          "smaller",
          "distance",
          "depth",
          "perspective",
          "farther away",
          "further away",
          "far away",
          "closer bigger",
          "closer larger",
          "3d",
          "three dimensional",
          "look far",
          "look deep",
          "deep room",
          "deep hall",
        ],
        rubric:
          "Right: things farther away look smaller, or painting them smaller makes the flat wall look deep. Not right: the far arches were really built smaller.",
        hints: [
          "Compare the width of the giant front arch framing the painting with the smaller arch opening onto the blue sky behind Plato and Aristotle.",
          "When you walk farther away from a doorway in real life, does it appear larger or smaller in your view?",
        ],
        handoff:
          "Hold your thumb at arm's length so it covers a whole tree outside, then talk at dinner about how painters use size to trick the eye into seeing distance.",
      },
    ],
    relatedUnit: {
      unitId: "look-great-wave-framing",
      label: "Hokusai: The Great Wave",
      media: {
        src: "/wall-media/look-great-wave.webp",
        alt: "Katsushika Hokusai's woodblock print Under the Wave off Kanagawa showing a towering curling blue wave framing distant snow-capped Mount Fuji",
        caption: "Katsushika Hokusai, Under the Wave off Kanagawa (c. 1830–1832)",
        source: "Metropolitan Museum of Art Open Access",
        license: "CC0 1.0 Public Domain",
      },
      layers: [
        {
          title: "The Great Wave: Framing Distance",
          phrases: [
            "The Japanese printmaker Hokusai used a bold framing trick to show huge distance without any straight building lines.",
            "Look through the hollow curve of the giant blue wave in front: sitting calm and tiny in the distance is snow-capped Mount Fuji, the tallest peak in Japan.",
          ],
          question:
            "How does curving a massive breaking wave in front of tiny Mount Fuji make the wave feel so powerful?",
          accepted: [
            "contrast",
            "huge",
            "enormous",
            "giant",
            "massive",
            "towering",
            "bigger mountain",
            "larger mountain",
            "bigger fuji",
            "mountain small",
            "mountain tiny",
            "fuji small",
            "fuji tiny",
            "dwarf",
            "scale",
            "overpower",
          ],
          rubric:
            "Right: the size contrast does it. Next to a tiny mountain the wave looks huge, or it seems to tower over even a mountain. Only saying that the wave is big, with no comparison, is close.",
          hints: [
            "Remember that Mount Fuji rises more than twelve thousand feet tall, yet looks smaller than the wave on the page.",
            "When an artist frames a giant mountain inside the curl of a foreground wave, what does that size contrast make you feel about the sea?",
          ],
          handoff:
            "Next time you take a photo outside with Mom or Dad, try framing something far away through a tree branch or doorway in the foreground.",
        },
      ],
    },
  },
  wonder: {
    unitId: "wonder-jwst-gold-mirror",
    subjectKey: "engineering.jwst-folding-gold-mirror",
    skillKeys: ["science.engineering.optics"],
    media: {
      src: "/wall-media/wonder-jwst-mirror.webp",
      alt: "Engineers in white cleanroom suits standing beneath the eighteen golden hexagonal mirror segments of NASA's James Webb Space Telescope",
      caption: "NASA's James Webb Space Telescope primary mirror in the Goddard cleanroom",
      source: "NASA Goddard Space Flight Center · Wikimedia Commons",
      license: "Public Domain",
    },
    layers: [
      {
        title: "Origami in Space",
        phrases: [
          "Look at the engineers standing beneath the James Webb Space Telescope: its curved mirror stretches more than twenty-one feet wide so it can gather faint light from the oldest galaxies in space.",
          "No rocket nose cone on Earth was wide enough to carry a single twenty-one-foot slab of glass into orbit.",
          "So engineers built the mirror out of eighteen lightweight hexagons on hinges that folded backward like origami inside the rocket, then unfolded cleanly a million miles from Earth.",
        ],
        question:
          "Why did NASA build this telescope mirror from eighteen hinged hexagons instead of one giant round piece of glass?",
        accepted: [
          "fold",
          "fit rocket",
          "inside rocket",
          "rocket fairing",
          "nose cone",
          "too big",
          "too wide",
          "too large",
          "origami",
          "pack",
          "unfold",
          "fit inside",
          "fit launch",
        ],
        rubric:
          "Right: so the mirror could fold up, or be packed small, to fit inside the rocket. Saying one big mirror was too wide for the rocket also counts. Not right: only that hexagons look nice or are strong.",
        hints: [
          "Compare the twenty-one-foot width of the golden mirror with the narrow nose cone of a space rocket.",
          "How did putting hinges between eighteen hexagons let a huge mirror fit safely inside a rocket launch?",
        ],
        handoff:
          "Fold a sheet of paper into hinged panels with Mom or Dad to see how engineers pack wide mirrors and solar arrays inside a narrow rocket tube.",
      },
      {
        title: "Why Coat It in Pure Gold?",
        phrases: [
          "Once those eighteen hexagons unfolded in deep space, they had to catch infrared starlight—ancient light stretched too red for human eyes to see.",
          "Ordinary bathroom mirrors are coated with silver or aluminum, which reflect visible light well but absorb too much faint infrared light.",
          "Engineers coated every hexagon with a microscopic film of pure gold thinner than a soap bubble—using less gold than a single golf ball across the whole mirror.",
        ],
        question:
          "Why did engineers coat the telescope mirror with a microscopic layer of pure gold instead of ordinary silver?",
        accepted: [
          "infrared",
          "reflect better",
          "reflect more",
          "silver absorb",
          "absorb less",
          "red light",
          "faint starlight",
          "ancient starlight",
          "catch light",
        ],
        rubric:
          "Right: gold reflects the faint infrared light better, or silver soaks up too much of it. Saying it catches the old, faint starlight better counts. Not right: gold is pretty, costly or strong.",
        hints: [
          "Remember what kind of stretched starlight this telescope was built to gather.",
          "Compare how ordinary silver and pure gold handle faint infrared light.",
        ],
        handoff:
          "Ask at dinner why engineers used a layer of gold thinner than a soap bubble instead of making the mirror out of solid gold.",
      },
    ],
  },
  listen: {
    unitId: "listen-musical-round",
    subjectKey: "music.canon-and-round",
    skillKeys: ["music.harmony.canon"],
    audioMotif: "round",
    media: {
      src: "/wall-media/listen-bach-canon.webp",
      alt: "Close-up of Johann Sebastian Bach's 1747 handwritten manuscript Verschiedene Canones showing his title, signature, and opening puzzle-canon musical staves",
      caption: "Johann Sebastian Bach, Verschiedene Canones (BWV 1087, opening canons, 1747–1748)",
      source: "Bibliothèque nationale de France · Wikimedia Commons",
      license: "Public Domain",
    },
    layers: [
      {
        title: "A Musical Canon and Round",
        phrases: [
          "Look at Johann Sebastian Bach's handwritten score above: instead of writing every part in full, Bach wrote short musical puzzles called canons where one melody chases itself.",
          "Tap Play Two-Voice Round below and listen closely for the moment the second instrument enters.",
          "Both voices play the exact same melody, but the second voice starts a few beats after the first so the notes weave together in harmony.",
        ],
        question:
          "In a round or canon, does the second voice play a brand-new melody, or the exact same melody starting later?",
        accepted: [
          "same melody",
          "same tune",
          "same song",
          "same notes",
          "same one",
          "exact same",
          "copy",
          "start later",
          "starts later",
          "starting later",
          "repeat",
          "chase",
        ],
        rubric:
          "Right: the same melody, starting later. Saying it is the same tune is enough. Not right: a new melody, or both.",
        hints: [
          "Tap Play Two-Voice Round again, hum the first four notes, and listen for those exact four notes entering a moment later.",
          "Are the two voices playing two different tunes, or copying the same tune at different times?",
        ],
        handoff:
          "Sing 'Row, Row, Row Your Boat' as a two-part round with someone at home tonight and notice when the second voice enters.",
      },
      {
        title: "Why Rounds Sound Good Together",
        phrases: [
          "Tap Play Two-Voice Round above, and then tap Play a Clashing Tune right beside it.",
          "Both examples stack a single tune on top of itself a few beats late, yet the round sounds smooth while the other tune turns sour and bumpy the moment the second voice joins in.",
          "When Bach wrote a puzzle canon, he had to test every note against the notes playing at the exact same moment later in the tune so the overlapping voices would blend instead of collide.",
        ],
        question:
          "What happens when you try to sing an ordinary tune as a round without planning how the overlapping notes fit together?",
        accepted: [
          "clash",
          "collide",
          "sound bad",
          "sound awful",
          "sound terrible",
          "sound sour",
          "sound messy",
          "sound wrong",
          "sound harsh",
          "sound off",
          "sound weird",
          "sour",
          "jarring",
          "dissonant",
          "horrible",
          "bad together",
          "fight",
          "bumpy",
          "mess",
          "not harmonize",
          "not blend",
          "not match",
          "not fit",
          "not work together",
          "out of tune",
        ],
        rubric:
          "Right: the voices clash, sound bad or messy, or do not fit together. Any honest word for an unpleasant sound counts. Not right: it sounds good, or only that it is hard to sing.",
        hints: [
          "Listen to the two buttons back to back: notice how smoothly the voices blend in Play Two-Voice Round, then listen closely right when the second voice enters in Play a Clashing Tune.",
          "Do the overlapping notes in the unplanned tune blend smoothly together, or do they clash and sound sour against each other?",
        ],
        handoff:
          "Try singing 'Happy Birthday' as a round with Mom or Dad tonight and listen to how quickly the two voices start clashing!",
      },
    ],
  },
  world: {
    unitId: "world-pont-du-gard",
    subjectKey: "history.roman-aqueduct-engineering",
    skillKeys: ["world.engineering.roman-arches"],
    media: {
      src: "/wall-media/world-pont-du-gard.webp",
      alt: "Three tiers of golden limestone arches of the ancient Roman Pont du Gard aqueduct spanning the Gardon River valley in southern France",
      caption: "The Pont du Gard Roman aqueduct (1st century CE), southern France",
      source: "Photograph by Pierre Blaché · Wikimedia Commons",
      license: "CC0 1.0 Public Domain",
    },
    layers: [
      {
        title: "The Pont du Gard: Water by Gravity Alone",
        phrases: [
          "Two thousand years ago, Roman builders carried millions of gallons of fresh spring water thirty miles to a city using gravity alone—with no electric pumps and no steel pipes.",
          "To keep the water flowing smoothly without rushing too fast, the stone channel sloped downward by only about one inch for every hundred yards.",
          "When the route reached this deep river valley in southern France, engineers stacked three tiers of stone arches a hundred and sixty feet high to carry the channel cleanly across.",
        ],
        question:
          "Without pumps to push water back uphill, why did Roman engineers build a towering three-story stone bridge across the valley instead of laying the channel down along the riverbank?",
        accepted: [
          "uphill",
          "gravity",
          "slope",
          "downhill",
          "keep level",
          "stay high",
          "keep high",
          "elevation",
          "height",
          "climb back",
          "back up",
          "no pump",
          "cannot flow up",
          "not flow up",
          "trapped valley",
          "stuck valley",
        ],
        rubric:
          "Right: water only runs downhill, so the channel had to stay high with a gentle slope; down in the valley the water could not climb back up. Not right: only that the bridge was strong, or was for people to cross.",
        hints: [
          "Remember that the Romans had no electric pumps—only gravity pulling water downhill.",
          "If the open water channel dipped all the way down to the river floor, how could the water climb back up the far hillside?",
        ],
        handoff:
          "Trace a garden hose across two chairs with Mom or Dad to see how gravity keeps water flowing only when the exit stays lower than the start.",
      },
      {
        title: "Two Thousand Years With Zero Mortar",
        phrases: [
          "Those three tiers of arches kept the water channel high above the valley, and even more remarkable is how the bridge stays standing.",
          "Roman masons cut limestone blocks weighing up to six tons so precisely that they stacked them dry—with zero mortar or glue holding the arches together.",
          "Each wedge-shaped arch stone presses tightly against its neighbors, turning the downward weight of the bridge into sideways compression that locks the whole arch solid.",
        ],
        question:
          "With zero glue or mortar between the limestone blocks, what keeps the curved arches from collapsing downward?",
        accepted: [
          "compression",
          "wedge",
          "gravity",
          "weight",
          "press together",
          "push together",
          "press against",
          "push against",
          "lock",
          "arch shape",
          "curved shape",
          "tight fit",
          "friction",
          "lean inward",
          "lean against",
          "stone hold",
          "block hold",
        ],
        rubric:
          "Right: the weight presses the wedge-shaped stones against each other, so they hold each other up. Naming the wedge shape, the squeeze, or gravity pushing them together counts. Not right: hidden glue, metal or luck.",
        hints: [
          "Look closely at the curved shape of each stone arch in the photograph.",
          "When heavy wedge-shaped blocks lean inward against one another, does the weight above pull them apart or press them tighter together?",
        ],
        handoff:
          "Try building a small arch out of wooden blocks or books on a table at home and feel how pressing down pushes the sides outward.",
      },
    ],
  },
  story: {
    unitId: "story-aesop-crow-pitcher",
    subjectKey: "literature.aesop-crow-pitcher",
    skillKeys: ["story.fables.aesop"],
    media: {
      src: "/wall-media/story-crow-pitcher.webp",
      alt: "Milo Winter's 1919 watercolor illustration of a black crow standing on a stone and dropping a pebble into a tall clay pitcher",
      caption: "Milo Winter, The Crow and the Pitcher, from The Aesop for Children (1919)",
      source: "Project Gutenberg #19994 · Wikimedia Commons",
      license: "Public Domain",
    },
    vocabNotes: [
      { word: "Pitcher", note: "A tall clay jug with a narrow neck for holding water." },
      { word: "Brink", note: "The very top edge where liquid can finally be reached." },
    ],
    layers: [
      {
        title: "The Crow and the Pitcher",
        phrases: [
          "A thirsty Crow found a tall clay pitcher with a little water at the bottom, too low for his beak to reach.",
          "He tried to push the heavy pitcher over with all his strength, but it would not budge.",
          "At last he picked up small pebbles one by one and dropped them in until the water rose to the brink and saved his life.",
        ],
        question: "When brute strength failed to tip the heavy pitcher, what solved the Crow's problem?",
        accepted: [
          "pebble",
          "stone",
          "rock",
          "raise water",
          "water rise",
          "water rose",
          "water up",
          "clever",
          "patience",
          "patient",
          "think",
          "brain",
          "small step",
          "little by little",
          "displacement",
          "displace",
        ],
        rubric:
          "Right: dropping pebbles in so the water rose, or thinking of a clever or patient way instead of pushing. Not right: he pushed harder, broke it, or got help.",
        hints: [
          "Pushing harder did not move the jug at all—what did the Crow change instead of pushing?",
          "What happened to the water level each time a pebble sank to the bottom?",
        ],
        handoff:
          "Tell this three-sentence fable back in your own words at dinner and ask what Aesop meant by 'little by little does the trick.'",
      },
      {
        title: "Force Versus Patience",
        phrases: [
          "Notice that one pebble alone barely moved the water a hair's breadth—if the Crow had quit after three pebbles, he would have thought his plan was not working.",
          "Many real problems look immovable when attacked all at once, yet yield to small, patient steps that stack up.",
        ],
        question:
          "Why would the Crow have failed even with the right idea if he had stopped after dropping just two pebbles?",
        accepted: [
          "not enough",
          "too low",
          "not high enough",
          "cannot reach",
          "not reach",
          "tiny bit",
          "barely move",
          "small amount",
          "many pebble",
          "more pebble",
          "more stone",
          "lot pebble",
          "stack up",
          "add up",
          "take many",
          "need more",
          "still low",
          "not rise enough",
        ],
        rubric:
          "Right: two pebbles lift the water only a little, so it would still be too low to reach. Saying it takes many small steps counts. Not right: the idea was wrong, or the pebbles were too heavy.",
        hints: [
          "How much did a single small stone move the water level?",
          "What made the water finally reach his beak—one giant stone, or patience across many small ones?",
        ],
        handoff:
          "Ask Mom or Dad about a time in their own life when brute force failed and patient small steps worked.",
      },
    ],
  },
};

const BOAT_GOODS_JSON = JSON.stringify(BOAT_GOODS);
const BOAT_SHELF_JSON = JSON.stringify(BOAT_SHELF);
const BOAT_LIMITS_JSON = JSON.stringify(BOAT_LIMITS);

const BOAT_SRCDOC = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="${STRICT_CSP}" />
  <style>
    ${BASE_CSS}
    .goods { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; margin-top: 12px; }
    .good-btn { font-family: system-ui, sans-serif; padding: 12px; border-radius: 10px; border: 2px solid #d5cebe; background: #fffdf8; text-align: left; cursor: pointer; font-size: 15px; }
    .good-btn.selected { border-color: #2d6a4f; background: #edf6f0; }
    .crates { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0; }
    .crate { width: 34px; height: 34px; border-radius: 6px; background: #d9a05b; border: 2px solid #8c5a2b; display: inline-flex; align-items: center; justify-content: center; font-family: system-ui, sans-serif; font-weight: 700; font-size: 13px; color: #2b1a0a; }
    .crate.lit { outline: 3px solid #2d6a4f; background: #ffd166; }
  </style>
</head>
<body>
  <div class="card">
    <h2 id="headline">Your Trading Boat Has $24</h2>
    <p id="rumor-line">Harbor rumor: Woven Rope sells for $5 a crate at the next port tomorrow.</p>
    <div class="goods" id="goods-grid"></div>
    <div id="trade-panel" style="margin-top:14px;"></div>
    <div id="feedback" class="clue" style="display:none;"></div>
  </div>
  <script>
    // The goods on the unpaired preview, and for a child whose settings name none.
    const DEFAULT_GOODS = ${BOAT_GOODS_JSON};
    const SHELF = ${BOAT_SHELF_JSON};
    const LIMITS = ${BOAT_LIMITS_JSON};
    const SKILL_BY_PRICE = { 3: "math.times-3-4", 4: "math.times-3-4", 5: "math.times-5-6", 6: "math.times-5-6" };
    let goods = DEFAULT_GOODS;
    let assignedSkillKeys = null;
    let revision = 0;
    let booted = false;
    let lastReportedHeight = 0;
    let state = { money: 24, selectedGood: "rope", crates: 4, countStep: 0, tradesDone: 0 };
    let openedAt = Date.now();

    function currentGood() { return goods.find((g) => g.id === state.selectedGood) || goods[0]; }
    // Every crate sells for a dollar more than the dearest good costs, so an honest trade always gains.
    function sellPrice() { return Math.max(...goods.map((g) => g.price)) + 1; }
    // Enough money for the biggest trade on the dock.
    function startMoney() { return Math.max(24, ...goods.map((g) => g.price * g.maxCrates)); }
    function skillKeys() {
      if (assignedSkillKeys) return assignedSkillKeys;
      const key = SKILL_BY_PRICE[currentGood().price];
      return key ? [key] : [];
    }

    // The same rules as boatGoodsFrom() in cartridges/wall-cartridges.ts: a good is chosen by id from
    // the shelf, its price and crates are whole numbers from 2 to 12, and anything else is left out.
    function readGoods(asked) {
      const whole = (v) => Number.isInteger(v) && v >= LIMITS.min && v <= LIMITS.max;
      const read = [];
      for (const item of Array.isArray(asked) ? asked : []) {
        const id = item && item.id;
        if (typeof id !== "string" || !Object.hasOwn(SHELF, id) || !whole(item.price)) continue;
        if (read.length >= LIMITS.goods || read.some((g) => g.id === id)) continue;
        read.push({ id, name: SHELF[id], price: item.price, maxCrates: whole(item.maxCrates) ? item.maxCrates : LIMITS.defaultCrates });
      }
      return read;
    }

    // What this child trades: the day's assignment if it names goods, else the family's settings.
    function configure(assignment, settings) {
      const fromAssignment = readGoods(assignment && assignment.goods);
      const source = fromAssignment.length > 0 ? assignment : settings;
      const read = fromAssignment.length > 0 ? fromAssignment : readGoods(settings && settings.goods);
      goods = read.length > 0 ? read : DEFAULT_GOODS;
      const keys = read.length > 0 && source ? source.skillKeys : null;
      assignedSkillKeys = Array.isArray(keys) && keys.length > 0 && keys.every((k) => typeof k === "string" && k) ? keys : null;
    }

    // Keep the child's money and trades; put anything the goods no longer allow back in range.
    function settle() {
      if (!goods.some((g) => g.id === state.selectedGood)) state = { ...state, selectedGood: goods[goods.length - 1].id, crates: 4, countStep: 0 };
      state.crates = Math.min(Math.max(2, state.crates), currentGood().maxCrates);
      state.money = Math.max(state.money, startMoney());
    }
    function reportHeight() {
      const card = document.querySelector(".card");
      if (!card) return;
      const h = Math.ceil(card.getBoundingClientRect().height + 28);
      if (h > 0 && Math.abs(h - lastReportedHeight) >= 2) {
        lastReportedHeight = h;
        window.parent.postMessage({ type: "cartridge:resize", payload: { height: h } }, "*");
      }
    }
    function readableLines() {
      const g = currentGood();
      const p0 = "Buy " + state.crates + " crates of " + g.name + " at $" + g.price + " each.";
      const p1 = "Tell the trader what you owe.";
      return [{
        id: "boat.trade",
        label: "Current Trade",
        text: p0 + " " + p1,
        phrases: [p0, p1]
      }];
    }
    function render() {
      document.getElementById("headline").textContent = "Your Trading Boat Has $" + state.money;
      document.getElementById("rumor-line").textContent =
        "Harbor rumor: " + goods[goods.length - 1].name + " sells for $" + sellPrice() + " a crate at the next port tomorrow.";
      const grid = document.getElementById("goods-grid");
      grid.innerHTML = "";
      goods.forEach((g) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "good-btn" + (g.id === state.selectedGood ? " selected" : "");
        btn.innerHTML = "<strong>" + g.name + "</strong><br/>$" + g.price + " a crate (up to " + g.maxCrates + ")";
        btn.onclick = () => { state.selectedGood = g.id; state.crates = Math.min(state.crates, g.maxCrates); state.countStep = 0; sync(false); };
        grid.appendChild(btn);
      });
      const g = currentGood();
      let cratesHtml = '<div class="crates">';
      for (let i = 0; i < state.crates; i++) {
        const lit = state.countStep > 0 && i < state.countStep * 2;
        cratesHtml += '<div class="crate' + (lit ? " lit" : "") + '">$' + g.price + "</div>";
      }
      cratesHtml += "</div>";
      const panel = document.getElementById("trade-panel");
      panel.innerHTML =
        '<label style="font-family:system-ui,sans-serif;font-size:14px;">Crates: <strong>' + state.crates + '</strong> </label>' +
        '<input type="range" min="2" max="' + g.maxCrates + '" value="' + state.crates + '" id="crate-slider" style="vertical-align:middle;width:180px;" />' +
        cratesHtml +
        '<div class="question-box">Buy ' + state.crates + " crates of " + g.name + " at $" + g.price + ' each. Tell the trader what you owe.</div>';
      document.getElementById("crate-slider").oninput = (e) => { state.crates = Number(e.target.value); state.countStep = 0; sync(false); };
      requestAnimationFrame(reportHeight);
    }
    function sync(isBoot) {
      render();
      window.parent.postMessage({
        type: isBoot ? "cartridge:ready" : "cartridge:updateLines",
        payload: {
          title: "Boat",
          readableLines: readableLines(),
          primaryLineId: "boat.trade",
          inputConfig: { enabled: true, placeholder: "Say or type the dollar total (e.g. 16)...", submitLabel: "Pay trader" }
        }
      }, "*");
    }
    function parseSpokenNumber(raw) {
      const cleaned = raw.toLowerCase().replace(/[$,.]/g, "").replace(/-/g, " ").trim();
      const digits = cleaned.match(/\\d+/);
      if (digits) return Number(digits[0]);
      // The first number said in words, up to 999: "sixteen", "thirty six", "one hundred and eight".
      const small = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
        "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
      const tens = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
      let total = null;
      for (const word of cleaned.split(/\\s+/)) {
        const ones = small.indexOf(word);
        const ten = tens.indexOf(word);
        const afterHundred = total !== null && total >= 100 && total % 100 === 0;
        if (total === null && ones >= 0) total = ones;
        else if (total === null && ten >= 0) total = (ten + 2) * 10;
        else if (total === null) continue;
        else if (word === "hundred" && total > 0 && total < 10) total *= 100;
        else if (word === "and" && afterHundred) continue;
        else if (afterHundred && ones > 0) total += ones;
        else if (afterHundred && ten >= 0) total += (ten + 2) * 10;
        else if (total >= 20 && total % 10 === 0 && ones > 0 && ones < 10) total += ones;
        else break;
      }
      return total === null ? NaN : total;
    }
    function showFeedback(t) { const el = document.getElementById("feedback"); el.style.display = "block"; el.textContent = t; requestAnimationFrame(reportHeight); }
    window.addEventListener("message", (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg.type !== "string") return;
      if (msg.type === "kernel:boot") {
        booted = true;
        lastReportedHeight = 0;
        revision = msg.payload.revision || 0;
        configure(msg.payload.assignment, msg.payload.settings);
        if (msg.payload.state && typeof msg.payload.state.money === "number") state = { ...state, ...msg.payload.state };
        settle();
        openedAt = Date.now();
        sync(true);
      }
      if (msg.type === "kernel:readProgress") {
        return;
      }
      if (msg.type === "kernel:childInput") {
        const g = currentGood();
        const expected = state.crates * g.price;
        const given = parseSpokenNumber(msg.payload.text);
        const elapsed = Date.now() - openedAt;
        openedAt = Date.now();
        if (Number.isNaN(given)) { showFeedback("Say or type a number first."); return; }
        let outcome = "miss";
        let summary = "";
        let errorKind = "none";
        if (given === expected) {
          outcome = "right";
          state = { ...state, money: state.money >= expected ? state.money - expected + state.crates * sellPrice() : state.money, tradesDone: state.tradesDone + 1, countStep: 0 };
          summary = "Boat: bought " + state.crates + " crates of " + g.name + " at $" + g.price + " ($" + expected + ").";
          showFeedback("Right: " + state.crates + " lots of $" + g.price + " is $" + expected + "!");
        } else if (given === state.crates + g.price) {
          errorKind = "added";
          state = { ...state, countStep: 1 };
          summary = "Boat: added " + state.crates + " + " + g.price + " instead of multiplying.";
          showFeedback("That's " + state.crates + " and " + g.price + " put together. You need " + state.crates + " lots of $" + g.price + ".");
        } else {
          errorKind = "miss";
          state = { ...state, countStep: Math.min(Math.ceil(state.crates / 2), state.countStep + 1) };
          summary = "Boat: counting crates on " + state.crates + " x $" + g.price + ".";
          showFeedback("Let's count the outlined crates two at a time.");
        }
        window.parent.postMessage({
          type: "cartridge:commitTurn",
          payload: {
            requestId: "b-" + Date.now(),
            expectedRevision: revision,
            nextState: state,
            event: {
              skillKeys: skillKeys(),
              mode: "practice",
              outcome,
              hintsUsed: state.countStep,
              durationMs: elapsed,
              inputMode: msg.payload.inputMode || "talk",
              childInput: msg.payload.text,
              parentSummary: summary,
              telemetry: { crates: state.crates, price: g.price, error_kind: errorKind }
            }
          }
        }, "*");
        sync(false);
      }
      if (msg.type === "kernel:commitAck" && msg.payload.ok) revision = msg.payload.revision;
    });
    render();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => reportHeight());
      const cardEl = document.querySelector(".card");
      if (cardEl) ro.observe(cardEl);
    }
    window.addEventListener("resize", reportHeight);
    function announceHello() { if (!booted) window.parent.postMessage({ type: "cartridge:hello", payload: {} }, "*"); }
    announceHello();
    const t = setInterval(() => { if (booted) clearInterval(t); else announceHello(); }, 150);
  </script>
</body>
</html>`;

export const WALL_CARTRIDGES: WallCartridgeSpec[] = [
  {
    id: "look",
    word: "Look",
    tagline: "Raphael: The School of Athens",
    skillKeys: INQUIRY_UNITS.look.skillKeys,
    unit: INQUIRY_UNITS.look,
    srcDoc: buildInquirySrcDoc("Look", "look", INQUIRY_UNITS.look),
  },
  {
    id: "wonder",
    word: "Wonder",
    tagline: "James Webb Space Telescope Mirror",
    skillKeys: INQUIRY_UNITS.wonder.skillKeys,
    unit: INQUIRY_UNITS.wonder,
    srcDoc: buildInquirySrcDoc("Wonder", "wonder", INQUIRY_UNITS.wonder),
  },
  {
    id: "listen",
    word: "Listen",
    tagline: "Bach's Canon & Two-Voice Round",
    skillKeys: INQUIRY_UNITS.listen.skillKeys,
    unit: INQUIRY_UNITS.listen,
    srcDoc: buildInquirySrcDoc("Listen", "listen", INQUIRY_UNITS.listen),
  },
  {
    id: "world",
    word: "World",
    tagline: "Roman Aqueduct: The Pont du Gard",
    skillKeys: INQUIRY_UNITS.world.skillKeys,
    unit: INQUIRY_UNITS.world,
    srcDoc: buildInquirySrcDoc("World", "world", INQUIRY_UNITS.world),
  },
  {
    id: "story",
    word: "Story",
    tagline: "Aesop: The Crow and the Pitcher",
    skillKeys: INQUIRY_UNITS.story.skillKeys,
    unit: INQUIRY_UNITS.story,
    srcDoc: buildInquirySrcDoc("Story", "story", INQUIRY_UNITS.story),
  },
  {
    id: "boat",
    word: "Boat",
    tagline: "Harbor Market (3s & 4s)",
    skillKeys: ["math.times-3-4"],
    srcDoc: BOAT_SRCDOC,
  },
];

// Every line of one Inquiry unit that "Read it to me" can speak, exactly as the card sends it: each
// layer's passage with its question, each clue, and Layer 1's shorter doorstep opening if it has one.
export function collectUnitSpeakableLines(cartridgeId: WallCartridgeSpec["id"], word: string, unit: InquiryUnit): WallSpeakableLine[] {
  const lines: WallSpeakableLine[] = [];
  if (unit.doorstepPhrases && unit.doorstepPhrases.length > 0) {
    lines.push({
      cartridgeId,
      lineId: "card.read",
      label: `${word} Layer 1 (doorstep)`,
      text: `${unit.doorstepPhrases.join(" ")} ${unit.layers[0].question}`,
    });
  }
  const layerGroups: { prefix: string; layers: InquiryLayer[] }[] = [
    { prefix: word, layers: unit.layers },
    ...(unit.relatedUnit ? [{ prefix: `${word} (${unit.relatedUnit.label})`, layers: unit.relatedUnit.layers }] : []),
  ];
  for (const group of layerGroups) {
    group.layers.forEach((layer, layerIdx) => {
      lines.push({
        cartridgeId,
        lineId: "card.read",
        label: `${group.prefix} Layer ${layerIdx + 1}`,
        text: `${layer.phrases.join(" ")} ${layer.question}`,
      });
      layer.hints.forEach((hint, hintIdx) => {
        lines.push({
          cartridgeId,
          lineId: `card.hint.${hintIdx}`,
          label: `${group.prefix} Layer ${layerIdx + 1} Clue ${hintIdx + 1}`,
          text: hint,
        });
      });
    });
  }
  return lines;
}

// Single source of truth for every speakable Read-Along line across all 6 showcase tiles.
// Shared by `kernel/speech/allowlist.ts`, `scripts/build-wall-audio.mts`, and automated tests.
export function collectWallSpeakableLines(): WallSpeakableLine[] {
  const lines: WallSpeakableLine[] = [];
  const seen = new Set<string>();

  const pushUnique = (entry: WallSpeakableLine) => {
    const trimmed = entry.text.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    lines.push({ ...entry, text: trimmed });
  };

  for (const c of WALL_CARTRIDGES) {
    if (c.unit) collectUnitSpeakableLines(c.id, c.word, c.unit).forEach(pushUnique);
  }

  for (const good of BOAT_GOODS) {
    for (let crates = 2; crates <= good.maxCrates; crates++) {
      pushUnique({
        cartridgeId: "boat",
        lineId: "boat.trade",
        label: `Boat (${good.name}, ${crates} crates)`,
        text: formatBoatTradePrompt(good.name, crates, good.price),
      });
    }
  }

  return lines;
}

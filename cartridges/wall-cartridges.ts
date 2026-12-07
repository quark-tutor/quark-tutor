// Slice 2 Sandboxed Cartridge Suite: Look · Wonder · Listen · World · Story + Boat
// Implements docs/05-wonder-wall-cartridges.md inside `<iframe sandbox="allow-scripts">` (CSP: connect-src 'none').
// - Layer 1 is a self-contained Doorway Beat (zero dictation forcing deeper layers).
// - Voluntary "Go Deeper" steps through variable-length `layers[]` and logs `{ layer_reached, chose_deeper }` telemetry.
// - Related-unit links let curious learners branch into a closely related Commons unit.

export type InquiryLayer = {
  title: string;
  phrases: string[];
  question: string;
  accepted: string[];
  hints: string[];
  handoff: string;
};

export type InquiryUnit = {
  unitId: string;
  subjectKey: string;
  skillKeys: string[];
  layers: InquiryLayer[];
  visualHtml?: string;
  audioMotif?: "fifth" | "round";
  vocabNotes?: { word: string; note: string }[];
  relatedUnit?: {
    unitId: string;
    label: string;
    layers: InquiryLayer[];
  };
};

export type WallCartridgeSpec = {
  id: "look" | "wonder" | "listen" | "world" | "story" | "boat";
  word: string;
  tagline: string;
  skillKeys: string[];
  unit?: InquiryUnit;
  srcDoc: string;
};

const STRICT_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none';";

const BASE_CSS = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 18px;
    font-family: Georgia, "Iowan Old Style", Charter, serif;
    background: #faf7f0;
    color: #1e2420;
    line-height: 1.6;
  }
  .card {
    background: #ffffff;
    border: 1px solid #dfd8c8;
    border-radius: 14px;
    padding: 20px;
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
  h2 { margin: 0 0 12px 0; font-size: 23px; color: #162019; }
  .visual-box {
    margin: 10px 0 14px 0;
    padding: 12px;
    background: #f5f1e6;
    border: 1px solid #dfd7c5;
    border-radius: 10px;
    text-align: center;
  }
  .phrase {
    transition: background-color 140ms ease;
    border-radius: 4px;
    padding: 1px 2px;
  }
  .phrase.active {
    background: #ffe58f;
    color: #111;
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
    const UNIT = ${unitJson};
    const CARTRIDGE_ID = ${JSON.stringify(cartridgeId)};
    const WORD_LABEL = ${JSON.stringify(word)};

    let revision = 0;
    let booted = false;
    let state = {
      inRelated: false,
      layerIndex: 0,
      hintsShown: 0,
      layerCleared: false,
      branchedCount: 0
    };
    let openedAt = Date.now();
    let pendingGuess = "";
    let pendingMode = "talk";
    let synthCtx = null;

    function activeLayers() {
      return state.inRelated && UNIT.relatedUnit ? UNIT.relatedUnit.layers : UNIT.layers;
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
        { id: "card.read", label: WORD_LABEL + " (Layer " + (state.layerIndex + 1) + ")", text: L.phrases.join(" ") + " " + L.question }
      ];
      for (let i = 0; i < state.hintsShown; i++) {
        lines.push({ id: "card.hint." + i, label: "Clue " + (i + 1), text: L.hints[i] });
      }
      return lines;
    }

    function render(activeLineId, activePhraseIdx) {
      const layers = activeLayers();
      const L = layers[state.layerIndex];
      document.getElementById("title").textContent = L.title;

      const vSlot = document.getElementById("visual-slot");
      vSlot.innerHTML = (!state.inRelated && state.layerIndex === 0 && UNIT.visualHtml)
        ? '<div class="visual-box">' + UNIT.visualHtml + "</div>"
        : "";

      const aSlot = document.getElementById("audio-slot");
      if (!state.inRelated && UNIT.audioMotif) {
        aSlot.innerHTML =
          '<div class="visual-box"><button class="action-btn secondary" type="button" id="play-motif-btn">' +
          (UNIT.audioMotif === "fifth" ? "Play Four-Note Motif (WebAudio)" : "Play Two-Voice Round (WebAudio)") +
          "</button></div>";
        document.getElementById("play-motif-btn").onclick = () => playWebAudioMotif(UNIT.audioMotif);
      } else {
        aSlot.innerHTML = "";
      }

      const bodyEl = document.getElementById("body-text");
      bodyEl.innerHTML = "";
      L.phrases.forEach((p, idx) => {
        const span = document.createElement("span");
        span.className = "phrase" + (activeLineId === "card.read" && activePhraseIdx === idx ? " active" : "");
        span.textContent = p + " ";
        bodyEl.appendChild(span);
      });

      const vocabEl = document.getElementById("vocab-slot");
      if (!state.inRelated && UNIT.vocabNotes && UNIT.vocabNotes.length > 0) {
        vocabEl.innerHTML = '<div class="vocab-bar">' +
          UNIT.vocabNotes.map((v, i) => '<button type="button" class="vocab-chip" data-idx="' + i + '">' + v.word + '</button>').join("") +
          "</div>";
        vocabEl.querySelectorAll(".vocab-chip").forEach((btn) => {
          btn.onclick = () => {
            const item = UNIT.vocabNotes[Number(btn.getAttribute("data-idx"))];
            showStatus(item.word + ": " + item.note);
          };
        });
      } else {
        vocabEl.innerHTML = "";
      }

      const qEl = document.getElementById("question-text");
      qEl.className = "question-box phrase" + (activeLineId === "card.read" && activePhraseIdx === L.phrases.length ? " active" : "");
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
        } else if (!state.inRelated && UNIT.relatedUnit) {
          const relBtn = document.createElement("button");
          relBtn.type = "button";
          relBtn.className = "action-btn";
          relBtn.textContent = "More like this: " + UNIT.relatedUnit.label;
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
    }

    function chooseDeeper(branchToRelated) {
      const layers = activeLayers();
      if (branchToRelated && UNIT.relatedUnit) {
        state = { inRelated: true, layerIndex: 0, hintsShown: 0, layerCleared: false, branchedCount: state.branchedCount + 1 };
      } else {
        state = { ...state, layerIndex: state.layerIndex + 1, hintsShown: 0, layerCleared: false };
      }
      document.getElementById("status-msg").style.display = "none";
      openedAt = Date.now();
      window.parent.postMessage({
        type: "cartridge:commitTurn",
        payload: {
          requestId: "deep-" + Date.now(),
          expectedRevision: revision,
          nextState: state,
          event: {
            skillKeys: UNIT.skillKeys,
            mode: "teach",
            outcome: "info",
            hintsUsed: 0,
            durationMs: 0,
            inputMode: "tap",
            parentSummary: branchToRelated
              ? "Chose related topic '" + UNIT.relatedUnit.label + "' in " + WORD_LABEL + "."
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
      render(null, -1);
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
    }

    window.addEventListener("message", (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg.type !== "string") return;

      if (msg.type === "kernel:boot") {
        booted = true;
        revision = msg.payload.revision || 0;
        if (msg.payload.state && typeof msg.payload.state.layerIndex === "number") {
          state = { ...state, ...msg.payload.state };
        }
        openedAt = Date.now();
        syncToKernel(true);
      }

      if (msg.type === "kernel:readProgress") {
        render(msg.payload.playing ? msg.payload.lineId : null, msg.payload.phraseIndex);
      }

      if (msg.type === "kernel:childInput" && !state.layerCleared) {
        pendingGuess = msg.payload.text;
        pendingMode = msg.payload.inputMode || "talk";
        const L = activeLayers()[state.layerIndex];
        window.parent.postMessage({
          type: "cartridge:judge",
          payload: {
            requestId: "j-" + Date.now(),
            prompt: L.question,
            acceptedAnswers: L.accepted,
            childAnswer: pendingGuess,
            hintsShown: L.hints.slice(0, state.hintsShown)
          }
        }, "*");
      }

      if (msg.type === "kernel:judgeResult") {
        const layers = activeLayers();
        const L = layers[state.layerIndex];
        const v = msg.payload.verdict;
        const elapsed = Date.now() - openedAt;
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
        } else if (state.hintsShown < L.hints.length) {
          outcome = v === "close" ? "close" : "miss";
          state = { ...state, hintsShown: state.hintsShown + 1 };
          summary = WORD_LABEL + " (" + L.title + "): opened clue " + state.hintsShown + ".";
          showStatus(v === "close" ? "You're close—check the clue below." : "Here's a clue to look closer.");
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
              skillKeys: UNIT.skillKeys,
              mode: "teach",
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

    render(null, -1);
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
    unitId: "look-perspective-rails",
    subjectKey: "art.linear-perspective",
    skillKeys: ["art.perspective"],
    visualHtml: `<svg viewBox="0 0 360 130" width="320" height="115" role="img" aria-label="Parallel road edges meeting at one horizon point">
      <rect width="360" height="65" fill="#dde8f0"/>
      <rect y="65" width="360" height="65" fill="#e6dec8"/>
      <line x1="0" y1="65" x2="360" y2="65" stroke="#6c7a86" stroke-width="1.5"/>
      <line x1="40" y1="130" x2="180" y2="65" stroke="#3b332b" stroke-width="3"/>
      <line x1="320" y1="130" x2="180" y2="65" stroke="#3b332b" stroke-width="3"/>
      <line x1="95" y1="104" x2="265" y2="104" stroke="#5a4d3f" stroke-width="2.5"/>
      <line x1="132" y1="87" x2="228" y2="87" stroke="#5a4d3f" stroke-width="2"/>
      <line x1="156" y1="76" x2="204" y2="76" stroke="#5a4d3f" stroke-width="1.5"/>
      <circle cx="180" cy="65" r="4.5" fill="#b5382a"/>
    </svg>`,
    layers: [
      {
        title: "Perspective",
        phrases: [
          "Real train tracks stay the exact same distance apart mile after mile, never touching.",
          "Yet look closely at the drawing above: to make a flat page look deep, painters draw straight lines that lean inward toward the horizon. Painters call this perspective."
        ],
        question: "What happens to the two straight edges of the track in the drawing when they reach the horizon line?",
        accepted: ["they meet", "they touch at one point", "they come together at the red dot", "meet at a point"],
        hints: [
          "Follow the left rail and the right rail upward with your eyes toward the sky line.",
          "At the red dot on the horizon, are the two drawn lines still apart or together?"
        ],
        handoff: "Stand at one end of a long hallway with Mom or Dad and point to where the floor edges seem to meet."
      },
      {
        title: "The Vanishing Point",
        phrases: [
          "Because the two drawn rails meet at one spot on the horizon, painters call that spot the vanishing point.",
          "Look at the wooden ties crossing between the rails as they get closer to the vanishing point."
        ],
        question: "Do the wooden cross-ties look wider and farther apart near your feet, or near the vanishing point?",
        accepted: ["near your feet", "at the bottom", "closer to us"],
        hints: [
          "Compare the bottom horizontal bar with the tiny horizontal bar just below the red dot.",
          "Which of those two bars is longer on the screen?"
        ],
        handoff: "Ask someone at dinner how Filippo Brunelleschi proved perspective with a mirror in Florence."
      }
    ],
    relatedUnit: {
      unitId: "look-atmospheric-depth",
      label: "Why Distant Mountains Look Blue",
      layers: [
        {
          title: "Aerial Perspective",
          phrases: [
            "Lines aren't the only clue for distance: Leonardo da Vinci noticed that faraway hills look paler and bluer than close hills because miles of air scatter light between them and your eyes.",
            "Painters call this aerial perspective."
          ],
          question: "To make a mountain range look fifty miles behind a tree, should a painter mix its colors darker and sharper, or paler and bluer?",
          accepted: ["paler and bluer", "lighter and more blue", "pale blue"],
          hints: [
            "Think about how thick air between you and a distant ridge changes how clear it looks.",
            "Look back at what Leonardo da Vinci noticed about faraway hills."
          ],
          handoff: "Next clear morning, look toward the farthest ridge outside and tell Mom or Dad what color it looks compared to a nearby tree."
        }
      ]
    }
  },
  wonder: {
    unitId: "wonder-hawaii-lava",
    subjectKey: "science.volcano-lava-viscosity",
    skillKeys: ["science.earth.volcanoes"],
    layers: [
      {
        title: "Pāhoehoe and ʻAʻā",
        phrases: [
          "On Hawaiʻi Island, lava erupting from Kīlauea and Mauna Loa cools into two famous shapes named in ʻŌlelo Hawaiʻi.",
          "Hot, runny lava forms a flexible skin that wrinkles like coiled rope as liquid rock keeps moving underneath: geologists call it pāhoehoe.",
          "Cooler, thicker lava tears apart as gas escapes and tumbles forward as sharp rubble called ʻaʻā."
        ],
        question: "Why does pāhoehoe wrinkle into smooth ropes instead of tearing into sharp ʻaʻā rubble?",
        accepted: ["hotter and runnier", "liquid lava keeps moving under a flexible skin", "hot runny lava"],
        hints: [
          "Compare how hot and runny the two flows are underneath their surface.",
          "What is still moving underneath pāhoehoe's flexible skin?"
        ],
        handoff: "Next time you spot lava rock, ask Mom or Dad whether its surface froze smoothly like pāhoehoe or tore apart like ʻaʻā."
      },
      {
        title: "One-Way Cooling",
        phrases: [
          "Because pāhoehoe is hotter and runnier, a single flow from Kapoho often starts out as smooth pāhoehoe near the vent, then cools, loses gas, and turns into rough ʻaʻā farther downhill.",
          "Knowing where a flow thickens helps civil defense teams predict how fast lava will advance toward roads and homes."
        ],
        question: "Once a flow has cooled and thickened into ʻaʻā downhill, can it turn back into smooth pāhoehoe without new heat?",
        accepted: ["no", "never", "it cannot turn back"],
        hints: [
          "Does lava gain heat or lose heat as it travels miles away from the vent?",
          "To become runny again, would the rock need more heat or less?"
        ],
        handoff: "Ask at dinner: what in the kitchen pours smoothly when hot from the stove, then thickens as it cools?"
      }
    ]
  },
  listen: {
    unitId: "listen-musical-round",
    subjectKey: "music.canon-and-round",
    skillKeys: ["music.form.round"],
    audioMotif: "round",
    layers: [
      {
        title: "A Round",
        phrases: [
          "Tap Play Two-Voice Round above and listen closely to when the second instrument enters.",
          "Both voices play the exact same melody, but the second voice starts a few beats after the first so the notes weave together in harmony. Musicians call this a round."
        ],
        question: "In a round, does the second voice play a brand-new melody, or the exact same melody starting later?",
        accepted: ["same melody starting later", "the exact same melody", "same tune later"],
        hints: [
          "Tap the Play button again and hum the first four notes, then listen at beat four.",
          "Are the two voices playing different tunes, or copying the same tune at different times?"
        ],
        handoff: "Sing 'Row, Row, Row Your Boat' or 'Frère Jacques' as a two-part round with someone at home tonight."
      },
      {
        title: "Why Rounds Don't Clash",
        phrases: [
          "Because Voice 2 starts one measure behind Voice 1, Measure 2 of the song has to sound pleasant stacked right on top of Measure 1.",
          "A composer writes each measure from notes of the same chord family so every layer fits together like interlocking gears."
        ],
        question: "Why can't just any random song be sung as a round without clashing?",
        accepted: ["later measures must harmonize with earlier measures", "the parts must fit the same chord", "notes played together would clash"],
        hints: [
          "When Voice 2 enters on Measure 1, what measure is Voice 1 already singing at that exact moment?",
          "What happens to your ears if those two measures weren't built to harmonize?"
        ],
        handoff: "Try singing 'Happy Birthday' as a round with Mom or Dad and hear how fast the notes collide!"
      }
    ]
  },
  world: {
    unitId: "world-polynesian-wayfinding",
    subjectKey: "history.polynesian-star-compass",
    skillKeys: ["world.pacific-navigation"],
    visualHtml: `<svg viewBox="0 0 360 125" width="320" height="110" role="img" aria-label="Pacific Ocean route from Tahiti north across the equator to Hawaiʻi">
      <rect width="360" height="125" fill="#dceef5" rx="8"/>
      <line x1="10" y1="68" x2="350" y2="68" stroke="#7aa6b8" stroke-dasharray="4 4"/>
      <text x="16" y="63" font-size="10" fill="#3f6473" font-family="sans-serif">Equator (0°)</text>
      <circle cx="205" cy="100" r="5" fill="#2d6a4f"/>
      <text x="214" y="104" font-size="11" font-weight="bold" fill="#162019" font-family="sans-serif">Tahiti</text>
      <circle cx="175" cy="26" r="5" fill="#b5382a"/>
      <text x="184" y="30" font-size="11" font-weight="bold" fill="#162019" font-family="sans-serif">Hawaiʻi (~1000 CE)</text>
      <path d="M205 95 Q195 62 177 32" fill="none" stroke="#1f4f3b" stroke-width="2.5"/>
    </svg>`,
    layers: [
      {
        title: "The Star Compass",
        phrases: [
          "Over a thousand years ago, Polynesian navigators sailed double-hulled canoes more than two thousand miles from Tahiti to Hawaiʻi with no magnetic compass or clock.",
          "Look at the map above: crossing northward past the equator brought a new anchor star into view low in the northern sky—Hōkūpaʻa, the North Star, which stays fixed while other stars wheel around it."
        ],
        question: "Before a canoe sailing north from Tahiti crosses the equator, why couldn't the navigator see the North Star yet?",
        accepted: ["blocked by the curve of the Earth", "below the horizon in the southern hemisphere", "Earth curves in the way"],
        hints: [
          "Look on the map at where Tahiti sits compared to the dashed Equator line.",
          "Since the Earth is a round globe and the North Star sits above the North Pole, what blocks your view from south of the equator?"
        ],
        handoff: "Step outside tonight after dark and find which direction faces north from your yard."
      },
      {
        title: "Reading Ocean Swells",
        phrases: [
          "Clouds often hide the stars during the day and on stormy nights, so a navigator couldn't rely on Hōkūpaʻa alone.",
          "Wayfinders lay down against the hull of the canoe to feel steady ocean swells driven by the trade winds, keeping their heading by the angle of the boat's roll."
        ],
        question: "How could a wayfinder tell if the canoe turned off course when thick clouds hid every star?",
        accepted: ["by feeling the angle of the ocean swells", "how the waves rolled the canoe", "ocean swells"],
        hints: [
          "Even when clouds block the sky, what keeps rolling steadily across the water?",
          "If your canoe turns sideways to the same steady swell, what changes about how the hull rocks?"
        ],
        handoff: "Ask Mom or Dad about Hōkūleʻa's 1976 voyage from Honolua Bay to Tahiti without instruments."
      }
    ]
  },
  story: {
    unitId: "story-aesop-crow-pitcher",
    subjectKey: "literature.aesop-crow-pitcher",
    skillKeys: ["literature.fable.meaning"],
    vocabNotes: [
      { word: "Pitcher", note: "A tall clay jug with a narrow neck for holding water." },
      { word: "Brink", note: "The very top edge where liquid can finally be reached." }
    ],
    layers: [
      {
        title: "The Crow and the Pitcher",
        phrases: [
          "A thirsty Crow found a tall clay pitcher with a little water at the bottom, too low for his beak to reach.",
          "He tried to push the heavy pitcher over with all his strength, but it would not budge.",
          "At last he picked up small pebbles one by one and dropped them in until the water rose to the brink and saved his life."
        ],
        question: "When brute strength failed to tip the heavy pitcher, what solved the Crow's problem?",
        accepted: ["dropping pebbles one by one to raise the water", "patience and clever thinking", "adding stones until the water rose"],
        hints: [
          "Pushing harder didn't move the jug at all—what did the Crow change instead of pushing?",
          "What happened to the water level each time a pebble sank to the bottom?"
        ],
        handoff: "Tell this three-sentence fable back in your own words at dinner and ask what Aesop meant by 'little by little does the trick.'"
      },
      {
        title: "Force Versus Patience",
        phrases: [
          "Notice that one pebble alone barely moved the water a hair's breadth—if the Crow had quit after three pebbles, he would have thought his plan wasn't working.",
          "Many real problems look immovable when attacked all at once, yet yield to small, patient steps that stack up."
        ],
        question: "Why would the Crow have failed even with the right idea if he had stopped after dropping just two pebbles?",
        accepted: ["two pebbles would not raise the water enough", "each pebble only raises it a tiny bit", "it took many small steps stacked together"],
        hints: [
          "How much did a single small stone move the water level?",
          "What made the water finally reach his beak—one giant stone, or patience across many small ones?"
        ],
        handoff: "Ask Mom or Dad about a time in their own life when brute force failed and patient small steps worked."
      }
    ]
  }
};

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
    <h2 id="headline">Your Canoe Has $24</h2>
    <p id="rumor-line" class="phrase">Rumor from Hilo: ʻuala sells for $5 a crate tomorrow.</p>
    <div class="goods" id="goods-grid"></div>
    <div id="trade-panel" style="margin-top:14px;"></div>
    <div id="feedback" class="clue" style="display:none;"></div>
  </div>
  <script>
    const GOODS = [
      { id: "kalo", name: "Kalo (Taro)", price: 3, maxCrates: 6 },
      { id: "uala", name: "ʻUala (Sweet Potatoes)", price: 4, maxCrates: 5 }
    ];
    let revision = 0;
    let booted = false;
    let state = { money: 24, selectedGood: "uala", crates: 4, countStep: 0, tradesDone: 0 };
    let openedAt = Date.now();

    function currentGood() { return GOODS.find((g) => g.id === state.selectedGood) || GOODS[0]; }
    function readableLines() {
      const g = currentGood();
      return [{
        id: "boat.trade",
        label: "Current Trade",
        text: "You have $" + state.money + ". Rumor from Hilo: ʻuala sells for $5 a crate tomorrow. Buy " + state.crates + " crates of " + g.name + " at $" + g.price + " each. What do you owe the trader?"
      }];
    }
    function render() {
      document.getElementById("headline").textContent = "Your Canoe Has $" + state.money;
      const grid = document.getElementById("goods-grid");
      grid.innerHTML = "";
      GOODS.forEach((g) => {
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
        '<div class="question-box">Buy ' + state.crates + " crates of " + g.name + " at $" + g.price + " each. Tell the trader what you owe.</div>";
      document.getElementById("crate-slider").oninput = (e) => { state.crates = Number(e.target.value); state.countStep = 0; sync(false); };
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
      const map = { zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, twelve:12, fifteen:15, sixteen:16, eighteen:18, twenty:20, "twenty four":24 };
      const cleaned = raw.toLowerCase().replace(/[$,.]/g, "").trim();
      const digits = cleaned.match(/\\d+/);
      if (digits) return Number(digits[0]);
      for (const [w, v] of Object.entries(map)) if (cleaned.includes(w)) return v;
      return NaN;
    }
    function showFeedback(t) { const el = document.getElementById("feedback"); el.style.display = "block"; el.textContent = t; }
    window.addEventListener("message", (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg.type !== "string") return;
      if (msg.type === "kernel:boot") {
        booted = true;
        revision = msg.payload.revision || 0;
        if (msg.payload.state && typeof msg.payload.state.money === "number") state = { ...state, ...msg.payload.state };
        openedAt = Date.now();
        sync(true);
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
          state = { ...state, money: state.money >= expected ? state.money - expected + state.crates * 5 : state.money, tradesDone: state.tradesDone + 1, countStep: 0 };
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
              skillKeys: ["math.times-3-4"],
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
    tagline: "Perspective & the Vanishing Point",
    skillKeys: INQUIRY_UNITS.look.skillKeys,
    unit: INQUIRY_UNITS.look,
    srcDoc: buildInquirySrcDoc("Look", "look", INQUIRY_UNITS.look),
  },
  {
    id: "wonder",
    word: "Wonder",
    tagline: "Pāhoehoe & ʻAʻā on Kīlauea",
    skillKeys: INQUIRY_UNITS.wonder.skillKeys,
    unit: INQUIRY_UNITS.wonder,
    srcDoc: buildInquirySrcDoc("Wonder", "wonder", INQUIRY_UNITS.wonder),
  },
  {
    id: "listen",
    word: "Listen",
    tagline: "A Musical Round (WebAudio)",
    skillKeys: INQUIRY_UNITS.listen.skillKeys,
    unit: INQUIRY_UNITS.listen,
    srcDoc: buildInquirySrcDoc("Listen", "listen", INQUIRY_UNITS.listen),
  },
  {
    id: "world",
    word: "World",
    tagline: "Polynesian Star Compass & Map",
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
    tagline: "Kawaihae Dock (3s & 4s)",
    skillKeys: ["math.times-3-4"],
    srcDoc: BOAT_SRCDOC,
  },
];

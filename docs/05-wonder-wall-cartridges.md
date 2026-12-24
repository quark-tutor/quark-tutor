# 05 — Wonder Wall Cartridges (`Look · Wonder · Listen · World · Story`)

**Core Philosophy:** Foster real learning through curiosity and Crystallized Intelligence inside each child's Zone of Proximal Development—never through classroom-style dictation.

---

## 1. The Five Single-Word Inquiry Cartridges (Plus `Boat`)

Single words carry clear, unpretentious weight on a child's screen. Rather than claiming to carve human knowledge into rigid academic silos, these five Inquiry Cartridges ensure a varied daily table of doorways while retiring v1's weakest format (LLM-improvised `Puzzle` riddles):

| Cartridge ID | Screen Word | What Opens the Door | Key Upgrade from Quark v1 |
| :--- | :--- | :--- | :--- |
| `look` | **Look** | A painting, print, photograph, object, diagram, or architectural work—observation before explanation, naming one real concept you can see in it. | Image-first inspection; Kernel deduplication ensures `Look` and `World` never write the same topic in the same week. |
| `wonder` | **Wonder** | How and why things work—across nature, machines, everyday life, and modern technology—pairing mechanism with who it helps. | Prediction before reveal; grows naturally into systems, experiments, and modern tech/AI concepts. |
| `listen` | **Listen** | Music, instruments, rhythm, spoken craft, and natural soundscapes, with one named musical or acoustic idea to hear. | Pairs public-domain recordings with an optional in-cartridge WebAudio note/rhythm engine so lessons never stall on Commons copyright gaps. |
| `world` | **World** | Real people, places, decisions, and turning points—broad enough to hold both **history and geography** (plus how human societies and situations work). | Replaces `Then`; frees fables/poems into `Story` and anchors historical/geographic ideas in space and time. |
| `story` | **Story** | Real fables, myths, parables, poems, and living book excerpts—rich enough to yield new meaning as a child's crystallized intelligence grows. | Brand-new home for literature and language (no forced museum photo; synchronized read-along + retelling/meaning). |

*(Beside these five Inquiry Cartridges sit deterministic, simulation-verified skill Cartridges—starting with **`Boat`** (*The Trading Boat*) for multiplication, and expanding to future math/logic games only when backed by rule-verified engines rather than improvised LLM text riddles.)*

---

## 2. Interest-Led Depth, Not Hardcoded 4-Layer Dictation

In Quark v1, every card was hardcoded to exactly 4 mandatory layers (`check (layer between 1 and 4)`). That forced every child to march through 4 questions on `Listen` even when their real curiosity that afternoon wanted to go 8 steps deep into `Story`.

In `quarktutor.org`, **depth is open-ended, voluntary, and measured empirically rather than guessed in advance**:

```mermaid
flowchart LR
  L1["Layer 1 (Self-Contained Doorway Beat)"] -->|"Child satisfied: moves on cleanly"| Wall["Back to Wall (Zero penalty)"]
  L1 -->|"Child curious: Go Deeper"| L2N["Layers 2..N (Variable length, 3 to 6+ steps)"]
  L2N -->|"Still pulling the thread"| Related["Closely Related Unit (Pre-gated Commons rabbit hole)"]
  L2N -->|"Reaches edge"| Person["Handoff Question for Mom or Dad"]
```

### How the Schema & Payload Support Evolution Without Migrations
Because `curriculum_units.payload` is validated JSON inside our fixed [02-kernel-cartridge-contract.md](02-kernel-cartridge-contract.md), an Inquiry Unit carries:
1. **`layers: Layer[]` (Variable length `1..N`, never hardcoded to `4`):**
   - **Layer 1** always delivers a complete, named idea on its own—so a child who stops after Layer 1 on `Listen` still got something real, with zero nagging.
   - **Layers `2..N`** step progressively deeper up the ZPD ladder (authoring 4 layers initially as a baseline and expanding to 6+ wherever children keep pulling).
2. **`related_skill_keys: string[]` / `related_unit_ids: uuid[]` ("Next Door Deeper"):**
   - Because the Shared Commons holds thousands of pre-gated units (unlike v1's 1-week single-family pantry), a child who finishes all layers of a `Story` or `Wonder` unit and *still* wants more can tap straight into a **closely related unit** already cleared by their family's Policy Gate.
3. **Empirical Feedback Over Pre-Emptive Guessing (`learning_events.telemetry`):**
   - Every turn logs `{ layer_reached, layers_available, chose_deeper: boolean, branched_related: boolean }` alongside 2-week delayed recall.
   - Over thousands of sessions, the data will show directly where children stop at Layer 1, where they hit Layer 4 wishing for Layer 6, and where branching to a closely related topic beats linear depth.

### When a Child Avoids a Tile: Lower the Doorstep, Never Mandate
Locking a favorite Cartridge (*"Finish math before you can open Story"*) turns curiosity into hostage negotiation and teaches resentment toward the hard subject. When a child repeatedly skips an enabled Cartridge, the Kernel never mandates—it **makes the avoided tile easier to approach**:
1. **Shrink the first step:** Step down the ZPD rung slightly and keep Layer 1 short and concrete—just taking one honest look is enough to break avoidance.
2. **Lead with their strongest lens:** Open the avoided Cartridge through whichever Lens (`build`, `story`, `humor`, `explore`) the child has been pulling deepest on elsewhere that week.
3. **Recycle unseen units & tell parents plainly:** Unopened units stay available for a future week rather than expiring unseen, and persistent avoidance is reported plainly in the Sunday digest so Mom or Dad—not a screen lock—decides whether to sit beside them for two minutes.

**How it is built (23 Dec 2026, `kernel/planner/`):** a tile skipped on 3 active days opens Layer 1 with the unit's shorter `doorstepPhrases` when it has them, and prefers a unit in the lens where the child has chosen *Go deeper* most often. Unopened units come back; finished ones do not. Two units that share a subject tag are never on one child's wall in the same week. The Sunday digest is not built.

---

## 3. Keeping What Proved True in Quark v1

All six hard-won card rules from Quark v1 carry straight forward into `Look`, `Wonder`, `Listen`, `World`, and `Story`:
- **Name the idea consistently** (*"Perspective"*, *"Buoyancy"*, *"Pāhoehoe"*), and never make recalling the vocabulary word itself the quiz question.
- **Question before answer:** Give the child what they need to work it out, never state the answer first, and restate an earlier layer's conclusion plainly before building the next layer on it.
- **Hints are clues after an honest try**, judged semantically in `< 1.5s` (`right | close | hint | not_yet | not_a_guess`), with the final step always handing off to a real person at home.
- **Lenses open the door only where they naturally fit** (banning pasted-on stock openers).
- **Effort words, never brilliance words**, and zero nicknames inside card text or TTS audio.

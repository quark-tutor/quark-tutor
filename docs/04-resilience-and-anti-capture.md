# 04 — Resilience & Anti-Capture Charter ("Surviving the Eye of Sauron")

As long as Quark is tiny, nobody in the education or ed-tech industry cares. If `quarktutor.org` succeeds—helping hundreds of thousands of children learn faster and deeper at **\$0 cost** than \$30B ed-tech contracts and entrenched bureaucracies—powerful interests will inevitably attack it, almost always claiming they are acting *"for the protection of children."*

Quark's defenses cannot rely on PR spin or legal war chests. **The defenses must be structural, architectural, and verifiable in code from Day 1.**

---

## 1. The Five Predictable Attack Vectors & Our Built-In Defenses

### Attack 1: "They Are Harvesting Children's Voices and Personal Data!"
- **Architectural Defense:**
  - **Zero names on kid screens or prompts:** Cartridges and AI prompts never receive a child's name, full birth date, photo, school, or address.
  - **Voice stays inside the home:** Primary Hold-to-Talk runs **on-device via WebGPU** inside the iPad's browser—meaning the child's voice clip literally never crosses the network. Any cloud fallback on older devices processes anonymous 16 kHz PCM in memory under Zero Data Retention and discards it immediately.
  - **Parent-directed at home, never sold to school districts:** By serving parents directly at home at \$0 rather than signing school-district procurement contracts, Quark stays completely outside school-board procurement politics and district data honeypots.

### Attack 2: "It's an Ideological Indoctrination Engine!" (From Either Political Pole)
- **Architectural Defense:**
  - **Radical Transparency on the 24 Disputed Points:** Quark takes **no secret editorial stance** on religion, origins, politics, or contested framing. Every sensitive topic is explicitly tagged, Community Packs cite official published sources, anyone can fork a pack, **any guardian can blackball any topic unilaterally**, and **nothing goes live on a child's tablet without a guardian's explicit tap**—backed by an immutable family audit log.
  - When a critic claims *"Quark teaches children X,"* the verifiable answer is always: *"Parents choose how contested topics are framed or blackballed in their own home; Quark never overrides Mom and Dad."*

### Attack 3: "Screen-Time Brain-Rot / Replacing Human Relationships!"
- **Architectural Defense:**
  - **Anti-Engagement by Code:** No streaks, no push notifications, no infinite feeds, no leaderboards, no autoplay, no outbound links, and automatic calm session-end when a child rushes.
  - **Designed to Hand Off to Humans:** Every Cartridge's help ladder ends not with the screen giving the answer, but with *"Ask Mom or Dad about this at dinner"*—reinforcing parents as the primary teachers rather than replacing them.

### Attack 4: Copyright Lawfare from Textbook & Media Cartels
- **Architectural Defense:**
  - **Zero Scraped Textbooks:** Lessons and problems are authored from uncopyrightable historical/scientific facts and mathematical structures—never copied or paraphrased from commercial curricula or copyrighted worksheets.
  - **Machine-Verified Media Provenance:** Every image and recording in `content_items` must carry a machine-verified `CC0`, `Public Domain`, or explicit open license fetched directly from museum/Wikimedia APIs, with full attribution preserved.

### Attack 5: Financial Chokepoints, Deplatforming, or Institutional Capture
- **Architectural Defense:**
  - **No Equity to Buy, No Revenue to Corrupt:** Organized strictly as a zero-profit public good (MIT code + CC BY 4.0 curriculum, zero investor shares, zero paid tiers, zero ads). Nobody can acquire Quark and put up a paywall.
  - **Graceful Zero-Dollar Mode:** Even if API grants were cut off tomorrow, client-side simulation Cartridges (*Trading Boat* and its successors), on-device WebGPU STT, deterministic answer rules, and static R2/mirror archives keep working at near-zero cost.
  - **Hydra Forkability:** Because the entire Kernel, every Cartridge, and the shared `curriculum_units` archive are open-licensed and self-contained, if `quarktutor.org` were ever targeted or taken offline, any homeschool co-op, library, or parent collective anywhere in the world can stand up a full mirror from git in minutes.

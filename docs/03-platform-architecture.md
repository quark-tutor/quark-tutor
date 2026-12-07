# 03 — Platform Subsystems & Million-Student Voice Architecture

## 1. Five-Minute Parent Onboarding & Champion Skill Search
1. **Magic-link / Passkey sign-in** creates `families` + first `guardians` row; co-guardian invite preserves equal say and independent blackballs.
2. **Values & Conduct Quick-Start** pre-fills the 24 controversial points from a Community Pack + political lean (or conservative-safety `parent_led` defaults).
3. **Parent-only Child Profile** stores `nickname` strictly for `/parent` tabs and digest emails, plus `birth_month`, `reading_band`, and `careful_about`.
4. **Skill Search ("Recommend What Works, Replace When Beaten"):** Searching `"times tables 3-4"` queries `skills` and recommends `skills.recommended_cartridge_id`—the proven delayed-recall champion (e.g., *Trading Boat*). When a community Cartridge beats the champion on real 2-week retention after full review, the recommendation updates.
5. **Instant Day-1 Queue + 6-Digit Pairing:** Immediately queues undisputed (`values_points = []`) starter units for a guardian's *"Looks good"* tap so the child's paired tablet works within 5 minutes of signup rather than waiting for Sunday.

---

## 2. Write Once in the Commons, Gate Per Family
- **90%+ of lessons (`values_points = []`)** are drafted, fact-checked, and synthesized into MP3s **once** in `curriculum_units`.
- **~10% of lessons touching disputed points** carry explicit cited perspective variants (`several_fairly`, `family_tradition`, `omitted`).
- **Weekly family assembly takes milliseconds of SQL, not 20-minute crons:** Deterministic code enforces `blackballs`, `never`, and `from_age` for \$0; LLM Policy Gate verdicts are cached by `(unit_id, policy_hash)`, firing live calls only when a family wrote custom free-text cautions (`statement`, `note_to_tutor`, `careful_about`).

---

## 3. Dual-Door Contributor Pipeline (Zero DevOps, Zero ToS Gray Areas)
- **Browser Workshop (`quarktutor.org/contribute`):** Non-GitHub contributors copy a self-contained Guided Task (with pre-fetched Wikipedia/museum citations) into their own personal Claude/ChatGPT/Gemini session, review it, paste JSON back, preview the live iPad tile in-browser, and submit for blind quorum verification + canonical gate.
- **1-Command Local Sandbox (`npx @quarktutor/studio`):** Builders create new Cartridges against the local mock Kernel + Simulated-Student runner with zero Supabase/Vercel setup. **Nothing reaches children until full maintainer code, safety, and `skills` review passes.**

---

## 4. Voice Scaling (`say` & `hear`) from 1 Child to 3.5 Million

### Read-Along Speech (`say`): Zero-Egress CDN + Phonetic Pronunciation Lexicons
- **Cloudflare R2 + Tablet Cache API:** Moving MP3s and museum images off Supabase Storage onto R2 eliminates download egress fees (\$0/GB vs. \$0.09/GB).
- **Hawaiian (`ʻŌlelo Hawaiʻi`) & Proper-Noun IPA Lexicon:** Synchronous Chirp 3 HD synthesis accepts SSML `<phoneme alphabet="ipa">` / `customPronunciations`. The Kernel preprocesses Hawaiian words (*Hawaiʻi*, *Kīlauea*, *pāhoehoe*, *ʻaʻā*, *kalo*, *Lā Kūʻokoʻa*) into clean IPA while keeping authentic spelling and phrase-level read-along highlighting on screen.

### Hold-to-Talk (`hear`): No Answer-Key Biasing + Two-Tier Hybrid
- **Pedagogy Invariant (Rule 3):** Neither on-device STT nor cloud fallback is ever given a question's accepted answers—preventing STT from snapping a mumbled wrong guess into the right answer.
- **Primary Tier — On-Device WebGPU (`Moonshine Base` / `Whisper Base` in a Web Worker):** Downloads once (~60 MB quantized ONNX cached in browser storage), runs on the iPad's GPU in `< 300 ms` at **\$0.00/month** for millions of kids, and keeps the child's voice 100% inside the house.
- **Fallback Tier — Cloud Whisper Large V3 Turbo (Zero Data Retention):** Automatic fallback for older budget tablets without WebGPU at ~\$0.00067/min (~3¢/child/month, **24x cheaper** than Google Chirp 3's \$0.016/min).

---

## 5. Hard Financial Circuit Breakers
- Per-device and global daily spend ceilings enforced before any paid API call fires.
- Automatic graceful fallback to \$0 deterministic `judgeGuess()`, cached R2 audio, and client-side simulation Cartridges—so a sudden wave of 100,000 students never produces an unbounded bill or a dead screen.

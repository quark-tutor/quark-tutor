# 01 — 30,000-Foot Blueprint (`quarktutor.org`)

**Goal:** Build `quarktutor.org` as a clean-slate, zero-profit, multi-family tutoring platform where any parent can sign up, choose which Educational Cartridges belong in their child's tutor, and pair a tablet in five minutes—and where friends, educators, and developers can safely contribute spare AI capacity without touching Supabase, Vercel, or Terms of Service gray areas.

---

## 1. Founding Decisions

1. **Clean Start over Retrofit:** `quarktutor.org` starts cleanly around the Kernel + Cartridge contract while the first family's v1 prototype continues running undisturbed until parity is proven.
2. **Everything on the Child's Screen Is a Cartridge:** The Kernel owns identity, family beliefs, tablet pairing, voice, and learner state; every learning activity (*Wonder Wall* card modes, *Trading Boat*, future math circles, science labs, reading studios) is a self-contained Cartridge that parents can add or remove from their lineup.
3. **One Fixed Data Contract (Zero Schema Migrations per Cartridge):** Every Cartridge maps onto at least one canonical entry in the shared `skills` catalog and persists exclusively through six fixed Kernel database primitives ([02-kernel-cartridge-contract.md](02-kernel-cartridge-contract.md)).
4. **True Browser Isolation From Day One:** Cartridges run inside `<iframe sandbox="allow-scripts">` (opaque `null` origin, `CSP: default-src 'none'; connect-src 'none'`) and communicate strictly via a typed `postMessage` bridge.
5. **Zero Nicknames on Kid Screens or Audio:** Child nicknames exist strictly on `/parent` so guardians know whose tab they are reading—never inside prompts, Cartridge screens, or spoken audio. Every TTS MP3 is therefore 100% identical and cacheable across all children globally.

---

## 2. System Topology

```mermaid
flowchart TB
  subgraph Users["quarktutor.org — Entry Points"]
    direction LR
    ParentUI["Parent App (5-min signup, values, skill search, Sunday tap)"]
    KidUI["Paired Kid Tablet (6-digit code, Kernel read-along & Talk bar + Cartridge canvas)"]
    StudioUI["Contributor Studio (Browser paste-studio OR 1-command local sandbox)"]
  end

  subgraph Kernel["1. Trusted Kernel (Small, Centrally Guarded)"]
    direction LR
    Vault["Multi-Family Vault (Per-family RLS + minimal PII)"]
    Board["Daily Wall Composer (Rotates enabled Cartridges + skill edge)"]
    Bridge["Strict postMessage Host (null-origin iframe, connect-src 'none')"]
    Bus["Governed Services (say/hear voice, judgeTurn, tutorTurn, Policy Gate)"]
  end

  subgraph Lineup["2. Educational Cartridges (Parent-Selected, Fully Reviewed)"]
    direction LR
    Cards["Inquiry Card Cartridges (Defined in dedicated taxonomy pass)"]
    Boat["Trading Boat Cartridge ('The sum is the move')"]
    Future["Future Math Games, Labs & Socratic Studios"]
  end

  subgraph Pipeline["3. Verification & Open Commons (100% ToS-Pure)"]
    direction LR
    SimCI["Automated Checks, Full Human Review & Simulated Students"]
    Commons["Shared Curriculum, Media & Global R2 Audio Pool"]
  end

  ParentUI --> Kernel
  KidUI <--> Bridge
  Board -->|"mounts today's enabled tiles"| Bridge
  Bridge <-->|"typed RPC only (no cookies, no mic, no network)"| Lineup
  Bridge --- Bus
  StudioUI --> SimCI
  SimCI --> Commons
  SimCI --> Lineup
  Commons --> Board
```

---

## 3. Build Sequence

1. **Slice 1 — iPad Voice, Read-Along & Sandbox Spike (Current):** Prove strict `<iframe sandbox="allow-scripts">` Cartridge isolation, phrase-level read-along + Hawaiian IPA pronunciation lexicon on Chirp 3 HD Sulafat, and head-to-head Hold-to-Talk STT (On-Device WebGPU *Moonshine* / *Whisper* in a Safari Web Worker vs. Cloud Whisper Turbo and Chirp 3) on a real iPad over HTTPS.
2. **Slice 2 — Kernel Storage & *Trading Boat* Cartridge Parity:** Wire the fixed Postgres schema (`0001_kernel_foundation.sql`), port *Trading Boat* onto `cartridge_states` + `learning_events` + `skill_states` inside the strict iframe sandbox, and ship the Simulated-Student test runner.
3. **Slice 3 — Inquiry Card Research & Cartridges:** Conduct dedicated research on the learning universe and Wonder Wall card types, then implement them as first-class Cartridges backed by the Shared Curriculum Pool.
4. **Slice 4 — 5-Minute Multi-Family Onboarding & Contributor Studio:** Ship `/parent` signup, skill-based Cartridge search, 6-digit iPad pairing, Sunday *"Looks good"* tap, and `quarktutor.org/contribute` for first pioneer families.
5. **Slice 5 — High-Reasoning Studios & Empirical Flywheel:** Add non-profit grant funding spine, Socratic studios (`tutorTurn`), and opt-in 2-week delayed-recall comparisons across methods.

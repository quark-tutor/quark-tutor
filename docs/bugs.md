# Bugs

Every open bug in `quark-tutor`, newest at the top, added only by `/wwc:bugs` or by the planning chat on Brandon's word (`../working-with-claude/docs/working-with-claude.md`, *One voice*). Code logs anything it spots during a job under *Found, not built* in that job's report file, never here.

Format: `- <date>, <where> (<phase N or tooling>): <what happened>; expected: <what should have happened>. <File, if any.> Size: <minutes, an hour, a job>.`

This repository is public: save no screenshots and never name a child.

## Bugs

- 7 Dec 2026, Wonder Wall TTS (`phase-1`): Chirp 3 HD (`Sulafat`) mispronounces ʻŌlelo Hawaiʻi words (`pāhoehoe`, `Kīlauea`, `Hōkūpaʻa`, `Honolua`) due to non-`en-US` IPA length symbols and missing stress/lexicon entries; expected: verified, natural pronunciation on Hawaii-specific lessons before family changeover. `kernel/speech/pronunciation.ts`. Size: a job.

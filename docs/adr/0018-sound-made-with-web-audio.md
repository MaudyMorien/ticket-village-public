# 0018. Sound is made with Web Audio, without sound files

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The stand-up bell and the chime of a waiting helper are signals you should hear, and small sounds and a quiet tune make the village feel alive. Sound files would have to be made or licensed, shipped and loaded, and the project has no runtime dependencies ([ADR 0007](0007-no-runtime-dependencies.md)) and no redistributable art beyond its own.

## Decision

All sound is synthesised in the page with the Web Audio API (`client/sound.ts`): bell strikes from the partials of a real bell, chirps and clicks from oscillators, a page turn from filtered noise, and a generative tune (chords, a picked arpeggio, a soft pentatonic melody) that plays duller at night. Effects and music have their own gain, so they can be balanced and switched separately. Sound is on by default; music is off by default.

Browsers only allow sound after a click or key on the page. Until then the audio context waits; the bell and a waiting chime are queued and play at your first click, and the music button says it waits for a click instead of switching off.

## Consequences

- No sound files, no licences, nothing to download.
- Changing a sound means changing code, and it sounds like a synthesiser, not like a recording.
- After a reload nothing plays until you click; a bell that rang meanwhile is not lost.

# Narration and captions

## When to use
Stage 5. Make narration audio, get word timings, and make sure captions match what is heard.

## What drives what
- Audio comes from `audio[]` tracks. Scene `narration` text is documentation only.
- Captions come from `words[]` (`{text,start,end}` seconds, sorted, non-overlapping). Editing text in the studio does not
  regenerate speech or timings. Change the script, regenerate the audio, then regenerate `words`.

## Producing the voice
| Option | How | Notes |
|---|---|---|
| Offline demo voice | `python3 workers/prepare_demo.py` (FFmpeg Flite) | robotic; fine for pipeline tests |
| ElevenLabs | `packages/audio/adapters.py: elevenlabs(text, voice_id, out)`, needs `ELEVENLABS_API_KEY` | **sends the script to a third party and costs money: ask first** |
| Voicebox | `voicebox(text, out)`, needs `VOICEBOX_COMMAND` with `{text}` and `{out}` placeholders | local command, your configuration |
| A human recording | any FFmpeg-readable file | best quality; align it |
Provider integrations are untested in this repository: run one scene first and listen.

## Getting word timings (best to worst)
1. **WhisperX forced alignment** (`whisperx(audio, out_dir)` then `extract_whisperx_words(json)` in `packages/audio/adapters.py`).
   Write the result to `words`, set `alignment:"verified"` only after you spot-check at least five words against the audio.
2. **Speech-activity refinement**: `npm run align -- projects/<id>.json`. Measures when speech is audible, maps phrases to the
   measured runs, spreads words by syllable weight. Sets `alignment:"refined"`. It prints before/after sync metrics. On the bundled
   demo it raised the share of caption words overlapping speech from 87.5% to 96.7%. It is not word-accurate.
3. Sentence-proportional estimates (`alignment:"estimated"`): only for drafts.
Pass `--audio <file>` to align against a specific narration track; by default it uses the project's first audio track.

## Caption rules
- 16:9: <= 7 words and <= 2 lines per caption group; 9:16: <= 4 words. `npm run qa` reports groups that wrap past two lines.
- A caption group breaks at sentence punctuation, after `maxWords`, or across a >0.45 s pause.
- Keep captions out of the provenance line: the renderer places credits above the caption band, so do not add layers there.
- Sidecars: `.srt`, `.vtt`, `.ass` are written next to a native full render.

## Verifying sync
`npm run qa -- <video> <project.json>` reports `sync`: `words_overlapping_speech` (aim >= 0.9), `speech_without_caption`
(aim < 0.1) and `best_lag_ms` (|lag| > 120 ms with a better score means captions are early/late). These compare caption windows with
measured speech energy: they catch gross drift, not a mis-timed word. A human must still watch a minute of the film with sound.

## Quality gate
- `alignment` honestly states how timings were obtained; the final report repeats it.
- QA sync thresholds met, or each failure explained.
- Music is quiet under speech and there is no clipping (`peak_db < -0.1`).

## Common failures
- Aligning against a mix where music is as loud as the voice (the speech detector then follows the music). Use a narration stem.
- Setting `alignment:"verified"` after running the refiner. It is `refined` until forced alignment confirms it.
- Re-recording a line but keeping old word timings.

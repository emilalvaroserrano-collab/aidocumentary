# Render and delivery

## When to use
Stages 6-8. Turn a validated project into reviewable drafts, then a native production render and its deliverables.

## Render ladder (cheapest first)
| Goal | Command | Notes |
|---|---|---|
| Look at one frame | `npm run render -- --project projects/<id>.json --still --frame 800 --out exports/f.png` | ~15 s incl. bundling |
| One scene, native | `npm run render -- --project projects/<id>.json --scene scene-05` | MCP `render_scene` |
| Smaller native draft | `npm run render -- --project projects/<id>.json --preview` | 2/3 resolution, every frame rendered |
| Frame range | `... --range 780:809` | 0-based inclusive global frames |
| Accelerated draft | `npm run accelerated -- projects/<id>.json exports/draft.mp4 3` | samples 3 frames/s and interpolates: **a draft, not a native render**; needs a `role:"mix"` audio track |
| Production | `npm run render -- --project projects/<id>.json --out exports/<id>.mp4 --concurrency 4` | every frame native |
Add `--cache` to skip a render whose project, asset bytes, settings and component source are unchanged.
Codecs: `--codec h264|h265|prores`; only 1080p H.264 is exercised by tests, so QA anything else.

## Speed (measured, 4 vCPU CPU-only container, Chromium software GL)
About 6 frames/s at 1080p on the heaviest scene type (3D), about 6.5 frames/s at 720p. Plan a full 60 s film at roughly 5 minutes.
Your hardware will differ: time a 60-frame `--range` first and extrapolate.

## Through the API / MCP
`render_documentary`, `render_scene`, `render_status`, `cancel_render`. Jobs snapshot the project at submission; there is one worker
and an in-memory queue, so a server restart forgets jobs (re-submit). Poll `render_status` every few seconds, not in a tight loop.

## After the render
1. `npm run qa -- exports/<id>.mp4 projects/<id>.json` (read the JSON, not just the status).
2. `npm run contact-sheet -- exports/<id>.mp4 projects/<id>.json`, then **look at it**.
3. Confirm the `.srt/.vtt/.ass` sidecars exist next to the MP4.

## Deliverables checklist
Final MP4 and `.render.json` sidecar; SRT/VTT/ASS; `projects/<id>.json`; `*.qa.json`; contact sheet; provenance (asset records in the
project, `assets/SOURCES.json` where used); the review notes and the honest alignment status.

## Reproducibility
`npm run test:e2e` renders sampled frames twice in separate processes and requires identical hashes. That proves repeatability on the
same machine and software. It does not prove identical output on a different OS, GPU or Chromium build.

## Common failures
- Delivering `accelerated` output as final.
- Forgetting that `--preview` changes resolution (QA reads the sidecar to know the expected size).
- Rendering with a stale `public/assets` file: caches key on asset bytes, but a browser/Studio tab may show an old copy.

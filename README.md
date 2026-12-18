# AI Documentary Engine · v0.1.0

A local-first, TypeScript/React/Remotion/Three.js documentary rendering toolkit. The renderer accepts a validated timeline, renders frame-dependent components, and exports film + captions. No AI image or video-generation provider is needed.

The bundled test project, **Apollo 11 — The Moon Within Reach**, is a 60-second, ten-scene documentary using NASA archival photographs (see `assets/SOURCES.json`), illustrative procedural graphics, locally synthesized narration, an original procedural score, and timed captions. NASA imagery is used for historical context, not to imply endorsement.

The GitHub checkout stores the bundled demo master as compact MP3; `workers/prepare_demo.py` regenerates the uncompressed WAV master and all three audio stems locally. The original uncompressed assets are also in the delivered source archive.

## Layered movie editor

The timeline sits below the program monitor. Drag the playhead or ruler to scrub, use Space for playback and the arrow keys to step one frame. Select a clip to open its inspector. Drag a picture or 3D shot to move its scene, including attached titles, effects and overlays. Audio and word timestamps stay on the master clock. Check the timeline for gaps after moving shots. Split cuts the visible scene at the playhead.

Use **+ Layer** to add text, a rectangle or a project image or video. Drag the clip body to move it within the shot. Trim its edges to set the in and out points. The same handles adjust titles, effects, scene boundaries and audio. Visibility, mute and timing are saved in project JSON. Timing locks and undo history belong to the current session. Each audio track gets a waveform and volume and fade controls. The demo contains a single premixed master.

### Shot direction and rendering

Select **Direct scene** to review and apply a JSON shot proposal. The hosted editor can copy a prompt and accept a pasted response. The local API discovers Ollama models at `GET /api/direct/models` and requests shot settings at `POST /api/direct`. The default Ollama address is `http://127.0.0.1:11434`, configurable with `OLLAMA_URL`. The director accepts only validated camera movement, strength, field of view, lighting, effect and transition values. It cannot supply executable scripts or change the render backend.

Open **3D scenes → Blender · Orbit** in the Apollo studio demo. Three.js provides interactive previews. The local native worker runs Blender Python with Cycles for the orbital and lunar surface presets, then Remotion composites the PNG frames, overlays, effects, captions and audio. The two renderers share timing, camera controls and scene parameters. Materials and lighting differ. These presets are illustrative reconstructions.

Install Blender 4.3 with Cycles on the rendering host, on PATH or at the standard macOS app location. Override the executable with `BLENDER_BIN`. The studio defaults new 3D shots and its demo to Blender. Existing JSON without a backend retains Three.js rendering. For a native Blender shot set `"direction":{"backend":"blender","move":"push","strength":0.12,"lens":42,"light":1}` on a `three` scene. Lens is vertical field of view in degrees. Use `params.mode` of `orbit` or `surface`. Custom glTF assets require the Three.js backend. Native jobs generate only frames in the requested range. Preview and accelerated drafts use Three.js. Use native final rendering for the edited audio mix and captions.

## Quick start (macOS, Linux)

Prerequisites: Node 24+, npm, FFmpeg and FFprobe on PATH; Python 3 with NumPy/Pillow if running the audio/QA helpers. Linux can use the bundled npm Chromium dependency; on macOS the renderer selects installed Google Chrome or can accept `CHROME_BIN=/path/to/chrome`.

```sh
npm ci
python3 -m pip install -r requirements.txt
npm run build
npm run api
```

Open http://localhost:4174. The built studio is served by the local API. It includes the timeline, real audio waveform, scene inspector, JSON import/export, preview, project version history, and render controls. The server binds to loopback by default; it is not an authenticated multi-user cloud deployment.

```sh
npm test                      # fast unit tests (timeline, schema, validator, registry, skills)
npm run test:e2e              # starts the API, cancels jobs, drives MCP, renders frames twice and compares hashes
npm run validate -- projects/apollo11.json   # structured errors/warnings with fixes
npm run align -- projects/apollo11.json      # refine caption word timings against the voice (alignment: refined)
npm run schema                # regenerate schema/project.schema.json from the Zod schema
npm run render -- --project projects/apollo11.json --out exports/Apollo-11-Documentary.mp4
npm run render -- --project projects/apollo11.json --preview
npm run render -- --project projects/apollo11.json --scene scene-05
npm run render -- --project projects/apollo11.json --still --frame 800 --out exports/frame.png
npm run render -- --project projects/apollo11.json --concurrency 4 --cache
npm run accelerated -- projects/apollo11.json exports/Apollo-11-Accelerated.mp4 3
npm run qa -- exports/Apollo-11-Accelerated.mp4 projects/apollo11.json
npm run contact-sheet -- exports/Apollo-11-Accelerated.mp4 projects/apollo11.json
```

The native renderer generates every frame (up to 4K/60fps, dependent on host hardware). On constrained CPU-only hosts, accelerated mode samples at a divisor of output FPS, interpolates between samples using FFmpeg, and burns captions at the output frame rate. It is a draft/presentation option, not equivalent to native temporal sampling. In accelerated mode the bundled project uses its pre-mixed master audio.

For scene-range resumability:
```sh
npm run checkpoint -- projects/apollo11.json exports/Apollo-11-Checkpoint.mp4
```
Completed chunks have cache receipts; the checkpoint concatenation path is an experimental helper. Full native renders are cached by project, asset bytes, render settings, and component source. `--hardware` requests available hardware encoding. VideoToolbox performance is not yet benchmarked on a physical Apple Silicon machine.

## Timeline contract

`packages/timeline/index.ts` owns the Zod schema. Project width/height/fps/duration; assets with IDs, media paths, credit, dates and source references; scenes with start/duration/component/transition/params; per-layer keyframes, event triggers by local second or narration word (scene-local time includes `offset`, so split scenes keep one continuous clock; `span` is the original scene length); ordered word timings; audio track placement, role, volume and fades; caption options. All scene IDs and asset references are checked before rendering.

The render frame clock is the only source for animated geometry, camera, effects, transitions, and captions. Overlap is composited in scene order. Split operations create new IDs. Asset paths are relative to `public/`. For a new project, copy media to `public/assets/`, create or import project JSON, render. The studio does not regenerate speech when its narration field changes; regenerate the audio and alignment separately.

## Components

- `title`, `archive`, `newspaper`, `board`, `map`, `chart`, `stickman`, `three`, `video`, `quote`, `endcard`.
- 2D layers: text, image, shape, muted footage, normalized placement, easing keyframes.
- Three.js: procedural orbit and surface/astronaut, moving camera, lighting, stars, GLTF/GLB loader hook, GLSL flame shader. Visuals are schematic; not scientifically accurate models.
- Frame-driven VFX: edge flame/embers, fog gradient, dust, rain, snow, water ripple, grain, glitch. They are lightweight procedural effects rather than a full fluid or volumetric simulation.
- SRT, VTT, ASS sidecars; karaoke captions in the renderer; safe-ish margins and wrapping.

## Audio and alignment

The demo audio was generated with FFmpeg's Flite filter and Python/NumPy. It is a synthetic voice, not a human performance. Its word timestamps are **estimated from sentence timing**, not WhisperX-forced-aligned. `packages/audio/adapters.py` provides an optional ElevenLabs adapter (environment key), a configurable Voicebox command, and WhisperX CLI wrapper/parser; paid/local third-party providers are not configured or verified in this release. `workers/audio_mix.py` mixes any FFmpeg-readable audio, stereo panning, fades, word-time-driven music ducking and peak limiting.

```sh
python workers/prepare_demo.py
npm run audio:mix -- projects/apollo11.json public/assets/master.wav
```

## API

- GET /api/health
- GET /api/components
- GET /api/projects, GET /api/projects/:id
- POST /api/validate ({project}) → `{ok, errors[], warnings[], stats}` with paths and suggested fixes
- POST /api/projects (validated project JSON)
- POST /api/scenes ({projectId, scene})
- POST /api/render, /api/render/preview, /api/render/accelerated, /api/render/scene ({projectId or project, sceneId when applicable, codec, concurrency})
- GET /api/render/status?id=...
- POST /api/render/cancel ({id})
- GET /api/projects/:id/versions; POST /api/projects/:id/restore
- WS /api/events (job updates)

Queue snapshots prevent later project edits affecting queued jobs. Local HTTP only, in-memory job registry and one active worker. The stdio MCP server (`npm run mcp`) exposes `component_registry` (components with parameters and asset requirements), `list_projects`, `get_project`, `validate_project`, `save_project`, `update_scene`, `project_versions`, `restore_version`, `render_documentary`, `render_scene`, `render_status` and `cancel_render` through the API. Tool failures are returned in-band (`isError`) so an agent can read and fix them. JSON-RPC initialization, tool listing and registry calls were smoke-tested. External MCP client interoperability is not yet fully tested.

## Output verification

`workers/qa.py` reads the render sidecar (`<video>.render.json`) so previews, scene renders and frame ranges are judged against what was requested, then checks resolution, fps, **decoded frame count**, duration, codec, audio, decode errors, black segments, peak / true peak / integrated loudness, missing assets, caption time validity, scene coverage, caption line wrapping, provenance fields and **caption-versus-speech sync** (share of caption words overlapping measured speech, uncaptioned speech, best-fit lag). `--strict` exits non-zero unless PASS. The contact-sheet tool samples every scene. None of this replaces human review of facts, aesthetics or word-perfect alignment.

## Alignment status

`alignment` in the project says how far to trust `words`: `none`, `estimated` (sentence-proportional), `refined` (`npm run align`: measured speech-activity runs; improves but is not word-accurate), `verified` (forced alignment such as WhisperX, spot-checked). Only set `verified` after forced alignment.

## Agent skills

`AGENTS.md` and `skills/` teach an AI agent to run the whole pipeline with this engine: brief and script, assets and provenance, timeline JSON, narration and captions, render and delivery, review and QA, plus optional HyperFrames interop. A Claude Code entry skill lives at `.claude/skills/documentary-engine/`. The staged layout is inspired by [OpenMontage](https://github.com/OpenMontageInc/OpenMontage) (AGPL-3.0; nothing copied). [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) is an optional external tool, not a dependency. `npm test` verifies the skills' links, npm scripts and MCP tool names still exist.

## Implementation status

This is a runnable MVP, not the completed eleven-phase production roadmap. Core rendering, timeline and studio are implemented. Advanced physically based simulation (true volumetric fog, cloth, water, IK physics), optical motion blur/true depth of field, comprehensive LUT grading, full multilingual typesetting, robust automated text-overflow and lip/audio alignment QA, per-scene content hashing of shared dependencies, persistent/distributed queue, production MCP compatibility and platform-specific 4K/VideoToolbox benchmarks remain future work. Formats and integrations beyond the exercised 1080p H.264 path are supported by options but not exhaustively tested. See TEST-REPORT.md for actual exercised paths.


## GitHub Pages studio preview

The prebuilt static studio lives on the `gh-pages` branch. Configure Pages to publish that branch from its root. The expected site is https://emilalvaroserrano-collab.github.io/aidocumentary/.

```bash
GITHUB_PAGES=true npm run build
```

This produces a Pages-compatible `dist/` with repository-relative asset URLs. The hosted studio supports preview playback, scene editing, JSON import/export, timeline scrubbing, and bundled sample media. Final video encoding and render workers require the local Node.js/FFmpeg runtime; hosted render controls are disabled. A standard `npm run build` still targets the local server.

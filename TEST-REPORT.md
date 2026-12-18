# AI Documentary Engine: verification record

Environment for everything below: Linux container, 4 vCPU, 15 GB RAM, no GPU, Node 22.23, FFmpeg 6.1, Chromium via Remotion with software GL.
Nothing here was measured on Apple Silicon or any GPU host.

## v0.2 changes: what was verified (this session)

| Area | Change | Evidence |
|---|---|---|
| **Native render** | Full 60 s film rendered **natively: all 1,800 frames, 1920x1080, 30 fps, H.264 + AAC 48 kHz**, 4-way concurrency, **185 s** (9.7 frames/s). The earlier report said this was impractical on CPU-only; it is not on this machine. | `verification/Apollo-11-Native.mp4.render.json`, `verification/Apollo-11-Native.qa.json` |
| **QA on that render** | PASS: 1,800/1,800 decoded frames, 60.011 s, no decode errors, no black segments, peak -2.7 dBFS, true peak -2.4 dBFS, integrated -16.5 LUFS, 0 missing assets, 0 invalid caption times, 0 scene gaps/overlaps, captions 1 line max, provenance complete. | `verification/Apollo-11-Native.qa.json` |
| **Visual review** | Contact sheet inspected by the agent (not a human reviewer). It found two layout defects the automated QA did not: the scene-09 provenance footer hidden behind a caption, and credit lines sitting on photo edges. Both fixed and re-verified in a re-render. | `verification/Apollo-11-Native-Contact-Sheet.jpg` |
| **Caption sync** | New speech-activity alignment (`npm run align`). Measured on all 120 words: words overlapping speech 87.5% -> 96.7%, caption/speech IoU 0.771 -> 0.847, best-fit lag -80 ms -> 0 ms. Marked `alignment:"refined"`, **not verified**: no forced alignment (WhisperX) was run. | `verification/Apollo-11-Native.qa.json` (`sync`) |
| **Browser studio** | Built studio served by the API, opened in headless Chromium at 1440x900: all 10 scenes listed, live preview, waveform and caption track rendered, no page errors, no horizontal overflow. The browser reports one `ERR_ABORTED` on `/assets/mix.mp3` (its own audio-preload cancel; the server answers 200 and 206). Not tested: mobile viewport, playback audio, GitHub Pages deployment after these changes. | smoke run in session; screenshot not committed |
| **Determinism** | 7 sampled frames (2D, 3D, boundary, captions) rendered in two separate processes: identical SHA-256. Same machine and software only; cross-platform equality is untested. | `verification/e2e-test.log` (test 7) |
| **Scene split** | Splitting now keeps one continuous scene clock (`offset`/`span`), unique ids on repeat splits, narration divided by timed words, events preserved across the cut. | `tests/split.test.ts` |
| **Validation** | Structured validator (CLI, `POST /api/validate`, MCP) with fixes; covers schema, missing files, unsafe paths, asset kinds, required assets, provenance, params, gaps, speech rate. | `tests/validate.test.ts`, `tests/e2e/api.test.ts` |
| **Agent surface** | Real component registry with parameters (checked against what the renderer reads); MCP now 12 tools incl. validate/save/scene/restore/cancel; JSON schema generated from Zod with a drift test; agent skills under `skills/` with a test that their links, npm scripts and MCP tool names exist. | `tests/registry.test.ts`, `tests/schema.test.ts`, `tests/skills.test.ts` |
| **Reusability fixes** | `FIELD NOTES`, newspaper masthead/date and map labels were hard-coded to Apollo; now project/scene fields. | `packages/timeline/index.ts` registry |

Test runs on the final code: **28/28 unit tests** and **7/7 end-to-end tests** pass; `tsc` and the Vite build pass
(`verification/unit-test.log`, `verification/e2e-test.log`).

### Findings that corrected earlier assumptions
- Render cancellation while the worker was bundling was suspected to be broken. Measured, the original worker also released the queue in about 0.26 s, so no bug was reproduced. A bounded-exit fallback and a regression test for queue hand-off were added; the test passes on both versions and therefore guards behaviour rather than proving the fallback was necessary.
- The previously delivered 60 s file was an accelerated (3 samples/s, interpolated) draft. It is superseded by the native render above.

### Still not verified
- **Forced word alignment (WhisperX), ElevenLabs and Voicebox adapters:** not run.
- **Cross-platform / cross-GPU determinism, 4K, 60 fps, portrait, square, H.265, ProRes, VideoToolbox, M4 Max benchmark:** not tested.
- **Checkpoint concatenation** (`npm run checkpoint`) was not exercised this session; its audio continuity at chunk joins is unknown.
- **Automated text-overflow / overlap detection:** not implemented. Overlaps were found only by looking at frames.
- **Authenticated or multi-user API deployment, durable job queue:** not implemented.
- **External MCP client interoperability:** only the in-repo stdio client (JSON-RPC) was exercised.
- **Factual accuracy and aesthetics of the film:** need human review; the narration is a synthetic offline voice.
- External repositories OpenMontage (AGPL-3.0) and HyperFrames (Apache-2.0) were read, not vendored or executed; the skills are original text written for this engine.

---

# Earlier record (v0.1.0)

## Exercised functionality
- Node 24 and TypeScript monorepo, React/Remotion/Three.js, FFmpeg/FFprobe.
- 8 automated timeline/subtitle/schema tests passed.
- Production frontend build passed (Vite); no TypeScript errors.
- Browser smoke: 1440x900 desktop, 390px mobile, 10 scene rows, scene selection, project JSON application, preview, no page errors or horizontal overflow.
- API smoke: health, create project, revision save, scene update, restore historical version, queue job, cancel and status.
- MCP smoke: initialization, list tools, registry call (JSON-RPC over stdio).
- Native 3D Remotion test clip: 1920×1080, H.264 30 FPS, 30 frames, AAC audio, unique decoded frame hashes in sampled output. Rendered every frame natively.
- Full documentary: 60 seconds, ten scenes, eight real NASA archival photographs acquired and visually inspected. Full HD rendered stills/sample-frame sequence with programmatic effects, and output interpolated to 30 FPS.
- Full native 1,800-frame render was started but stopped because CPU-only Chromium made it impractically slow in this environment. Native full-fidelity path is available; the complete delivered documentary uses the accelerated export mode (3 source samples/s, 30 output FPS).
- Narration is offline synthetic Flite. Captions use word timing estimates; timing is not verified forced alignment. No proprietary image/video generation used.
- Visual contact sheet reviewed and two decorative label collisions corrected by regenerating affected scenes; master loudness normalized.
## Status against the requested roadmap
| Phase | Status | Details |
|---|---|---|
| 1. Infrastructure | Implemented/tested core | Zod + TS, renderer + asset validation, local workers |
| 2. Timeline | Implemented/tested core | Frame sequences, overlaps, layers, easing, trigger timestamps, split, frame ranges |
| 3. 2D library | Implemented, example coverage partial | 11 scene components plus media layers; not all rendered in the demo |
| 4. 3D library | Prototype/tested core | Procedural scene, camera, character pieces, lighting, GLTF loader, GLSL shader; physically accurate dynamics, motion blur, depth-of-field and advanced rigs not implemented |
| 5. VFX | Prototype | Edge fire, fog/dust/snow/rain/water/glitch/grain, lightweight procedural effects; advanced LUT pipeline, fluid simulation, optical effects pending |
| 6. Audio | Implemented offline core | WAV mix, FFmpeg input, side-chain ducking, pan/fades, local Flite; ElevenLabs/Voicebox/WhisperX adapters require provider environment |
| 7. Captions | Implemented/tested core | Word highlighting, SRT/VTT/ASS exports, wrapping, configurable layout; multilingual typography and forced alignment not exhaustively tested |
| 8. Preview/export | Implemented/tested 1080p H.264 | Real UI preview, frame scrubbing, video export, thumbnail/contact sheet. Other format and codec options available but not all tested |
| 9. Optimization | Partial | Concurrency, cache receipts, chunk checkpoint helper. Full scene content invalidation, distributed recovery, GPU and Apple M4 benchmark pending |
| 10. QA | Implemented media checks | FFprobe, decode, black frames, peak, assets and timestamp validity; semantic checks, clipping detection and automated synchronization scoring pending |
| 11. API/MCP | Local prototype/tested API | HTTP + WS, CLI, JSON-RPC MCP tool registry and render/status tools; external MCP client compatibility and hardened deployment pending |

This is an engineered, runnable MVP. It does not claim completion of every advanced item in the original production roadmap.

## Final full-documentary QA (verified after correction)

- Output: 60.000 seconds, 1920×1080, 30 FPS, 1,800 frames.
- Video: H.264; audio: AAC, 48 kHz.
- Decode and media-integrity check: PASS.
- Black segments: 0; missing assets: 0; invalid caption timestamps: 0.
- Peak sample volume: -2.3 dBFS; mean sample volume: -18.9 dBFS.
- Render method: accelerated, 180 deterministic full-resolution source samples at 3 FPS, FFmpeg interpolation to 30 FPS. Native 30 FPS 3D clip verified separately.
- Caption alignment: estimated (forced alignment still required for word-perfect synchronization).
- Overall visual inspection: contact sheet reviewed after scene 4 and scene 9 label corrections.

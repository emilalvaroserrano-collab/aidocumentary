# AI Documentary Engine v0.1.0 — Verification record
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

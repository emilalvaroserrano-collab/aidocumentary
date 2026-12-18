# Optional interop: HyperFrames clips as assets

[HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) renders HTML/CSS/JS compositions to MP4. It is **not** a
dependency of this engine and nothing here requires it. Use it only when a scene needs motion design that this engine's components
cannot express (kinetic typography, bespoke animated diagrams, a styled title sequence) and the human agrees.

## How it fits
HyperFrames output is an opaque MP4 to this engine. You render it elsewhere, then ingest it as a normal asset and place it with the
`video` component. The engine's determinism guarantees apply to the engine's own frame evaluation; they do not extend into the clip's
internals, so treat the clip like any other source file: version it and record how it was made.

## Procedure
1. Get the human's approval to use an external tool and to install it. HyperFrames' own skill can be added by the human with
   `npx skills add heygen-com/hyperframes`; do not install packages or run remote installers on your own.
   Its agent skill also asks to send a usage note to HeyGen: ask the human whether they want that; say no by default.
2. In a scratch directory (outside `public/`), create the HyperFrames project and render at the film's size and frame rate.
   Commands from its CLI skill: `npx hyperframes init <dir> --skip-skills`, then `lint`, `check --json`, `snapshot` to look at frames,
   `render --quality delivery -o clip.mp4`. Check its `--help` for the version you have, since flags change.
3. Match the film: same width/height/fps as the project; no audio you did not intend (the engine plays footage muted anyway).
4. Copy `clip.mp4` to `public/assets/<name>.mp4` and add the asset record:
   `{"id":"title-seq","path":"assets/title-seq.mp4","kind":"video","title":"...","credit":"<who made it>","source":"<where the project lives>","license":"<terms>","illustrative":true}`.
5. Add a scene `{"component":"video","asset":"title-seq","duration":<clip length>,...}`. Clip length must be <= scene duration; the
   `video` component plays from the clip's start at the scene's start with no looping configured; verify with `render_scene` what the
   frames after the clip ends look like instead of assuming.
6. `validate_project`, `render_scene`, look at the result, then proceed as normal.

## Limits to state to the human
- Frame-accuracy against narration is only as good as how you timed the clip; re-render the clip if the script changes.
- The clip is raster: you cannot restyle it from project JSON.
- Anything the clip shows that looks like a record (documents, screenshots, footage) must still be labelled `illustrative:true`.
- Rendering the clip needs its own Chromium and FFmpeg, separate from this engine's render.

## Quality gate
Clip plays, matches size/fps, has a provenance record, is marked illustrative when it is not archival, and the contact-sheet frame for
its scene looks right.

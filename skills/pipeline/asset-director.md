# Asset director: media, licensing and provenance

## When to use
Stage 3. You must gather the files a storyboard needs and record where each came from, so the provenance manifest and on-screen
credits are correct.

## Where files go
Copy every local file to `public/assets/` and reference it as `assets/<name>` in the asset record. Paths are relative to `public/`
and may not contain `..` or start with `/`. Remote `https://` URLs are allowed but make renders depend on the network; prefer
downloading and recording the source URL.

## Asset record (all fields)
```json
{"id":"launch","path":"assets/s69-39525.jpg","kind":"image","title":"Saturn V at liftoff","date":"16 Jul 1969",
 "credit":"NASA","source":"https://...","license":"NASA media usage guidelines; credit NASA; not endorsement","illustrative":false}
```
- `kind`: `image` | `video` | `audio` | `gltf`.
- `illustrative:false` is a claim that this is a real record. It requires `credit`, `source` and `license`
  (the validator warns when any is missing).
- `illustrative:true` for anything recreated, generated, or schematic. The renderer prefixes such assets with `ILLUSTRATIVE`.
- Audio assets (narration, music) are records too; music needs a license note like any other asset.

## Choosing and checking media
1. Prefer primary sources and public archives with clear terms (government agencies, libraries, Wikimedia Commons with the
   license captured). If the terms are unclear, do not use the file; ask the human.
2. Resolution: photos should be at least 1920 px on the long edge for full-bleed use. Check with `identify` or Pillow.
3. **Look at each image** before using it. Confirm it shows what the credit says, and nothing that contradicts the narration.
4. Record rejected candidates and why in `productions/<id>/log.md`.
5. Footage: use `kind:"video"` with the `video` component. The engine plays it muted; narration and music come from audio tracks.
6. 3D models: `kind:"gltf"` and reference it from a `three` scene as `params.modelAsset`.
7. Third-party clips made elsewhere (for example HTML motion graphics rendered to MP4): see `../interop/hyperframes.md`.

## Quality gate
- `npm run validate -- projects/<id>.json` shows no missing-file errors and no provenance warnings you cannot justify.
- Every archival asset has a working `source` URL you actually opened.
- No file whose license you could not determine.

## Common failures
- Marking a stock illustration `illustrative:false`.
- Cropping out the subject because `objectPosition` was left at `center` (set `params.position`, e.g. `"center 30%"`).
- Dropping a 300 px thumbnail into a full-frame component.

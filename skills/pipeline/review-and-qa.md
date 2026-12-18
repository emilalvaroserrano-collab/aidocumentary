# Review and QA

## When to use
After every stage (self-review) and before delivery (final review). Review is a gate: unreviewed work is not finished work.

## Finding format (accurate, complete, constructive)
Every finding names **where** (file + JSON path, scene id, frame number or timecode), **what** is wrong, and for anything critical,
**the concrete fix**. Examples:
- Good: `scenes.4.title` "LUNAR ORBIT" collides with the sphere at frame 800 (1920x1080). Move the title block with `description` or
  shift the planet via `params`.
- Bad: "Layout could be better."
Do not report what you cannot point to. If you find one critical issue, scan for others of the same kind before reporting.

Severity: **critical** (must fix: broken, wrong, unlicensed, misleading), **suggestion** (should fix), **nitpick** (could fix),
**investigation** (suspected, cause unknown: say what you would check).

## Per-stage review focus
| Stage | Check |
|---|---|
| Brief | one thematic question; scope and non-goals; asset policy; duration fixed |
| Script | words fit scene budgets (~2.5 wps); every claim sourced; no `[UNVERIFIED]`; no invented quotes |
| Assets | credit/source/license present for archival items; illustrations flagged; images actually look like the credit says |
| Timeline | `validate_project` ok; scenes contiguous; params documented; titles fit; transitions intentional |
| Voice/captions | alignment status honest; QA sync metrics; captions <= 2 lines; no clipping |
| Render | native frame count = duration x fps; size/codec match; contact sheet inspected |
| Delivery | sidecars and manifests present; limitations stated |

## Running the automated checks
```
npm run validate -- projects/<id>.json
npm run qa -- exports/<id>.mp4 projects/<id>.json        # writes exports/<id>.qa.json
npm run contact-sheet -- exports/<id>.mp4 projects/<id>.json
```
`qa` checks: resolution, fps, **decoded frame count**, duration, codec, audio presence/duration, decode errors, black segments,
peak/true-peak/loudness, missing assets, caption time validity, scene coverage, caption line wrapping, provenance fields, and
caption-versus-speech sync. It reads `<video>.render.json` so previews and ranges are judged against what was requested.
Use `--strict` for a non-zero exit when status is not PASS.

## What automation cannot certify (say so in the report)
Historical or factual accuracy; whether a picture matches its caption; aesthetics and pacing; word-perfect sync; rights clearance;
whether an illustration could be mistaken for a record. These need a human.

## Visual review checklist (look at real frames)
Titles not overlapping subjects or each other; credit line readable and above captions; captions inside the safe area;
no black frames at scene joins; archival crops keep faces; consistent palette; illustrative labels present on schematics.

## Final report template
1. What was delivered (files, profile, native or draft).
2. QA status and every non-PASS item with its explanation.
3. Alignment status (`estimated|refined|verified`) and what that means for captions.
4. Provenance: assets used, any flagged for the human.
5. Open risks and what you did not verify.

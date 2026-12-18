# Executive producer: running a documentary end to end

## When to use
The user wants a documentary (or a change to one) and you must decide what happens in what order. Read
[`../INDEX.md`](../INDEX.md) first, then work the stages below. For a small edit (fix a title, swap a photo) skip to the stage
that owns it, then re-validate and re-render only the affected scene.

## Working files
Keep human-readable stage output next to the project, outside `projects/` (the API treats every `projects/*.json` as a project):

```
productions/<id>/brief.md        thematic question, audience, tone, duration, sources policy, approval note
productions/<id>/script.md       narration, one block per scene, with source notes
productions/<id>/storyboard.md   scene table: id, component, asset, duration, narration lines, intent
productions/<id>/review-<stage>.md   findings (see review-and-qa.md)
productions/<id>/log.md          dated decisions, rejected options, open questions
projects/<id>.json               the film (authoritative)
```

## Stage order and gates

| # | Stage | Done when | Human gate |
|---|---|---|---|
| 1 | Brief | one-sentence thematic question; duration, aspect and tone fixed; asset policy stated | **Approve brief** |
| 2 | Script | words per scene fit the scene length; every factual claim has a source note | **Approve script** (facts are the human's call) |
| 3 | Assets | all files present; provenance complete | none |
| 4 | Timeline | `validate_project` ok:true, warnings triaged | none |
| 5 | Voice + captions | narration audio exists; word timings exist; QA sync reviewed | spot-listen |
| 6 | Draft | scene/preview renders reviewed against the storyboard | **Approve look and pacing** |
| 7 | Native render | frame count, size, codec match the profile | none |
| 8 | QA + review | `*.qa.json` is PASS or every issue is explained; contact sheet inspected | **Sign-off** |

Never skip a human gate to save time. Gates exist because facts, taste and rights are the human's responsibility.

## Checkpoints
A checkpoint is a saved project revision plus a log line. After a stage passes review: `save_project` (or `POST /api/projects`),
append what changed to `productions/<id>/log.md`. If a later stage fails, `project_versions` + `restore_version` returns you to the
last good state.

## Revision loop
If a stage's review finds critical issues, fix and re-review. After **three** failed passes on the same stage, stop and tell the
human what is blocked, what you tried, and what you need. Do not loop silently.

## Decisions you may make alone
Scene durations, transitions, component choice, caption grouping, how to split narration, which draft renders to make.

## Decisions that need the human
Adding or removing narration or music; changing total duration, aspect ratio or fps after approval; using any asset without a clear
license; presenting an illustration near archival material without a label; publishing.

## Budget and cost
The engine needs no paid AI service. Optional TTS providers (ElevenLabs, Voicebox) and WhisperX are upstream tools: ask before using
anything that costs money or sends the script to a third party.

## Common failures
- Rendering the whole film to check one scene. Use `render_scene`.
- Treating `alignment:"estimated"` captions as verified. Say what the alignment status is in the final report.
- Letting narration text drift from the spoken audio after editing: the studio does not regenerate speech.
- Calling an accelerated render "the film".

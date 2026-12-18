# Timeline director: building valid project JSON

## When to use
Stage 4. You have a storyboard and assets and must produce `projects/<id>.json` that validates and renders as intended.
The schema is `packages/timeline/index.ts`; `schema/project.schema.json` is generated from it (`npm run schema`).

## Procedure
1. Call `component_registry` (MCP) or `GET /api/components`. Use only listed components and parameters.
2. Write the project: metadata, `assets`, `scenes`, `words`, `audio`, `captions`.
3. `validate_project` / `npm run validate -- projects/<id>.json`. Fix every **error**; read each **warning** and either fix it or note
   why it is acceptable in `productions/<id>/log.md`.
4. `render_scene` for two or three representative scenes and look at the frames before rendering anything long.

## Project fields that matter
| Field | Notes |
|---|---|
| `width`,`height`,`fps` | 1920x1080 at 30 is the production baseline. `fps` is one of 24, 25, 30, 60. |
| `duration` | Seconds. Frames = round(duration x fps). Scenes must lie inside it. |
| `badge` | Optional small text at top right of every scene (empty = none). |
| `captions` | `{enabled,fontSize,color,highlight,maxWords}`; keep `maxWords` <= 7 on 16:9, <= 4 on 9:16. |
| `alignment` | `none` / `estimated` / `refined` / `verified`: how trustworthy `words` timings are (see narration skill). |

## Scene fields
`id` (letters, digits, `_`, `-`), `start`, `duration` (seconds), `component`, `title`, `eyebrow`, `description`, `narration`
(documentation only, does not drive audio), `asset`, `assets` (board), `credit` (overrides the auto credit line),
`palette` (`amber|blue|gray|green`), `transition` (`cut|fade|wipe`) + `transitionSeconds` (fade-in from black at scene start),
`effect` (`none|grain|fire|fog|dust|glitch|rain|snow|water`), `layers`, `events`, `params`.

- **Contiguity.** Scenes should tile the timeline: each `start` equals the previous `start + duration`. The validator warns on gaps.
- **Titles.** `\n` breaks lines. Large serif titles (title, archive, quote, endcard) need <= ~22 characters per line.
- **Credits.** Archival credit/date print automatically from the asset. Use `credit` only for special wording
  (e.g. `ILLUSTRATIVE MOTION EFFECT`).
- **Effects.** `grain` is a safe default. `fire`, `glitch`, `rain` are loud: use them for a reason, usually via an event.

## Events (timed effects inside a scene)
`{"at": 2.5, "effect": "fire", "duration": 2}` or `{"word": "Earth.", "effect": "fire"}`.
A `word` event fires when that word is spoken: the first matching word (case and punctuation ignored) among the film's `words`
inside the scene. If the word is not found, the event never fires, so confirm the word exists in the timed words.
`effect` is one of `fire|flash|fog|dust|impact|glitch|rain|snow|water`.

## Layers (extra elements on a scene)
`{"type":"text|image|video|shape","asset":"id","text":"...","x":0.5,"y":0.5,"width":0.8,"height":0.8,"opacity":1,"rotation":0,
"keyframes":{"x":[{"at":0,"value":0.2,"ease":"easeOut"},{"at":3,"value":0.8}]}}`.
Positions are fractions of the frame (0-1, centre-anchored). Keyframe times are in **scene seconds**. Keyframable: `x`, `y`,
`opacity`, `rotation`. Easing: `linear|easeIn|easeOut|easeInOut`.

## Audio tracks
`{"asset":"id","start":0,"end":60,"role":"narration|music|sfx|mix","volume":1,"fadeIn":0,"fadeOut":0,"pan":0}`.
- Native renders mix tracks in the renderer; `music` is ducked to 36% while any caption word is spoken.
- `accelerated` renders and some workflows need one pre-mixed track with `role:"mix"` (`npm run audio:mix`).
- Pick one approach per project: do not stack a `mix` master and separate stems or you will double the audio.

## Splitting and trimming scenes
Use the splitting operation (`splitScene` in the timeline package) instead of copying scenes by hand. It keeps a continuous scene clock
via `offset` (seconds already elapsed in the original scene) and `span` (the original scene length) so camera moves, Ken Burns motion,
keyframes and word events do not jump at the cut; the second half gets `transition:"cut"` and the narration text is divided by the
timed words. Do not set `offset`/`span` by hand.

## Parameter recipes
- `archive`: `{"position":"center 30%"}` keeps faces in frame.
- `chart`: `{"values":[3,5,8],"labels":["A","B","C"]}` (equal lengths; the validator checks).
- `map`: `{"fromLabel":"LONDON","toLabel":"NEW YORK","caption":"ILLUSTRATIVE ROUTE"}` (schematic arc, not geographic).
- `newspaper`: `{"masthead":"THE DAILY","date":"14 APRIL 1912"}` and put the headline in `title`.
- `three`: `{"mode":"orbit"}` or `{"mode":"surface"}`; `{"modelAsset":"<gltf asset id>"}` to show your own model.

## Quality gate
`validate_project` ok:true; every scene's title fits at the render size (check a frame); transitions are deliberate (a `cut` between
related shots, a `fade` for chapter changes); no scene runs longer than the story needs.

## Common failures
- Inventing parameters the renderer ignores (the validator warns "not read by component").
- Gaps between scenes (they render as a dark background).
- Putting narration in `narration` and expecting audio: it does nothing until you produce audio and `words`.

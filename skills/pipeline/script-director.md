# Script director: brief, narration, storyboard

## When to use
Stage 1-2. You have a topic and must produce an approved brief, a timed script, and a storyboard that the timeline director can
turn into scenes without further research.

## Brief (get the human to confirm)
Write `productions/<id>/brief.md`:
- **Thematic question**: one sentence the film answers.
- **Audience and tone**: one tone word (e.g. reverent, investigative, explanatory).
- **Shape**: total seconds, scene count, aspect (default 1920x1080, 30 fps), narrated or not, music or not.
- **Source policy**: what counts as acceptable evidence; archival only, or recreations allowed (they will be labelled).
- **Non-goals**: what the film will not cover.
If the human gave only a topic, propose a brief and ask for approval; do not start scripting first.

## Pacing math (use it, don't guess)
- Natural narration is about **2.5 words per second**. The validator warns above 3.6.
- Leave about 0.4 s of air at the start of each narrated scene and 0.3 s at the end.
- Words for a scene = (scene seconds - 0.7) x 2.5. A 6 s scene holds about 13 words.
- A 60 s film at 30 fps is 1,800 frames; 10 six-second scenes is a good default rhythm; vary it (4-8 s) when the story needs it.

## Script rules
1. One idea per scene. If a sentence needs "and then", it is two scenes.
2. Write for the ear: short sentences, concrete nouns, numbers spelled the way they are spoken ("nineteen sixty-nine").
3. Every factual claim gets a source note in `script.md` (publication, page or URL). Mark unsupported claims `[UNVERIFIED]`; the
   human must resolve them before the script is approved.
4. Do not invent quotations, dates or statistics. If you cannot source it, cut it.
5. Separate **what is shown** from **what is said**: the picture should add to the words, not repeat them.

## Storyboard table (hand-off to timeline-director)
| scene | seconds | component | asset or params | narration (<= budget) | what the viewer should feel |
|---|---|---|---|---|---|
Pick `component` from the registry (call `component_registry`; do not invent ids). Note the on-screen `title`, `eyebrow`
(small caption above the title) and `description` (one supporting line).

## Quality gate
- Every scene's words fit its budget; total narration fits the film.
- Every claim is sourced or flagged; no `[UNVERIFIED]` remains after approval.
- Each scene has a named visual and a component that exists.
- The ending lands on one clear closing line.

## Common failures
- Scripting 30 words into a 6 s scene (the engine will render it, the audio will be unintelligible).
- Using a map or chart component for content it cannot show (the map is a schematic arc, not geographic data).
- Vague visuals ("some footage of space"). Name the asset or the component and parameters.

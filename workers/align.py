"""Refine caption word timings against the narration audio (speech-activity alignment).

Usage: python workers/align.py projects/apollo11.json [--audio public/assets/mix.mp3] [--out projects/apollo11.json]

For each scene that has narration, measure when speech is actually audible, split the scene's words into phrases at
punctuation, map phrases to the measured speech runs, and distribute words inside each run by estimated syllable weight.
This is a measured improvement over sentence-proportional estimates, NOT forced alignment: the project is marked
`alignment: "refined"` (never "verified"). Use WhisperX (packages/audio/adapters.py) for word-accurate timestamps.
"""
import json, pathlib, re, sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qa import FRAME, audio_samples, speech_activity, sync_report  # noqa: E402

MIN_GAP = 0.10  # seconds of silence that separates two speech runs


def syllables(word):
    w = re.sub(r"[^a-z]", "", word.lower())
    return max(1, len(re.findall(r"[aeiouy]+", w))) + (0.5 if re.search(r"[.,;:?!]$", word) else 0)


def runs_in(active, a, b):
    """Speech runs (start, end seconds) inside [a, b)."""
    lo, hi = int(a / FRAME), min(len(active), int(b / FRAME))
    seg, runs, start = active[lo:hi], [], None
    for i, on in enumerate(seg):
        if on and start is None:
            start = i
        if not on and start is not None:
            runs.append([lo + start, lo + i])
            start = None
    if start is not None:
        runs.append([lo + start, lo + len(seg)])
    merged = []
    for r in runs:
        if merged and (r[0] - merged[-1][1]) * FRAME < MIN_GAP:
            merged[-1][1] = r[1]
        else:
            merged.append(r)
    return [(r[0] * FRAME, r[1] * FRAME) for r in merged if (r[1] - r[0]) * FRAME >= 0.08]


def phrases(words):
    out, cur = [], []
    for w in words:
        cur.append(w)
        if re.search(r"[.,;:?!]$", w["text"]):
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def place(group, a, b):
    weights = np.array([syllables(w["text"]) for w in group], dtype=float)
    edges = a + np.r_[0, np.cumsum(weights)] / weights.sum() * (b - a)
    for w, s, e in zip(group, edges[:-1], edges[1:]):
        w["start"], w["end"] = round(float(s), 3), round(float(max(e - 0.001, s + 0.01)), 3)


def refine_scene(words, runs):
    ph = phrases(words)
    if not runs:
        return False
    while len(runs) > len(ph) and len(runs) > 1:  # merge across the smallest gaps
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = int(np.argmin(gaps))
        runs[i:i + 2] = [(runs[i][0], runs[i + 1][1])]
    if len(runs) == len(ph):
        for g, (a, b) in zip(ph, runs):
            place(g, a, b)
    else:  # fewer runs than phrases: share the overall span, with punctuation-weighted spacing
        place(words, runs[0][0], runs[-1][1])
    return True


def main():
    argv = [a for a in sys.argv[1:] if not a.startswith("--")]
    flag = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
    src = pathlib.Path(argv[0])
    project = json.loads(src.read_text())
    audio = flag("--audio")
    if not audio:
        mix = next(a for a in project["assets"] if a["id"] == next(t["asset"] for t in project["audio"]))
        audio = str(pathlib.Path("public", mix["path"]))
    active = speech_activity(audio_samples(audio))
    before = sync_report(project["words"], active, 0.0)
    changed = 0
    for s in project["scenes"]:
        a, b = s["start"], s["start"] + s["duration"]
        idx = [i for i, w in enumerate(project["words"]) if a <= w["start"] < b]
        if not idx:
            continue
        group = [project["words"][i] for i in idx]
        if refine_scene(group, runs_in(active, a, b)):
            changed += len(group)
    words = project["words"]
    for i in range(1, len(words)):  # keep the schema invariants: sorted, non-overlapping
        if words[i]["start"] < words[i - 1]["end"]:
            words[i - 1]["end"] = round(max(words[i - 1]["start"] + 0.01, words[i]["start"] - 0.001), 3)
    project["alignment"] = "refined"
    after = sync_report(words, active, 0.0)
    pathlib.Path(flag("--out", str(src))).write_text(json.dumps(project, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"words_updated": changed, "before": before, "after": after}, indent=2))


if __name__ == "__main__":
    main()

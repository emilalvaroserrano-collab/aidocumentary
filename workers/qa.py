"""Automated technical QA for a rendered documentary.

Usage: python workers/qa.py <video> [project.json] [--strict]

Expectations (size, fps, frame count, codec) come from the render sidecar `<video>.render.json` when present,
so previews, scene renders and frame ranges are judged against what was requested, not against the full project.
Without a sidecar the full project is the expectation.

Exit status is 0 unless --strict is given and the report is not PASS.
These checks establish technical integrity. They do not prove factual accuracy, aesthetics or perfect lip/word sync.
"""
import json, pathlib, re, subprocess, sys

import numpy as np

CODECS = {"h264": "h264", "h265": "hevc", "prores": "prores"}
SYNC_SR = 16000
FRAME = 0.02  # 20 ms analysis hop


def run(args, **kw):
    return subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **kw)


def probe(path):
    out = run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)])
    if out.returncode:
        raise SystemExit("ffprobe failed: " + out.stderr.decode(errors="replace"))
    return json.loads(out.stdout)


def counted_frames(path):
    """Decode-accurate video frame count (not trusting container metadata)."""
    out = run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0",
               "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", str(path)])
    try:
        return int(out.stdout.decode().strip().split(",")[0])
    except ValueError:
        return None


def audio_samples(path, window=None):
    """Mono 16 kHz float samples, band-passed to the speech range."""
    args = ["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", str(SYNC_SR),
            "-af", "highpass=f=200,lowpass=f=3400", "-f", "f32le", "-"]
    out = run(args)
    return np.frombuffer(out.stdout, dtype=np.float32)


def speech_activity(samples):
    n = len(samples) // int(SYNC_SR * FRAME)
    if n == 0:
        return np.zeros(0, dtype=bool)
    hop = int(SYNC_SR * FRAME)
    rms = np.sqrt((samples[: n * hop].reshape(n, hop) ** 2).mean(axis=1))
    # Adaptive threshold: speech sits far above the (ducked) music/ambience floor.
    floor, peak = np.percentile(rms, 20), np.percentile(rms, 95)
    threshold = floor + 0.25 * max(peak - floor, 1e-9)
    active = rms > threshold
    # Close sub-80 ms gaps (plosives, brief pauses) so words are not fragmented.
    gap = 4
    idx = np.flatnonzero(active)
    for a, b in zip(idx[:-1], idx[1:]):
        if 1 < b - a <= gap:
            active[a:b] = True
    return active


def word_mask(words, n, shift=0.0):
    mask = np.zeros(n, dtype=bool)
    for w in words:
        a, b = int((w["start"] + shift) / FRAME), int(np.ceil((w["end"] + shift) / FRAME))
        mask[max(0, a): max(0, min(n, b))] = True
    return mask


def sync_report(words, active, t0):
    """Compare caption word windows with measured speech activity. `t0` is the first rendered second."""
    shifted = [{"text": w["text"], "start": w["start"] - t0, "end": w["end"] - t0} for w in words]
    n = len(active)
    shifted = [w for w in shifted if w["end"] > 0 and w["start"] < n * FRAME]
    if len(shifted) < 3 or not active.any():
        return None
    per_word = []
    for w in shifted:
        a, b = max(0, int(w["start"] / FRAME)), min(n, int(np.ceil(w["end"] / FRAME)))
        per_word.append(float(active[a:b].mean()) if b > a else 0.0)
    in_speech = float(np.mean([x >= 0.5 for x in per_word]))
    wm = word_mask(shifted, n)
    # Speech that no caption covers (+/-150 ms slack).
    dil = wm.copy()
    k = int(0.15 / FRAME)
    for s in range(1, k + 1):
        dil[s:] |= wm[:-s]
        dil[:-s] |= wm[s:]
    uncovered = float((active & ~dil).sum() / max(1, active.sum()))
    # Best global lag between caption windows and speech envelope (positive = captions late).
    best, lag = -1.0, 0.0
    for ms in range(-600, 601, 20):
        sh = word_mask(shifted, n, -ms / 1000.0)
        score = float((sh & active).sum()) / max(1, (sh | active).sum())
        if score > best:
            best, lag = score, ms
    base = float((wm & active).sum()) / max(1, (wm | active).sum())
    return {
        "words_checked": len(shifted),
        "words_overlapping_speech": round(in_speech, 3),
        "speech_without_caption": round(uncovered, 3),
        "caption_speech_iou": round(base, 3),
        "best_lag_ms": lag,
        "best_lag_iou": round(best, 3),
        "worst_words": [shifted[i]["text"] for i in np.argsort(per_word)[:5]],
    }


def caption_layout(project):
    """Estimate caption line counts with Arial-compatible metrics at the render scale."""
    from PIL import ImageFont
    cap = project.get("captions", {})
    if not cap.get("enabled", True) or not project.get("words"):
        return {"max_lines": 0, "groups": 0}
    scale = min(project["width"] / 1920, project["height"] / 1080)
    size = cap.get("fontSize", 40) * scale
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", int(round(size)))
    except OSError:
        font = None
    usable = project["width"] * 0.84 - 40 * scale
    groups, current = [], []
    for w in project["words"]:
        if current and (len(current) >= cap.get("maxWords", 7) or w["start"] - current[-1]["end"] > 0.45
                        or re.search(r"[.?!]$", current[-1]["text"])):
            groups.append(current)
            current = []
        current.append(w)
    if current:
        groups.append(current)
    worst, wide = 1, []
    for g in groups:
        text = " ".join(w["text"] for w in g)
        width = font.getlength(text) if font else len(text) * size * 0.58
        lines = int(np.ceil(width / usable))
        if lines > worst:
            worst = lines
        if lines > 2:
            wide.append(text)
    return {"max_lines": worst, "groups": len(groups), "groups_over_two_lines": wide}


def timeline_coverage(project):
    fps, total = project["fps"], round(project["duration"] * project["fps"])
    covered = np.zeros(total, dtype=np.int16)
    for s in project["scenes"]:
        covered[round(s["start"] * fps): round((s["start"] + s["duration"]) * fps)] += 1
    return {"uncovered_frames": int((covered == 0).sum()), "overlapping_frames": int((covered > 1).sum())}


def provenance(project):
    problems = []
    for a in project.get("assets", []):
        if a["kind"] in ("image", "video") and not a.get("illustrative"):
            for k in ("credit", "source"):
                if not a.get(k):
                    problems.append(f'{a["id"]}: missing {k}')
    return problems


def main():
    argv = [a for a in sys.argv[1:] if not a.startswith("--")]
    strict = "--strict" in sys.argv
    video = pathlib.Path(argv[0])
    project = json.loads(pathlib.Path(argv[1] if len(argv) > 1 else "projects/apollo11.json").read_text())
    sidecar = pathlib.Path(str(video) + ".render.json")
    meta = json.loads(sidecar.read_text()) if sidecar.exists() else {}
    exp = meta.get("expected") or {}
    full = exp.get("fullTimeline", True)

    info = probe(video)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    seconds = float(info["format"]["duration"])
    n, d = map(int, v["r_frame_rate"].split("/"))
    fps = n / d
    want = {
        "width": exp.get("width", project["width"]), "height": exp.get("height", project["height"]),
        "fps": exp.get("fps", project["fps"]), "frames": exp.get("frames", round(project["duration"] * project["fps"])),
        "codec": exp.get("codec", "h264"),
    }
    want["seconds"] = exp.get("durationSeconds", want["frames"] / want["fps"])
    frames = counted_frames(video)

    scan = run(["ffmpeg", "-hide_banner", "-i", str(video), "-vf", "blackdetect=d=0.25:pix_th=0.06",
                "-af", "volumedetect,ebur128=peak=true", "-f", "null", "-"]).stderr.decode(errors="replace")
    black = re.findall(r"black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)", scan)
    peak = re.findall(r"max_volume: ([\d.-]+) dB", scan)
    mean = re.findall(r"mean_volume: ([\d.-]+) dB", scan)
    lufs = re.findall(r"I:\s+(-?[\d.]+) LUFS", scan)
    tp = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", scan)
    decode_ok = run(["ffmpeg", "-v", "error", "-i", str(video), "-f", "null", "-"]).stderr.decode(errors="replace").strip() == ""

    missing = [x["path"] for x in project["assets"]
               if not x["path"].startswith("http") and not pathlib.Path("public", x["path"]).exists()]
    words = project.get("words", [])
    bad = sum(w["start"] < 0 or w["end"] <= w["start"] or w["end"] > project["duration"] for w in words)
    unordered = sum(b["start"] < a_["start"] for a_, b in zip(words, words[1:]))
    cover = timeline_coverage(project)
    layout = caption_layout(project)
    prov = provenance(project)

    sync = None
    if a and words:
        t0 = 0.0
        if not full and meta.get("expected"):
            # Range/scene renders start mid-timeline; recover the start from the render sidecar when known.
            fr = (exp.get("frameRange") or [0])[0]
            t0 = fr / want["fps"]
        sync = sync_report(words, speech_activity(audio_samples(video)), t0)

    issues, warnings = [], []
    if (v["width"], v["height"]) != (want["width"], want["height"]):
        issues.append(f'Resolution {v["width"]}x{v["height"]} != expected {want["width"]}x{want["height"]}')
    if abs(fps - want["fps"]) > 0.001:
        issues.append(f"FPS {fps} != expected {want['fps']}")
    if frames is not None and frames != want["frames"]:
        issues.append(f"Decoded frames {frames} != expected {want['frames']}")
    if abs(seconds - want["seconds"]) > 0.1:
        issues.append(f"Duration {seconds:.3f}s != expected {want['seconds']:.3f}s")
    if v["codec_name"] != CODECS.get(want["codec"], want["codec"]):
        issues.append(f'Video codec {v["codec_name"]} != expected {want["codec"]}')
    if not a:
        issues.append("Audio missing")
    elif abs(float(a.get("duration", seconds)) - seconds) > 0.15:
        issues.append("Audio/video stream duration mismatch")
    if not decode_ok:
        issues.append("Decode errors")
    if black:
        issues.append("Black segment detected")
    if peak and float(peak[0]) >= -0.1:
        issues.append("Peak at/near clipping")
    if tp and float(tp[-1]) > -0.1:
        issues.append("True peak above -0.1 dBFS")
    if lufs and float(lufs[-1]) < -35:
        issues.append("Audio is effectively silent")
    if missing:
        issues.append("Missing assets")
    if bad or unordered:
        issues.append("Invalid or unordered word times")
    if full and (cover["uncovered_frames"] or cover["overlapping_frames"]):
        issues.append(f'Scene timeline gaps/overlaps: {cover}')
    if layout.get("max_lines", 0) > 2:
        issues.append(f'{len(layout["groups_over_two_lines"])} caption groups wrap past two lines')
    if prov:
        issues.append("Provenance incomplete: " + "; ".join(prov))
    if sync:
        if sync["words_overlapping_speech"] < 0.8:
            issues.append(f'Only {sync["words_overlapping_speech"]:.0%} of caption words overlap measured speech')
        if abs(sync["best_lag_ms"]) > 120 and sync["best_lag_iou"] - sync["caption_speech_iou"] > 0.05:
            issues.append(f'Captions appear {sync["best_lag_ms"]:+d} ms off the audio')
        if sync["speech_without_caption"] > 0.2:
            warnings.append(f'{sync["speech_without_caption"]:.0%} of detected speech has no caption')
    if project.get("alignment") in ("estimated", "none") and words:
        warnings.append(f'Word timing alignment is "{project.get("alignment")}": not forced-aligned to the voice track')

    report = {
        "file": video.name, "status": "PASS" if not issues else "REVIEW", "mode": meta.get("mode", "unknown"),
        "duration_seconds": seconds, "width": v["width"], "height": v["height"], "fps": fps,
        "video_codec": v["codec_name"], "frames_decoded": frames, "frames_expected": want["frames"],
        "audio_codec": a.get("codec_name") if a else None, "audio_sample_rate": a.get("sample_rate") if a else None,
        "peak_db": float(peak[0]) if peak else None, "mean_db": float(mean[0]) if mean else None,
        "integrated_lufs": float(lufs[-1]) if lufs else None, "true_peak_dbfs": float(tp[-1]) if tp else None,
        "black_segments": black, "missing_assets": missing, "invalid_caption_times": bad + unordered,
        "alignment": project.get("alignment"), "caption_layout": layout, "timeline_coverage": cover,
        "sync": sync, "issues": issues, "warnings": warnings,
        "limitations": [
            "Automated checks do not prove historical accuracy, aesthetics or word-perfect synchronization.",
            "Sync metrics compare caption windows with measured speech energy; they are not forced alignment.",
        ],
    }
    out = pathlib.Path(str(video.with_suffix("")) + ".qa.json")
    out.write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    if strict and issues:
        sys.exit(1)


if __name__ == "__main__":
    main()

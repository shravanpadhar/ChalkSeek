# Paste each "# %%" cell into its own Kaggle cell. This file is not run on the laptop.

# %% notebooks/01_transcribe.py  CELL 1
!pip install -q faster-whisper jiwer

# %% notebooks/01_transcribe.py  CELL 2
import glob, json, pathlib, re, shutil, subprocess, time
import requests

ONLY = ["12A"]          # test first; then set to [] for all 23 lectures
OUT = pathlib.Path("/kaggle/working/raw"); OUT.mkdir(parents=True, exist_ok=True)
TMP = pathlib.Path("/tmp/chalkseek"); TMP.mkdir(exist_ok=True)
OCW = "https://ocw.mit.edu/courses/6-034-artificial-intelligence-fall-2010/resources/"
ARCHIVE = "https://archive.org/download/MIT6.034F10/"

LECTURES = [
    ("01", "Introduction and Scope", "lecture-1-introduction-and-scope"),
    ("02", "Reasoning: Goal Trees and Problem Solving", "lecture-2-reasoning-goal-trees-and-problem-solving"),
    ("03", "Reasoning: Goal Trees and Rule-Based Expert Systems", "lecture-3-reasoning-goal-trees-and-rule-based-expert-systems"),
    ("04", "Search: Depth-First, Hill Climbing, Beam", "lecture-4-search-depth-first-hill-climbing-beam"),
    ("05", "Search: Optimal, Branch and Bound, A*", "lecture-5-search-optimal-branch-and-bound-a"),
    ("06", "Search: Games, Minimax, and Alpha-Beta", "lecture-6-search-games-minimax-and-alpha-beta"),
    ("07", "Constraints: Interpreting Line Drawings", "lecture-7-constraints-interpreting-line-drawings"),
    ("08", "Constraints: Search, Domain Reduction", "lecture-8-constraints-search-domain-reduction"),
    ("09", "Constraints: Visual Object Recognition", "lecture-9-constraints-visual-object-recognition"),
    ("10", "Introduction to Learning, Nearest Neighbors", "lecture-10-introduction-to-learning-nearest-neighbors"),
    ("11", "Learning: Identification Trees, Disorder", "lecture-11-learning-identification-trees-disorder"),
    ("12A", "Neural Nets", "lecture-12a-neural-nets"),
    ("12B", "Deep Neural Nets", "lecture-12b-deep-neural-nets"),
    ("13", "Learning: Genetic Algorithms", "lecture-13-learning-genetic-algorithms"),
    ("14", "Learning: Sparse Spaces, Phonology", "lecture-14-learning-sparse-spaces-phonology"),
    ("15", "Learning: Near Misses, Felicity Conditions", "lecture-15-learning-near-misses-felicity-conditions"),
    ("16", "Learning: Support Vector Machines", "lecture-16-learning-support-vector-machines"),
    ("17", "Learning: Boosting", "lecture-17-learning-boosting"),
    ("18", "Representations: Classes, Trajectories, Transitions", "lecture-18-representations-classes-trajectories-transitions"),
    ("19", "Architectures: GPS, SOAR, Subsumption, Society of Mind", "lecture-19-architectures-gps-soar-subsumption-society-of-mind"),
    ("21", "Probabilistic Inference I", "lecture-21-probabilistic-inference-i"),
    ("22", "Probabilistic Inference II", "lecture-22-probabilistic-inference-ii"),
    ("23", "Model Merging, Cross-Modal Coupling, Course Summary", "lecture-23-model-merging-cross-modal-coupling-course-summary"),
]
assert len(LECTURES) == 23

def find_youtube_id(html):
    ids = re.findall(r"(?:youtube(?:-nocookie)?\.com/(?:embed/|watch\?v=)|youtu\.be/)([\w-]{11})", html)
    if not ids:
        raise ValueError("No YouTube ID found on the OCW page. Add it by hand; do not guess.")
    return ids[0]

def get(url, tries=4):
    for n in range(tries):
        try:
            r = requests.get(url, timeout=60)
            r.raise_for_status()
            return r
        except requests.RequestException:
            if n == tries - 1:
                raise
            time.sleep(5 * (n + 1))

def download(url, path, tries=4):
    for n in range(tries):
        try:
            with requests.get(url, stream=True, timeout=120) as r:
                r.raise_for_status()
                with open(path, "wb") as f:
                    shutil.copyfileobj(r.raw, f)
                expected = int(r.headers.get("content-length", 0))
            if expected and path.stat().st_size != expected:
                raise IOError("Incomplete download")
            return
        except (requests.RequestException, IOError):
            if n == tries - 1:
                raise
            time.sleep(10 * (n + 1))

# Continue from an earlier run if you attached its output as input
for old in glob.glob("/kaggle/input/**/raw/*.json", recursive=True):
    if not (OUT / pathlib.Path(old).name).exists():
        shutil.copy(old, OUT)
print("Already done:", sorted(p.stem for p in OUT.glob("*.json")))

# %% notebooks/01_transcribe.py  CELL 3
from faster_whisper import BatchedInferencePipeline, WhisperModel

model = BatchedInferencePipeline(WhisperModel("large-v3", device="cuda", compute_type="float16"))
TERMS = ("MIT 6.034 Artificial Intelligence. Terms: alpha-beta, minimax, A*, branch and bound, "
         "back propagation, sigmoid, support vector machine, kernel, boosting, AdaBoost, Bayes net.")

for lid, title, slug in LECTURES:
    target = OUT / f"{lid}.json"
    if target.exists() or (ONLY and lid not in ONLY):
        continue
    started = time.time()
    youtube = find_youtube_id(get(OCW + slug + "/").text)
    name = f"MIT6_034F10_lec{lid}_300k.mp4"
    video, audio = TMP / name, TMP / f"{lid}.wav"
    download(ARCHIVE + name, video)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video),
                    "-vn", "-ac", "1", "-ar", "16000", str(audio)], check=True)
    segments, info = model.transcribe(str(audio), language="en", batch_size=8,
                                      word_timestamps=True, vad_filter=True, initial_prompt=TERMS)
    rows = [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip(),
             "words": [[round(w.start, 2), round(w.end, 2), w.word] for w in (s.words or [])]}
            for s in segments]
    assert rows, f"Empty transcript for {lid}"
    target.write_text(json.dumps({
        "id": lid, "title": title, "youtube": youtube, "page": OCW + slug + "/",
        "video": ARCHIVE + name, "duration": round(info.duration, 2),
        "model": "faster-whisper large-v3", "segments": rows}))
    video.unlink(); audio.unlink()
    print(f"{lid}: {info.duration/60:.1f} min of video in {(time.time()-started)/60:.1f} min")

print("Finished:", len(list(OUT.glob("*.json"))), "of", len(LECTURES))

# %% notebooks/01_transcribe.py  CELL 4  (word error rate on the two captioned lectures)
import jiwer

def srt_text(srt):
    keep = [l for l in srt.splitlines() if l.strip() and "-->" not in l and not l.strip().isdigit()]
    return " ".join(keep)

def clean(text):
    text = re.sub(r"\[[^\]]*\]|\([^)]*\)|<[^>]+>", " ", text)
    text = re.sub(r"\b[A-Z][A-Z .]{2,}:", " ", text)      # speaker labels
    return " ".join(re.findall(r"[a-z0-9']+", text.lower()))

report = {}
for lid in ["12A", "12B"]:
    path = OUT / f"{lid}.json"
    if not path.exists():
        continue
    captions = get(f"{ARCHIVE}MIT6_034F10_lec{lid}_300k.srt").content.decode("utf-8", "ignore")
    reference = clean(srt_text(captions))
    ours = clean(" ".join(s["text"] for s in json.loads(path.read_text())["segments"]))
    report[lid] = {"wer": round(jiwer.wer(reference, ours), 4), "reference_words": len(reference.split())}
pathlib.Path("/kaggle/working/transcription.json").write_text(json.dumps(report, indent=2))
print(report)

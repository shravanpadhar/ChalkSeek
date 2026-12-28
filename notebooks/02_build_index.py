# Paste each "# %%" cell into its own Kaggle cell. This file is not run on the laptop.

# %% notebooks/02_build_index.py  CELL 1
import glob, hashlib, json, pathlib, shutil, time
import numpy as np

ORDER = [f"{n:02d}" for n in range(1, 12)] + ["12A", "12B"] + [f"{n}" for n in range(13, 20)] + ["21", "22", "23"]
WINDOW, OVERLAP, MAX_WORDS = 60.0, 15.0, 25

def make_lines(lecture):
    """Join words into sentence-like lines with exact times."""
    lines, words = [], []
    def flush():
        if words:
            text = "".join(w[2] for w in words).strip()
            if text:
                lines.append([f"{lecture['id']}:{len(lines):04d}", words[0][0], words[-1][1], text])
            words.clear()
    for seg in lecture["segments"]:
        for w in seg["words"] or [[seg["start"], seg["end"], " " + seg["text"]]]:
            if words and w[0] - words[-1][1] > 2.0:       # long pause
                flush()
            words.append(w)
            if w[2].strip().endswith((".", "?", "!")) or len(words) >= MAX_WORDS:
                flush()
    flush()
    return lines

def make_chunks(lines, lid, offset):
    """Return [id, lecture, first line, last line]. Line numbers are global."""
    chunks, first = [], 0
    while first < len(lines):
        last = first
        while last + 1 < len(lines) and lines[last + 1][2] - lines[first][1] <= WINDOW:
            last += 1
        chunks.append([f"{lid}-{len(chunks):03d}", lid, offset + first, offset + last])
        if last == len(lines) - 1:
            break
        nxt = last + 1
        while nxt - 1 > first and lines[last][2] - lines[nxt - 1][1] <= OVERLAP:
            nxt -= 1
        first = nxt
    return chunks

def to_int8(v):
    v = np.asarray(v, dtype=np.float32)
    return np.clip(np.rint(v / np.abs(v).max(axis=1, keepdims=True) * 127), -127, 127).astype(np.int8)

# %% notebooks/02_build_index.py  CELL 2
import requests
from kaggle_secrets import UserSecretsClient

secrets = UserSecretsClient()
ACCOUNT = secrets.get_secret("CLOUDFLARE_ACCOUNT_ID")
TOKEN = secrets.get_secret("CLOUDFLARE_API_TOKEN")
URL = f"https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}/ai/run/@cf/baai/bge-m3"

def embed(texts, batch=50):
    out = []
    for i in range(0, len(texts), batch):
        for attempt in range(6):
            r = requests.post(URL, headers={"Authorization": f"Bearer {TOKEN}"},
                              json={"text": texts[i:i + batch]}, timeout=120)
            if r.status_code == 200:
                break
            if r.status_code in (401, 403):
                raise RuntimeError("Cloudflare refused the token. Check both secrets.")
            time.sleep(2 ** attempt)
        else:
            raise RuntimeError(f"Embedding failed with status {r.status_code}: {r.text[:200]}")
        out.extend(r.json()["result"]["data"])
        if (i // batch) % 20 == 0:
            print(f"{min(i + batch, len(texts))} / {len(texts)}")
    v = np.asarray(out, dtype=np.float32)
    assert v.shape == (len(texts), 1024) and np.isfinite(v).all(), v.shape
    return v

# %% notebooks/02_build_index.py  CELL 3
files = {pathlib.Path(p).stem: p for p in glob.glob("/kaggle/input/**/raw/*.json", recursive=True)}
missing = [x for x in ORDER if x not in files]
assert not missing, f"Missing lectures: {missing}"

lectures, lines, chunks, raw = [], [], [], []
for lid in ORDER:
    lec = json.loads(pathlib.Path(files[lid]).read_text())
    own = make_lines(lec)
    chunks += make_chunks(own, lid, len(lines))
    lines += own
    raw += [[lid, s["start"], s["end"], s["text"]] for s in lec["segments"]]
    lectures.append({"id": lid, "title": lec["title"], "youtube": lec["youtube"], "page": lec["page"],
                     "video": lec["video"], "duration": lec["duration"], "youtubeOffset": None})

titles = {l["id"]: l["title"] for l in lectures}
chunk_text = [f"{titles[c[1]]}\n" + " ".join(l[3] for l in lines[c[2]:c[3] + 1]) for c in chunks]
print(len(lines), "lines,", len(chunks), "chunks,", len(raw), "raw segments")

vectors = embed(chunk_text)
baseline = embed([r[3] for r in raw])

# %% notebooks/02_build_index.py  CELL 4
def top10(q, m):
    m = m.astype(np.float32); m /= np.linalg.norm(m, axis=1, keepdims=True)
    return np.argsort(-(q @ m.T), axis=1)[:, :10]

small = to_int8(vectors)
q = embed(["how does alpha-beta pruning work", "what is the kernel trick", "why use boosting",
           "how does back propagation work", "what is a Bayes net"])
q /= np.linalg.norm(q, axis=1, keepdims=True)
overlap = np.mean([len(set(a) & set(b)) / 10 for a, b in zip(top10(q, vectors), top10(q, small))])
print("int8 keeps", f"{overlap:.0%}", "of the full-precision top 10")
assert overlap >= 0.9

ROOT = pathlib.Path("/kaggle/working/export")
IDX, BASE = ROOT / "data/index", ROOT / "eval/baseline"
IDX.mkdir(parents=True, exist_ok=True); BASE.mkdir(parents=True, exist_ok=True)
save = lambda p, x: p.write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
save(IDX / "lectures.json", lectures); save(IDX / "lines.json", lines); save(IDX / "chunks.json", chunks)
(IDX / "vectors.i8.bin").write_bytes(small.tobytes())
save(BASE / "segments.json", raw); (BASE / "vectors.i8.bin").write_bytes(to_int8(baseline).tobytes())

sha = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(IDX.iterdir()) if p.name != "meta.json"}
save(IDX / "meta.json", {
    "version": hashlib.sha256("".join(sha.values()).encode()).hexdigest()[:12],
    "embedding": "@cf/baai/bge-m3", "dim": 1024, "lectures": len(lectures), "lines": len(lines),
    "chunks": len(chunks), "window": WINDOW, "overlap": OVERLAP, "sha256": sha})
shutil.make_archive("/kaggle/working/index", "zip", ROOT)
print("Download index.zip from the Output panel")

# Evaluation

## 1. Write the questions

Create `eval/questions.jsonl` with one JSON object per line. Plan: 120 questions, 90 answerable and 30 that the course
does not cover. Split them once into 40 `dev` and 80 `test`, with the same mix in both. Tune only on `dev`.

```json
{"id":"q001","split":"dev","question":"...","answerable":true,"spans":[{"lecture":"17","start":700,"end":790}],"source":"human"}
```

- `spans` holds every correct time range, in seconds of the **archive.org** video. Leave it as `[]` when `answerable` is false.
- `source` is `human` or `model`. Reword questions that a model drafted from transcript lines, because copied words make search look better than it is.
- For the Hindi and Hinglish set, use `eval/questions.hi.jsonl`, add `"language":"hi"` or `"hinglish"`, and set every `split` to `test`.

## 2. Run

| Command | Writes |
|---|---|
| `npm run eval:retrieval` | `data/results/retrieval.json`, `eval/out/retrieval-misses.json`, and prints `RERANK_MIN_SCORE` |
| `npm run eval:answers` | `data/results/answers.json`, `eval/out/to-label.jsonl` |
| `npm run eval:retrieval -- --questions eval/questions.hi.jsonl --out hindi` | `data/results/hindi.json` |

Or start **Evaluate** in GitHub Actions, then download its artifact and commit `data/results/`.
`eval:answers` waits between calls and saves its progress. If a quota runs out, run it again the next day.

## 3. Label 40 answers

Copy `eval/out/to-label.jsonl` to `eval/human-labels.jsonl`. Read each sentence and its lines, and change `supported` from
`null` to `true` or `false`. Run `eval:answers` again. It reuses saved answers and adds how often the judge agrees with you.

## 4. Publish failures

Read `eval/out/retrieval-misses.json`, find the cause of at least five misses, and write `data/results/failures.json`:

```json
[{ "question": "...", "got": "What the system returned", "cause": "Why it happened" }]
```

## Definitions

- Tokens are estimated as four characters each, for every system.
- Seek error compares the start of the first result with the nearest correct start. It is only defined when the first result is in a correct lecture, so its `n` is smaller.
- Intervals are 95% percentile bootstraps with 2,000 rounds and a fixed seed. Sentence-level numbers resample whole answers.

# ChalkSeek

**Ask a question. Jump to the second the lecturer explains it.**

Hybrid retrieval over 23 MIT AI lectures, with every sentence of the answer linked to the exact second in the video.

Live site: not deployed yet

## Results

Not measured yet. Numbers will appear here and on `/results` once `npm run eval:retrieval` and `npm run eval:answers` have run.
The method is in [eval/README.md](eval/README.md).

## How it works

1. **Once, on Kaggle:** Whisper large-v3 transcribes the lectures. Words become timed lines, lines become overlapping chunks of about 60 seconds, and bge-m3 embeds each chunk.
2. **For each question:** dense search and BM25 each return 40 chunks. Reciprocal rank fusion keeps 30, a reranker orders them, and the best six are shown right away.
3. **Weak evidence** gives "not covered" without calling a model.
4. **Otherwise** Gemini (or Groq, if Gemini is unavailable) writes a short answer from numbered lines. The server removes any line ID the model was not shown, and any sentence left without one.

A link proves that the line exists and was shown to the model. It does not prove that the line supports the sentence. That is measured separately.

There is no vector database. The index is a few files in this repository, searched in memory. Neon Postgres holds rate limits, cached answers and feedback only, and the site works without it.

## What fails

Not measured yet. At least five failure cases with causes will be listed here.

## Run it

Needs Node 22.9 or newer.

```bash
npm install
npm run dev:fixture    # the whole interface on made-up test data, no keys needed
```

With the real index in `data/index` and keys in `.env.local` (copy `.env.example`):

```bash
npm run check:index
npm run check:providers
npm run dev
```

| Command | What it does |
|---|---|
| `npm run lint`, `npm run typecheck`, `npm test` | Checks to run before each commit |
| `npm run test:e2e` | Browser and accessibility tests, run by CI |
| `npm run build:demo` | Drafts the eight saved answers for you to approve |

Without `DATABASE_URL`, each visitor gets 3 questions an hour, counted in memory.

## Licence and credits

- Code: [MIT License](LICENSE)
- Transcripts and index: [CC BY-NC-SA 4.0](DATA_LICENSE.md)
- Lectures: [MIT OpenCourseWare 6.034 Artificial Intelligence, Fall 2010](https://ocw.mit.edu/courses/6-034-artificial-intelligence-fall-2010/), Prof. Patrick Winston. MIT does not endorse this project.
- Inspired by [Arykashid/RAG---Based-AI-Assistant](https://github.com/Arykashid/RAG---Based-AI-Assistant). No code was copied.

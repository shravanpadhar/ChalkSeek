# ChalkSeek
Read PROJECT_END_TO_END.md first. The code for all phases is written. What remains are its [YOU] steps.
New work: one phase or topic at a time, then stop.

- Laptop has no GPU and little RAM. No ML models, Docker or local databases.
- Do not run `next build` locally. CI and Vercel do that.
- Server-only code: lib/ai, lib/db.ts, lib/index-store.ts. Import "server-only" there.
- Every displayed metric comes from data/results/*.json.
- Never edit data/index by hand. Notebook 2 creates it.
- Before each commit: npm run lint && npm run typecheck && npm test

# Scout prototype

A throwaway version to try the idea. The real build follows `docs/superpowers/plans/`.

```bash
npm run prototype   # then open http://localhost:4200
npm test
```

It needs `GEMINI_API_KEY` or `GROQ_API_KEY` in `.env`. Gemini 3.6 Flash works first, and Qwen 3.8 takes over when Gemini is busy or slow. Finished runs are kept in `prototype/runs/`, which Git ignores.

Not included yet: robots.txt, full protection against private addresses, a check for real API limits, and the comparison with a single prompt.

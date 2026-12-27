# Scout prototype

A throwaway version to try the idea. The real build follows `docs/superpowers/plans/`.

```bash
npm run prototype   # then open http://localhost:4200
npm test
```

It needs `GEMINI_API_KEY` or `GROQ_API_KEY` in `.env`. Gemini 3.6 Flash works first, and Qwen 3.8 takes over when Gemini is busy, slow or at its limit. Finished runs are kept in `prototype/runs/`, which Git ignores. `npm test` also opens the page in Chrome, Brave or Playwright's Chromium, and skips that part when none is installed.

## Limits

Measured on 2026-12-27 with free keys:

- **AI:** Gemini allows 20 requests a day, Groq 100 a day and 1,000 answer tokens a minute. A search takes 6 to 9 requests and a plan takes 3. So about two searches a day run on Gemini, in about a minute each. After that Qwen takes over, needs several minutes and gives weaker ideas.
- **Websites:** of 40 addresses tried, Scout could read 29. The others refuse automated readers, need JavaScript, or didn't answer. For those, you can paste text from the website instead.

Not included yet: reading sites that need JavaScript, robots.txt, full protection against private addresses, and the comparison with a single prompt. Run it only on your own computer.

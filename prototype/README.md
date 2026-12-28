# Scout prototype

The working version of Scout. The [main README](../README.md) explains what it does and how the agents work together.

```bash
npm run prototype   # then open http://localhost:4200
npm test
```

It needs `GEMINI_API_KEY`, `GROQ_API_KEY` or an own model (`AI_KEY`, `AI_MODEL` and `AI_URL`) in `.env`. The own model works first when there is one, then Gemini 3.6 Flash, and Qwen 3.8 takes over when Gemini is busy, slow or at its limit. Finished runs are kept in `prototype/runs/`, which Git ignores. `npm test` also opens the page in Chrome, Brave or Playwright's Chromium, and skips that part when none is installed.

`npm run demo` makes the online demo in `dist/demo`: the same page with the recorded searches from `prototype/demo/`, as plain files without a server or a key. On GitHub, a workflow publishes it whenever `main` changes.

## Limits

Measured on 2026-12-27 with free keys:

- **AI:** Gemini allows 20 requests a day, Groq 100 a day and 1,000 answer tokens a minute. A search takes 6 to 10 requests and a plan takes 3. So about two searches a day run on Gemini, in about a minute each. After that Qwen takes over, needs several minutes and gives weaker ideas.
- **Websites:** of 40 addresses tried, Scout could read 29. The others refuse automated readers, need JavaScript, or didn't answer. For those, you can paste text from the website instead.

Not included yet: reading sites that need JavaScript, robots.txt, and the comparison with a single prompt. Run it only on your own computer.

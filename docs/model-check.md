# Model check

Status: tested on three companies on 2026-12-26. Not passed yet: the owner still has to judge the ideas and check the free limits.

## How the package works

`@google/genai` 3.12.0, `ai.interactions.create(params, options)`. "Tested" means against a local stand-in.

| Need | How | Source |
|---|---|---|
| Structured answer | `response_format: { type: 'text', mime_type: 'application/json', schema }`, with `z.toJSONSchema(...)` | Google's docs; request tested |
| Instructions | `system_instruction` | Tested |
| Answer and tokens | `output_text`, `usage.total_tokens` | Tested |
| No storage at Google | `store: false`. The default keeps each request, for 1 day on the free tier | Google's docs; request tested |
| No automatic resends | `maxRetries: 0` in the options | Tested: one request after a 429 |
| Stop and time limit | `signal` in the options | In the types; not tested |
| Rate limit | `RateLimitError` with `status` 429 and `headers.get('retry-after')` | Tested with an invented 429; the real one may differ |
| Daily limit | Unknown. Look at a real error before building Task 6 | |

## Open points for the build

- `cheerio` 1.2.0, the newest version, uses HTML parsers with published denial-of-service warnings (`parse5` up to 8.1.0, `domutils` up to 4.0.2). Scout reads untrusted pages, so solve this in Task 2 before the server uses it.
- Some sites give no text without JavaScript, or refuse automated readers. Of 12 well-known sites tried, 4 were unreadable. Say clearly which of the two happened.

- Two agents can suggest nearly the same idea. The Critic must also reject duplicates.
- A site can mention a sensitive event, such as a security incident. Don't quote it or build ideas on it.
- Ideas describe the company's internal work as if it were known. They must say that this is an assumption.
- A real overload is a 503 with `retry-after: 30`. Two resends were often not enough.

- The time limit did not hold: with 60 seconds per call, one company still took 225 seconds. Task 6 must enforce its own limit instead of relying on the package.
- Some models write special hyphens, which made real quotes look invented. The quote check now has to treat all hyphens alike (Task 3).
- The "customers" and "product" agents often choose the same problem. The new Critic rule catches it, but costs a retry.

## Results

Three companies, one run each, so these are impressions rather than a benchmark. Ideas ran without a Critic.

| Model | Real quotes | Finished ideas | Time per company | Ideas |
|---|---|---|---|---|
| `gemini-4-hydrogen` | 33 of 33 | 6 of 12 | 53 to 466 s | Best: specific and grounded |
| `gemini-3.6-flash` | 24 of 24 | 8 of 9 | 52 to 225 s | Specific, with some repeats |
| `gemini-3.8-flash` | 16 of 16 | 3 of 9 | Mostly overloaded | Specific, with some repeats |
| Groq `qwen/qwen3.8-27b` | 21 of 23 | 9 of 9 | 48 to 90 s | Weaker: general, sometimes cut off or incorrect |
| Groq `openai/gpt-oss-120b` | 18 of 24 | 9 of 9 | 47 to 70 s | Weaker: general, some already offered |

Hydrogen includes a second adesso run. Its ideas all timed out at a shorter limit.
Groq allows 8,000 tokens a minute, so its models read 14,000 characters in total instead of up to 48,000. That may explain part of the difference.

| Check | Needed | Result |
|---|---|---|
| Free limits, from the owner's AI Studio page | At least 3 full runs a day (39 calls) | Not known yet; no daily limit reached during the test |
| Quotes found on the page | At least 80% | Passed for Gemini (73 of 73) and Qwen (91%), not for gpt-oss (75%) |
| Useful and not obvious | At least 1 idea per company | Waiting for the owner |

## Proposal

Use `gemini-3.6-flash` first and Qwen on Groq when Gemini is busy or too slow. Waiting for the owner's decision.

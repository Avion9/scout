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

## Results

| Check | Needed | Result |
|---|---|---|
| Free limits, from the owner's AI Studio page | At least 3 full runs a day (39 calls) | Not known yet |
| Quotes found on the page | At least 80% | 41 of 41 |
| Useful and not obvious | At least 1 idea per company | Waiting for the owner |

| Model | Finished ideas | Speed |
|---|---|---|
| `gemini-3.8-flash` | 3 of 9. One company failed at the ideas, another never got an analysis | Mostly overloaded (503) |
| `gemini-4-hydrogen` | 6 of 9; the other 3 timed out after 3 minutes | 53 to 466 seconds for 4 calls |

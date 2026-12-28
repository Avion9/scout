# Use your own AI model

**Why:** employers and developers should be able to try Scout with an AI key they already have, and get better answers from a stronger model. The free models stay the default.

## What people do

They fill in three lines in `.env` and start Scout again:

```
AI_KEY=their key
AI_MODEL=the model's name
AI_URL=https://api.openai.com/v1
```

`.env.example` shows the address for OpenAI, Claude (`https://api.anthropic.com/v1`) and OpenRouter (`https://openrouter.ai/api/v1`). Model names are not suggested, because they go out of date.

## How it behaves

- **Order:** their model, then Gemini, then Qwen on Groq. Models without a key are skipped. Without the three lines, nothing changes.
- **When their model fails** (wrong key, unknown model, busy, no credit, no connection, no answer within two minutes, or three answers that can't be used), that agent continues with the next model, and the screen says why. The next agent tries their model first again.
- **Without a free key as backup,** the run stops with a message that names the line in `.env` to check: `AI_KEY`, `AI_MODEL` or `AI_URL`.
- **If only one or two of the lines are filled in,** a search doesn't start. Scout names the missing line, so nobody thinks their model is used when it isn't.
- **On screen,** each agent shows the name from `AI_MODEL` when that model answered. This needs a small addition: today the page doesn't show any model's name.
- **Same checks:** an answer in the wrong form goes back for correction, up to three tries, and invented quotes are still removed.

## How it is built

- One function in `prototype/models.ts` sends the request to `AI_URL` + `/chat/completions`, the format Groq already uses. No new package.
- The answer form is sent with `strict: true`, which Claude requires. Number limits (`minimum`, `maximum`) are left out, because Claude refuses them. Scout checks the answer against the full form itself.
- The full page text is sent. Only Groq's free plan needs it shortened.
- `AI_URL` must start with `https://`, so the key is never sent unprotected. The one exception is a model on the same computer (`http://localhost`).
- The key stays on the server. It is never sent to the page, saved with a run or shown in a message.

## Not included

A settings page, a different model per agent, a price display, and services that don't accept this request format.

## Approaches

- **A. One setting for any model. Chosen,** because it gives the most choice for the least code. People have to copy three values correctly. Anthropic describes this route to Claude as meant mainly for testing and comparing models, which is fine for a portfolio project.
- **B. A separate connection for each company.** Only one line to fill in, but more code, only the companies we add, and model choices that go out of date.

## Tests

With a stand-in AI service on this computer:

- their model is asked first, with the right address, key, model name and form
- each kind of failure moves on to the next model, or gives the right message when there is none
- a wrong form is sent back for correction
- one or two missing lines, or an unsafe address, are explained before a search starts
- the key never appears in saved runs or messages
- the free keys work as before

Real OpenAI and Claude models are not tested, because that needs a paid key. The README says so.

## README

A short part, "Use your own model": the three lines, that their AI company charges for each request (6 to 10 for a search and 3 for a plan, more when an answer has to be corrected), and what has not been tested.

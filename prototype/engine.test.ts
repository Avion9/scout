import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import * as z from 'zod'
import { locate, realQuotes, runBlueprint, runResearch } from './engine.ts'
import { createAsk, limitMessage, readOwnModel, type Ask } from './models.ts'
import { headline, planCalls, readRun, said } from './run.js'

const page = { url: 'https://a.example/', title: 'A', text: 'Members get 24/7-access to every club in town. '.repeat(20) }

test('keeps real quotes, also with special hyphens, and removes invented ones', () => {
  const { evidence, removed } = realQuotes([{ pageNumber: 1, quote: 'Members get 24/7‑access to every club' }, { pageNumber: 1, quote: 'Members get a free towel every single day' }], [page])
  assert.deepEqual([evidence.length, evidence[0].id, removed], [1, 'e1', 1])
})

test('a rejected idea gets one more try, and only accepted ideas can be chosen', async () => {
  const events: { type: string; [key: string]: unknown }[] = []
  let ideaCalls = 0
  const ask = (async ({ instructions, data }: { instructions: string; data: { ideas: { id: string }[] } }) => {
    const value = instructions.startsWith('You study') ? { summary: 's', customers: [], services: [], quotes: [1, 2, 3].map(() => ({ pageNumber: 1, quote: 'Members get 24/7-access to every club' })), likelyProblems: [] }
      : instructions.startsWith('You decide') ? { verdicts: data.ideas.map(({ id }) => ({ ideaId: id, accepted: id !== 'customers-1', reason: 'r' })) }
      : (ideaCalls++, { name: 'n', title: 't', today: 'p', withIdea: 's', how: 'h', evidenceIds: ['e1'] })
    return { value, tokens: 1, model: 'fake' }
  }) as unknown as Ask
  await runResearch({ ask, load: async () => ({ page, links: [] }), emit: (event) => events.push(event), signal: new AbortController().signal }, 'A', page.url)
  assert.equal(ideaCalls, 4)
  assert.deepEqual(events.at(-1), { type: 'choice.ready', ideaIds: ['internal-1', 'product-1', 'customers-2'] })
})

test('takes the quote and the text around it from the page itself', () => {
  const text = 'Another line.\nYou can  pause for “4 weeks” a year. More weeks cost 2,99 €.\nLast line.'
  assert.deepEqual(locate(text, 'pause for "4 weeks" a year.'), { quote: 'pause for “4 weeks” a year.', before: 'You can  ', after: ' More weeks cost 2,99 €.' })
  assert.equal(locate(text, 'pause for 5 weeks a year.'), null)
  assert.equal(locate(text, 'use for "4 weeks" a year. Mo')!.quote, 'pause for “4 weeks” a year. More')
  const long = locate(`${'Early words here. '.repeat(30)}The quote stands right here. ${'Later words here. '.repeat(30)}`, 'The quote stands right here.')!
  assert.ok(long.before.length <= 200 && long.before.startsWith('Early') && long.before.endsWith('here. '))
  assert.ok(long.after.length <= 200 && long.after.endsWith('here.'))
})

test('a translation is kept only when it differs from the quote', () => {
  const quote = 'Members get 24/7-access to every club'
  assert.deepEqual(realQuotes([{ pageNumber: 1, quote, english: quote }, { pageNumber: 1, quote, english: 'Other words' }], [page]).evidence.map((e) => e.english), ['', 'Other words'])
})

test('the screens know what each agent did, also after a second try', () => {
  const call = (callId: string, name: string, at: number, attempt = 1, extra = {}) => [{ type: 'agent.started', callId, name, attempt, at, ...extra }, { type: 'agent.finished', callId, summary: `${name} done`, at: at + 10 }]
  const run = readRun([{ type: 'run.started', company: 'A', at: 100 }, ...call('c1', 'Critic', 110), ...call('c2', 'Critic', 130, 2), { type: 'choice.ready', ideaIds: [], at: 150 }, ...call('c3', 'Architect', 200, 1, { ideaId: 'x' }), ...call('c4', 'Architect', 300, 1, { ideaId: 'x' })])
  assert.equal(said(run.calls.slice(0, 2), 'Waiting', 5), 'Waiting')
  assert.equal(said(run.calls.slice(0, 2), 'Waiting', 15), 'Working')
  assert.equal(said(run.calls.slice(0, 2), 'Waiting', 35), 'Second try')
  assert.equal(said(run.calls.slice(0, 2), 'Waiting', 50), 'Second try: Critic done')
  assert.equal(headline(run, 35), 'The Critic is checking the second tries')
  assert.deepEqual(planCalls(run.calls, 'x').map((c) => c.callId), ['c4'])
  assert.deepEqual([run.status, run.length, run.accepted.length], ['choosing', 50, 0])
})

test('names the model only when it is the person’s own', () => {
  const note = (extra: object) => readRun([{ type: 'run.started', company: 'A', at: 1 }, { type: 'agent.started', callId: 'c', name: 'Analyst', at: 2 }, { type: 'agent.finished', callId: 'c', summary: '3 real quotes', model: 'big-1', at: 3, ...extra }]).calls[0].note
  assert.deepEqual([note({ own: true }), note({})], ['3 real quotes, by big-1', '3 real quotes'])
})

test('a used-up free limit is explained, with the time to wait', async (t) => {
  assert.equal(limitMessage(39_240), 'The free AI limit is used up. Try again in about 11 hours.')
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 429, headers: { 'retry-after': '1200' } }))
  await assert.rejects(createAsk(undefined, 'key')({ instructions: '', data: {}, schema: z.object({}), signal: new AbortController().signal }), /limit is used up\. Try again in about 20 minutes/)
})

test('says whether the key or the connection to the AI is the problem', async (t) => {
  const request = { instructions: '', data: {}, schema: z.object({}), signal: new AbortController().signal }
  const answer = t.mock.method(globalThis, 'fetch', async () => new Response('{"error":{"code":400,"message":"API key not valid. Please pass a valid API key."}}', { status: 400, headers: { 'content-type': 'application/json' } }))
  await assert.rejects(createAsk('bad')(request), /Check GEMINI_API_KEY/)
  answer.mock.mockImplementation(async () => new Response('{}', { status: 401 }))
  await assert.rejects(createAsk(undefined, 'bad')(request), /Check GROQ_API_KEY/)
  answer.mock.mockImplementation(async () => { throw new TypeError('fetch failed') })
  await assert.rejects(createAsk(undefined, 'key')(request), /couldn't reach the AI/)
  await assert.rejects(createAsk('key')(request), /couldn't reach the AI/)
  const events: { type: string; [key: string]: unknown }[] = []
  await runResearch({ ask: createAsk(undefined, 'key'), load: async () => ({ page, links: [] }), emit: (event) => events.push(event), signal: request.signal }, 'A', page.url)
  assert.match(String(events.at(-1)!.message), /couldn't reach the AI/)
})

test('reads the settings for an own model, and explains what is wrong', () => {
  const all = { AI_KEY: ' k ', AI_MODEL: 'big-1', AI_URL: 'https://ai.example/v1/chat/completions/' }
  assert.equal(readOwnModel({ AI_KEY: '', AI_MODEL: ' ' }), null)
  assert.deepEqual(readOwnModel(all), { key: 'k', model: 'big-1', url: 'https://ai.example/v1' })
  assert.throws(() => readOwnModel({ ...all, AI_MODEL: ' ' }), /AI_MODEL is missing/)
  assert.throws(() => readOwnModel({ AI_KEY: 'k' }), /AI_MODEL and AI_URL are missing/)
  for (const AI_URL of ['http://ai.example/v1', 'http://localhost.ai.example/v1', 'ai.example']) assert.throws(() => readOwnModel({ ...all, AI_URL }), /AI_URL must start with https/)
  assert.equal(readOwnModel({ ...all, AI_URL: 'http://localhost:11434/v1' })?.url, 'http://localhost:11434/v1')
})

const own = { key: 'k-secret', model: 'big-1', url: 'https://ai.example/v1' }
const chat = (content: string) => Response.json({ choices: [{ message: { content } }], usage: { total_tokens: 5 } })

test('asks the own model first, in the form every service accepts', async (t) => {
  const sent: { url: string; init: RequestInit; body: any }[] = [], answers = ['{"picks":"wrong"}', '{"picks":[]}'], long = 'x'.repeat(5000)
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => { sent.push({ url, init, body: JSON.parse(String(init.body)) }); return chat(answers[sent.length - 1]) })
  const schema = z.object({ picks: z.array(z.object({ n: z.number().int() })) })
  assert.deepEqual(await createAsk('gemini', 'groq', own)({ instructions: 'Pick.', data: { text: long }, schema, signal: new AbortController().signal }), { value: { picks: [] }, tokens: 10, model: 'big-1', own: true })
  assert.equal(sent.length, 2)
  for (const { url, init, body } of sent) {
    assert.equal(url, 'https://ai.example/v1/chat/completions')
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer k-secret')
    assert.deepEqual([body.model, init.redirect, body.response_format.type, body.response_format.json_schema.strict], ['big-1', 'error', 'json_schema', true])
    assert.doesNotMatch(JSON.stringify(body.response_format), /minimum|maximum/)
    assert.ok(body.messages[1].content.includes(long))
  }
  assert.match(sent[1].body.messages[0].content, /had this problem/)
})

test('when the own model fails, says why and asks the next one', async (t) => {
  const error = (status: number) => () => new Response('{"error":{"message":"Wrong key k-secret"}}', { status })
  const refused = ['The AI service refused your key. Check AI_KEY in the .env file, then start Scout again.', 'big-1 refused the key'], unaccepted = ['The AI service didn\'t accept the request. Check AI_MODEL and AI_URL in the .env file, then start Scout again.', 'big-1 didn’t accept the request'], busy = ['Your AI model is busy, or your account has no credit left or reached its limit. Check your account with the AI service, or try again later.', 'big-1 is busy or at its limit']
  const cases: [string, (init: RequestInit) => Response, string[]][] = [
    ...[401, 403].map((n) => [`${n}`, error(n), refused] as [string, () => Response, string[]]),
    ...[400, 404].map((n) => [`${n}`, error(n), unaccepted] as [string, () => Response, string[]]),
    ['402', error(402), ['Your account with the AI service has no credit left.', 'big-1 has no credit left']],
    ...[429, 500, 529].map((n) => [`${n}`, error(n), busy] as [string, () => Response, string[]]),
    ['200 with an error inside, as OpenRouter does', () => Response.json({ error: { code: 429, message: 'k-secret' } }), busy],
    ['no connection', () => { throw new TypeError('fetch failed k-secret') }, ['Scout couldn\'t reach your AI service. Check AI_URL in the .env file and your internet connection.', 'big-1 couldn’t be reached']],
    ['a web page', () => new Response('<html>k-secret</html>'), ['AI_URL doesn\'t lead to an AI service. Check it in the .env file, then start Scout again.', 'AI_URL doesn’t lead to an AI service']],
    // The headers arrive and then nothing, until the time limit drops the request.
    ['too slow', (init) => new Response(new ReadableStream({ start(body) { init.signal!.addEventListener('abort', () => body.error(init.signal!.reason)) } })), ['Your AI model took longer than two minutes.', 'big-1 was too slow']],
  ]
  let answer = cases[0][1], asked = 0, last: AbortSignal | undefined
  t.mock.method(globalThis, 'fetch', async (url: unknown, init: RequestInit) => {
    if (String(url).startsWith(own.url)) { asked++; last = init.signal!; return answer(init) }
    return String(url).includes('groq.com') ? chat('{}') : new Response('{}', { status: 503 })
  })
  t.mock.method(AbortSignal, 'timeout', (ms: number) => { assert.equal(ms, 120_000); const stop = new AbortController(); setTimeout(() => stop.abort(new Error('time')), 10); return stop.signal })
  const reasons: string[] = [], request = { instructions: '', data: {}, schema: z.object({}), signal: new AbortController().signal, onSwitch: (reason: string) => reasons.push(reason) }
  for (const [name, stand, [message, reason]] of cases) {
    answer = stand
    await assert.rejects(createAsk(undefined, undefined, own)(request), { message }, name)
    assert.equal(last!.aborted, name === 'too slow', name)
    const { model, own: mine } = await createAsk(undefined, 'groq', own)(request)
    assert.deepEqual([model, mine, reasons.splice(0)], ['Qwen 3.8', undefined, [`${reason}, asking Qwen`]], name)
  }
  answer = error(401); asked = 0
  const ask = createAsk('gemini', 'groq', own)
  await ask(request); await ask(request)
  assert.equal(asked, 2)
  assert.deepEqual([reasons[0], reasons[2]], ['big-1 refused the key, asking Gemini', 'big-1 refused the key, asking Gemini'])
})

test('stopping a run drops the request to the own model and asks no other', async (t) => {
  const stop = new AbortController(), asked: string[] = []
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => new Promise((_, fail) => { asked.push(url); init.signal!.addEventListener('abort', () => fail(init.signal!.reason)); stop.abort() }))
  await assert.rejects(createAsk(undefined, 'groq', own)({ instructions: '', data: {}, schema: z.object({}), signal: stop.signal }))
  assert.deepEqual(asked, ['https://ai.example/v1/chat/completions'])
})

test('an own model that never gives a usable answer makes way for the next one', async (t) => {
  const asked: string[] = [], reasons: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string) => { const mine = url.startsWith(own.url); asked.push(mine ? 'own' : 'qwen'); return chat(mine ? '```json\n{}\n```' : '{}') })
  const request = { instructions: '', data: {}, schema: z.object({}), signal: new AbortController().signal, onSwitch: (reason: string) => reasons.push(reason) }
  assert.deepEqual(await createAsk(undefined, 'groq', own)(request), { value: {}, tokens: 20, model: 'Qwen 3.8' })
  assert.deepEqual([asked.splice(0), reasons], [['own', 'own', 'own', 'qwen'], ['big-1 gave no usable answer, asking Qwen']])
  await assert.rejects(createAsk(undefined, undefined, own)(request), { message: 'Your AI model gave no usable answer. Try again, or choose another AI_MODEL in the .env file.' })
  assert.equal(asked.length, 3)
})

// Over a real connection: after the headers, Node can lose the link between the signal and the answer when it frees memory.
test('the time limit and Stop also end an answer that has already started', async (t) => {
  setFlagsFromString('--expose-gc')
  const free = setInterval(runInNewContext('gc'), 20), closed: string[] = []
  const service = createServer((request, response) => { response.on('close', () => closed.push(request.url!)); response.writeHead(200).write(' ') })
  await new Promise<void>((done) => service.listen(0, done))
  t.after(() => { clearInterval(free); service.closeAllConnections(); service.close() })
  const timeout = AbortSignal.timeout.bind(AbortSignal), ms = { limit: 400, stop: 60_000 }
  for (const name of ['limit', 'stop'] as const) {
    const mock = t.mock.method(AbortSignal, 'timeout', () => timeout(ms[name])), stop = new AbortController()
    if (name === 'stop') setTimeout(() => stop.abort(), 400)
    const work = createAsk(undefined, undefined, { ...own, url: `http://localhost:${(service.address() as AddressInfo).port}/${name}` })({ instructions: '', data: {}, schema: z.object({}), signal: stop.signal })
    const end = await Promise.race([work.then(() => 'answered', (error) => error.message as string), new Promise((done) => setTimeout(done, 3000, 'still waiting'))])
    mock.mock.restore()
    assert.match(String(end), name === 'limit' ? /took longer than two minutes/ : /abort/)
    await new Promise((done) => setTimeout(done, 100))
    assert.ok(closed.some((url) => url.startsWith(`/${name}`)), `${name}: the service sees that the request is dropped`)
  }
})

test('reads the first links when the Researcher chooses none that exist', async () => {
  const read: string[] = []
  const ask = (async ({ instructions }: { instructions: string }) => { if (instructions.startsWith('You choose')) return { value: { picks: [{ linkNumber: 99, reason: 'r' }] }, tokens: 1, model: 'fake' }; throw new Error('enough') }) as unknown as Ask
  await runResearch({ ask, load: async (url) => { read.push(url); return { page: { ...page, url }, links: [{ number: 1, url: 'https://a.example/help', text: 'Help' }] } }, emit: () => {}, signal: new AbortController().signal }, 'A', page.url)
  assert.deepEqual(read, [page.url, 'https://a.example/help'])
})

test('when one planner fails, the other stops before the plan is reported as failed', async () => {
  const events: { type: string; [key: string]: unknown }[] = []
  let stopped = false
  const ask = (async ({ instructions, signal }: { instructions: string; signal: AbortSignal }) => {
    if (instructions.startsWith('You design')) return { value: { components: [], api: [] }, tokens: 1, model: 'fake' }
    if (instructions.startsWith('You plan the screens')) throw new Error('broken')
    await new Promise((done, fail) => { setTimeout(done, 300); signal.addEventListener('abort', () => { stopped = true; fail(new Error('stopped')) }) })
    return { value: { models: [] }, tokens: 1, model: 'fake' }
  }) as unknown as Ask
  await runBlueprint({ ask, load: async () => ({ page, links: [] }), emit: (event) => events.push(event), signal: new AbortController().signal }, 'A', 's', { id: 'x' } as Parameters<typeof runBlueprint>[3])
  assert.deepEqual([stopped, events.at(-1)], [true, { type: 'blueprint.failed', ideaId: 'x', message: 'broken' }])
  const length = events.length
  await new Promise((done) => setTimeout(done, 400))
  assert.equal(events.length, length)
})

// Opens the real page in a real browser. Needs Chrome, Brave or Playwright's Chromium, or a path in CHROME_PATH.
import assert from 'node:assert/strict'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'

const browserPath = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ...globSync(join(homedir(), 'Library/Caches/ms-playwright/chromium-*/chrome-mac*/*.app/Contents/MacOS/*')), '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((path) => path && existsSync(path))
const PORT = 4299, site = `http://localhost:${PORT}/`, demo = 'http://localhost:4293/scout/'
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
async function until<T>(get: () => Promise<T>, what: string): Promise<NonNullable<T>> {
  for (let i = 0; i < 100; i++) { const value = await get().catch(() => null); if (value) return value; await wait(100) }
  throw new Error(`Waited too long for: ${what}`)
}

const MODEL = 'm'.repeat(60)
/* A finished run with three ideas. The first has a plan. "old" comes from before the plain texts. */
function savedRun(old = false) {
  let at = 1_700_000_000_000
  const idea = (id: string, name: string) => old ? { id, title: `Old ${name}`, problem: 'The problem.', solution: 'The solution.', benefit: 'b', evidenceIds: ['e1'] } : { id, name, title: `Try ${name}`, today: 'Slow today.', withIdea: 'Fast then.', how: 'h', evidenceIds: ['e1'] }
  const ideas = [idea('customers-1', 'First'), idea('internal-1', 'Second'), idea('product-1', 'Third')]
  const plain = { steps: ['Open the app', 'Pick weeks', 'Pay'], see: 'Two screens.', behind: 'A service.', saved: 'The weeks.', needs: 'Access to payments.' }
  const blueprint = { summary: 'The summary.', ...(old ? {} : { plain }), stack: [{ layer: 'API', choice: 'Hono', reason: 'r', alternative: 'a' }],
    components: [{ id: 'web', name: 'Web app', kind: 'client', purpose: 'p' }, { id: 'api', name: 'API', kind: 'server', purpose: 'p' }, { id: 'db', name: 'Database', kind: 'data', purpose: 'p' }],
    connections: [{ from: 'web', to: 'api', label: 'request' }, { from: 'api', to: 'db', label: 'weeks' }], api: [{ id: 'a1', method: 'POST', path: '/weeks', purpose: 'p' }], buildSteps: ['1. Start\n2. Test it\n', '3. Finish'],
    screens: [{ name: 'Home', purpose: 'p', parts: ['x'], states: ['empty'], apiIds: ['a1'] }], endpoints: [{ apiId: 'a1', input: 'i', output: 'o', rules: ['r'] }], models: [{ name: 'Week', fields: [{ name: 'id', type: 'uuid' }] }], jobs: [], security: ['s'] }
  return JSON.stringify([{ type: 'run.started', company: old ? 'Older' : 'Example', url: 'https://example.com/' },
    { type: 'agent.started', callId: 'c1', name: 'Analyst' }, { type: 'agent.finished', callId: 'c1', summary: '3 real quotes', ...(old ? {} : { own: true, model: MODEL }) },
    { type: 'profile.ready', profile: { language: 'de' }, evidence: [{ id: 'e1', pageUrl: 'https://example.com/', quote: 'Zitat <b>eins</b>', ...(old ? {} : { before: 'Davor. ', after: ' Danach.', english: 'Quote one' }) }] },
    ...ideas.map((idea) => ({ type: 'idea.proposed', idea, attempt: 1 })), ...ideas.map(({ id }) => ({ type: 'idea.judged', verdict: { ideaId: id, accepted: true, reason: 'r' } })),
    { type: 'choice.ready', ideaIds: ideas.map(({ id }) => id) }, { type: 'blueprint.ready', ideaId: 'customers-1', blueprint }].map((event, i) => ({ seq: i + 1, at: at += 500, ...event })))
}

const folder = mkdtempSync(join(tmpdir(), 'scout-')), programs: ChildProcess[] = [], errors: string[] = []
let send: (method: string, params?: object) => Promise<any>
/** Runs code in the page and returns what it gives. */
const page = async (code: string) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true })
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  return result.value
}
const text = (selector: string) => page(`return document.querySelector(${JSON.stringify(selector)})?.innerText`)
const shows = (selector: string, words: string) => until(async () => (await text(selector))?.includes(words), `"${words}" in ${selector}`)
const click = (words: string, within = 'body') => page(`const b = [...document.querySelectorAll(${JSON.stringify(within)} + ' button')].find((b) => b.textContent.startsWith(${JSON.stringify(words)})); if (!b) throw new Error('No button: ' + ${JSON.stringify(words)}); b.click()`)
const open = async (hash: string, base = site) => { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: base + hash }); await until(() => page(`return document.querySelector("#main > *") && location.href.startsWith(${JSON.stringify(base)})`), 'the page') }
const size = (width: number) => send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: false })
const type = (value: string) => page(`const i = document.getElementById('answer'); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input', { bubbles: true }))`)

// Serves the demo as GitHub Pages does: plain files below /scout/, and a web page for anything unknown.
const asked: string[] = []
let trouble: { path: string; status: number } | null = null
const pages = createServer((request, response) => {
  asked.push(`${request.method} ${request.url}`)
  if (trouble && request.url!.endsWith(trouble.path)) return response.writeHead(trouble.status, { 'content-type': 'text/html' }).end('<h1>Sorry</h1>')
  const path = request.url!.replace(/^\/scout\/$/, '/scout/index.html'), file = join(folder, 'demo', path.replace(/^\/scout\//, ''))
  if (!path.startsWith('/scout/') || !existsSync(file)) return response.writeHead(404, { 'content-type': 'text/html' }).end('<h1>404</h1>')
  response.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', json: 'application/json' }[path.split('.').at(-1)!] ?? 'font/woff2' }).end(readFileSync(file))
})
const skip = browserPath ? false : 'No browser found. Set CHROME_PATH to test the page.'
before(async () => {
  if (skip) return
  writeFileSync(join(folder, 'new-run.json'), savedRun()); writeFileSync(join(folder, 'old-run.json'), savedRun(true))
  programs.push(spawn(process.execPath, [new URL('./server.ts', import.meta.url).pathname], { env: { ...process.env, PORT: String(PORT), RUNS_DIR: folder, GEMINI_API_KEY: 'test', GROQ_API_KEY: '', AI_KEY: '', AI_MODEL: '', AI_URL: '' }, stdio: 'ignore' }))
  const browser = spawn(browserPath!, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(folder, 'browser')}`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  programs.push(browser)
  const port = await new Promise<string>((done) => { let out = ''; browser.stderr!.on('data', (chunk) => { const found = /ws:\/\/[^:]+:(\d+)/.exec(out += chunk); if (found) done(found[1]) }) })
  const tab = await until(async () => ((await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as any[]).find((t) => t.type === 'page'), 'a browser tab')
  const socket = new WebSocket(tab.webSocketDebuggerUrl), open = new Map<number, (answer: any) => void>()
  await new Promise((done) => socket.addEventListener('open', done))
  let id = 0
  socket.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id) { open.get(m.id)?.(m.result ?? {}); open.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text) })
  send = (method, params = {}) => new Promise((done) => { open.set(++id, done); socket.send(JSON.stringify({ id, method, params })) })
  await send('Runtime.enable'); await send('Page.enable'); await size(1280)
  await until(() => fetch(site), 'the server')
  execFileSync(process.execPath, [new URL('./demo.ts', import.meta.url).pathname, join(folder, 'demo')])
  await new Promise<void>((done) => pages.listen(4293, done))
})
after(async () => {
  pages.close(); pages.closeAllConnections()
  await Promise.all(programs.map((program) => new Promise((done) => { program.on('exit', done); program.kill() })))
  rmSync(folder, { recursive: true, force: true, maxRetries: 5 })
})

test('the start asks two questions, keeps answers, and explains an unreadable website', { skip }, async () => {
  await open('')
  await shows('h1', 'Who are we building for?')
  await click('Next'); await shows('#problem', 'Enter a company name')
  await type('Nobody'); await click('Next'); await shows('h1', 'What is their website?')
  await type('nobody'); await click('Find ideas'); await shows('#problem', 'such as example.com')
  await click('Back'); assert.equal(await page('return document.getElementById("answer").value'), 'Nobody')
  await click('Next'); await type('nobody.invalid'); await click('Find ideas')
  await shows('h1', 'couldn’t read this website')
  await page('document.getElementById("pasted").value = "Too short"'); await click('Use this text'); await shows('.problem', 'at least 500')
})

test('the placeholder shows until someone goes into the field', { skip }, async () => {
  const hint = 'const i = document.getElementById("answer"); return [document.activeElement === i, getComputedStyle(i, "::placeholder").opacity]'
  await open(''); await wait(700) // the page takes no clicks while it fades in
  assert.deepEqual(await page(hint), [false, '1'])
  const [x, y] = await page('const r = document.getElementById("answer").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]')
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
  assert.deepEqual(await page(hint), [true, '0'])
  await page('document.activeElement.blur()'); assert.deepEqual(await page(hint), [false, '1'])
})

test('a moon goes around the field with every letter, and a wrong answer shakes it', { skip }, async (t) => {
  const reduced = (value: string) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] })
  t.after(() => reduced(''))
  const moon = () => page(`const s = getComputedStyle(document.querySelector('.field'), '::before'); return { at: parseFloat(s.offsetDistance), seen: s.opacity === '1' && s.display !== 'none' }`) as Promise<{ at: number; seen: boolean }>
  const drawn = () => page(`return getComputedStyle(document.querySelector('.field'), '::after').getPropertyValue('--drawn')`)
  const shakes = () => page(`return document.querySelector('.field').getAnimations().length`)
  await reduced('no-preference'); await open('')
  assert.equal((await moon()).seen, false); assert.equal(await drawn(), '0deg')
  await page(`document.getElementById('answer').focus()`)
  await until(async () => (await moon()).seen && await drawn() === '360deg', 'the outline and the moon')
  await type('ade'); await until(async () => (await moon()).at === 12, 'the moon after three letters')
  await type('a'); await until(async () => (await moon()).at === 4, 'the moon back after one letter')
  await type(''); await click('Next'); assert.equal(await shakes(), 1)

  await reduced('reduce'); await open('')
  await page(`document.getElementById('answer').focus()`)
  assert.equal(await drawn(), '360deg', 'the outline is there at once'); assert.equal((await moon()).seen, false)
  await click('Next'); await shows('.problem', 'Enter a company name'); assert.equal(await shakes(), 0)
})

test('one circle goes around the question, and it carries the name, then the website', { skip }, async () => {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  // Counts the separate marks on the line from the middle of the page to the bottom, and how much is drawn in all.
  const drawn = `await new Promise((r) => setTimeout(r, 150)); const c = document.querySelector('canvas'), { width, height, data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); let marks = 0, on = false, ink = 0
    for (let y = height >> 1; y < height; y++) { let any = false; for (let x = (width >> 1) - 60; x < (width >> 1) + 60; x++) any ||= data[(y * width + x) * 4 + 3] > 40; if (any && !on) marks++; on = any }
    for (let i = 3; i < data.length; i += 4) ink += data[i] > 40; return [marks, ink]`
  await open(''); const [marks, empty] = await page(drawn); assert.equal(marks, 1)
  await type('Nobody'); const [, name] = await page(drawn); assert.ok(name > empty * 1.5, `${empty} to ${name}`)
  const differs = async () => Math.abs((await page(drawn))[1] / name - 1) > .1
  await click('Next'); assert.equal(await differs(), false)
  await type('i.io'); assert.equal(await differs(), true)
  await send('Emulation.setEmulatedMedia', { features: [] })
})

test('a new user sees no earlier searches', { skip }, async () => {
  await open(''); await shows('.past', 'Already explored')
  await open('#/run/new-run'); await shows('.idea h1', 'Try First')
  await page('window.fetch = async () => Response.json([]); location.hash = ""'); await shows('h1', 'Who are we building for?'); await wait(300)
  assert.equal(await text('.past'), '')
})

test('an idea opens by its address, and choosing another one changes the address', { skip }, async () => {
  await open('#/run/new-run/idea/internal-1'); await shows('.idea h1', 'Try Second')
  await click('Third', '.stations'); await shows('.idea h1', 'Try Third')
  assert.equal(await page('return location.hash'), '#/run/new-run/idea/product-1')
  await open('#/run/missing'); await shows('h1', 'can’t be opened')
})

test('a quote shows its translation, the original with a highlight, and never runs as HTML', { skip }, async () => {
  await open('#/run/new-run'); await shows('.idea h1', 'Try First'); await click('Why this idea?')
  assert.equal(await text('dialog .said-en'), 'Quote one')
  assert.equal(await text('dialog .words'), 'Davor. Zitat <b>eins</b> Danach.')
  assert.deepEqual(await page('return [document.querySelector("dialog mark").children.length, document.querySelector("dialog .words").lang]'), [0, 'de'])
})

test('both switches end on the last choice, keep the keyboard focus and follow the back button', { skip }, async () => {
  await open('#/run/new-run/build/customers-1'); await shows('.path', 'Pick weeks')
  await click('Technical', '.views'); await shows('.map', 'Database')
  await page(`for (const t of ['Data', 'Frontend', 'Build steps', 'Backend']) { const b = [...document.querySelectorAll('.tabs button')].find((b) => b.textContent === t); b.focus(); b.click(); await new Promise((r) => setTimeout(r, 40)) }`)
  await wait(700)
  assert.deepEqual(await page('return [document.querySelector(".tabs [aria-current=true]").textContent, document.activeElement.textContent, document.querySelectorAll(".leaving").length, document.querySelector(".rows h2").textContent]'), ['Backend', 'Backend', 0, 'POST /weeks'])
  await page('history.back()'); await until(async () => await text('.tabs [aria-current=true]') === 'Build steps', 'the tab before')
  await click('Simple', '.views'); await until(() => page('return !document.querySelector(".tabs")'), 'the simple view')
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await click('Technical', '.views'); await shows('.map', 'Database')
  assert.equal(await page('return document.getAnimations().length'), 0)
  await send('Emulation.setEmulatedMedia', { features: [] })
})

test('a second plan says that it waits, and starts when the first is over', { skip }, async () => {
  await open('#/run/new-run'); await shows('.idea h1', 'Try First')
  await page(`window.asked = []; window.fetch = async (_, options) => { asked.push(JSON.parse(options.body).ideaId); return Response.json({}) }
    window.EventSource = class { constructor() { window.stream = this } addEventListener(type, run) { this[type] = run } close() {} }
    window.tell = (event) => stream.onmessage({ data: JSON.stringify({ at: Date.now(), ...event }) })
    location.hash = '#/run/new-run/build/internal-1'`)
  await shows('.making', 'The Architect'); await page(`tell({ type: 'idea.chosen', ideaId: 'internal-1' })`)
  await page(`location.hash = '#/run/new-run/build/product-1'`)
  await shows('.build h1', 'Try Third'); await shows('.making', 'Try Second')
  assert.deepEqual(await page('return asked'), ['internal-1'])
  await page(`tell({ type: 'blueprint.failed', ideaId: 'internal-1', message: 'm' }); stream.done()`)
  await shows('.making', 'The Architect'); assert.deepEqual(await page('return asked'), ['internal-1', 'product-1'])
})

test('build steps are separate, even when the AI wrote them as one text', { skip }, async () => {
  await open('#/run/new-run/build/customers-1/Build steps'); await shows('.build', 'Finish')
  assert.deepEqual(await page(`return [...document.querySelectorAll('.steps li')].map((li) => li.textContent)`), ['Start', 'Test it', 'Finish'])
})

test('runs from before the plain texts still open', { skip }, async () => {
  await open('#/run/old-run'); await shows('.idea', 'The problem.'); await shows('.idea', 'The solution.')
  await click('Why this idea?'); await shows('dialog mark', 'Zitat')
  await open('#/run/old-run/build/customers-1'); await shows('.plain', 'The summary.')
})

test('the demo goes from two companies to a plan for every idea, with nothing but its own files', { skip }, async () => {
  asked.length = 0
  await open('', demo); await shows('.start', 'Rauch')
  assert.equal(await text('h1'), 'Pick a company to explore')
  assert.match(await text('.start'), /Recorded searches\. Nothing runs live here\./)
  assert.deepEqual(await page('return [document.querySelectorAll("input").length, ...[...document.querySelectorAll("a")].map((a) => a.href)]'), [0, 'https://github.com/Avion9/scout', 'https://github.com/Avion9/scout#run-it'])
  assert.deepEqual(await page('await document.fonts.ready; return [...document.fonts].filter((f) => f.family === "Michroma").map((f) => f.status)'), ['loaded'])
  await click('adesso'); await until(() => page('return location.hash === "#/run/adesso/play"'), 'the replay'); await shows('.working', 'Researcher')
  await click('Skip to the ideas'); await shows('.idea', 'Idea 1 of 3 for adesso')
  assert.match(await text('#top'), /Other company/)
  for (const n of [0, 1, 2]) {
    await page(`document.querySelectorAll('.stations button')[${n}].click()`); const title = await text('.idea h1')
    await click('See how it works'); await shows('.build', 'What needs to be built'); assert.equal(await text('.build h1'), title)
    await click('Back to the idea'); await shows('.idea h1', title)
  }
  await click('Other company'); await shows('h1', 'Pick a company to explore')
  for (const one of asked) assert.match(one, /^GET \/scout\/($|run\.js$|[\w-]+\.woff2$|api\/runs\.json$|api\/runs\/adesso\.json$)/)
})

test('the demo types the company letter by letter, then opens only the one that was picked', { skip }, async (t) => {
  const reduced = (value: string) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] })
  t.after(() => reduced(''))
  const field = () => page(`return [document.querySelector('.shown').textContent, document.querySelector('.field').style.getPropertyValue('--letters')]`)
  const typed = (name: string) => until(async () => String(await field()) === `${name},${name.length}`, `${name} in the field`)
  await reduced('no-preference'); await open('', demo); await typed('adesso')
  assert.equal(await page(`return document.querySelector('.field').getAttribute('aria-hidden')`), 'true')
  await page(`window.seen = []; new MutationObserver(() => seen.push(document.querySelector('.shown').textContent)).observe(document.querySelector('.shown'), { childList: true, characterData: true, subtree: true })
    const [adesso, rauch] = document.querySelectorAll('.moves-on button'); rauch.click(); adesso.dispatchEvent(new Event('pointerenter')); adesso.click()`)
  await until(() => page('return location.hash === "#/run/rauch/play"'), 'the replay of Rauch')
  assert.deepEqual(await page('return seen'), ['R', 'Ra', 'Rau', 'Rauc', 'Rauch'])
  await wait(1200); assert.equal(await page('return location.hash'), '#/run/rauch/play')

  await open('', demo); await typed('adesso'); await click('Rauch'); await page('location.hash = "#/run/adesso/ideas"'); await shows('.idea', 'for adesso')
  await wait(1200); assert.match(await page('return location.hash'), /^#\/run\/adesso\/idea/, 'someone who left stays where they went')

  await reduced('reduce'); await open('', demo); await shows('.start', 'Rauch'); assert.deepEqual(await field(), ['adesso', '6'])
})

test('the demo shows which company is selected', { skip }, async () => {
  const looks = () => page(`return [...document.querySelectorAll('.moves-on button')].map((b) => [b.textContent, b.getAttribute('aria-current')])`)
  const fills = () => page(`return [...document.querySelectorAll('.moves-on button')].map((b) => getComputedStyle(b).backgroundColor)`)
  await open('', demo); await shows('.start', 'Rauch'); await wait(700)
  assert.deepEqual(await looks(), [['adesso', 'true'], ['Rauch', null]])
  const [picked, other] = await fills(); assert.notEqual(picked, other)
  const [x, y] = await page(`const r = document.querySelectorAll('.moves-on button')[1].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`)
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  await until(async () => String(await looks()) === 'adesso,,Rauch,true', 'Rauch selected'); await wait(400)
  assert.deepEqual(await fills(), [other, picked])
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 400 }); await wait(400)
  assert.deepEqual(await fills(), [other, picked], 'it stays selected when the mouse leaves')
})

test('the back button leads from the demo’s ideas to its start', { skip }, async () => {
  await open('', demo); await shows('.start', 'Rauch'); await click('Rauch'); await until(() => page('return location.hash === "#/run/rauch/play"'), 'the replay'); await shows('.working', 'Researcher')
  await click('Skip to the ideas'); await shows('.idea', 'for Rauch')
  await page('history.back()'); await until(() => page('return location.hash === "#/run/rauch/play" && !!document.querySelector(".working")'), 'the replay again')
  await page('history.back()'); await shows('h1', 'Pick a company to explore')
})

test('the demo explains a link or file that does not open', { skip }, async () => {
  await open('#/run/nope', demo); await shows('.told', 'It isn’t part of this demo.')
  await click('Other company'); await shows('.start', 'Rauch')
  await page('window.fetch = async () => { throw new TypeError("offline") }')
  await click('Rauch'); await shows('.told', 'The demo couldn’t be loaded. Check your internet connection, then try again.')
})

test('the demo gives a true reason and a way on when a file fails', { skip }, async (t) => {
  t.after(() => { trouble = null })
  const lost = 'The demo couldn’t be loaded. Check your internet connection, then try again.'
  // 503 is a busy server. A web page with 200 is what a hotel's Wi-Fi login gives.
  for (const status of [503, 200]) {
    trouble = { path: '/api/runs/rauch.json', status }
    await open('#/run/rauch/ideas', demo); await shows('.told', lost)
    trouble = null; await click('Other company'); await shows('.start', 'Rauch')
    await click('Rauch'); await shows('.working', 'Researcher')
    trouble = { path: '/api/runs.json', status }
    await open('', demo); await shows('.start', lost); assert.doesNotMatch(await text('.start'), /Not found|JSON/)
    trouble = null; await click('Try again'); await shows('.start', 'Rauch'); assert.doesNotMatch(await text('.start'), /couldn’t be loaded|Try again/)
  }
})

test('nothing sticks out on a phone, and the page has no errors', { skip }, async () => {
  await send('Emulation.setScrollbarsHidden', { hidden: true }) // on Linux the scroll bar takes room, on phones it doesn't
  await size(360)
  for (const hash of ['', '#/run/new-run', '#/run/new-run/play', '#/run/new-run/build/customers-1', '#/run/new-run/build/customers-1/Overview']) {
    await open(hash); await wait(300)
    assert.equal(await page('return document.documentElement.scrollWidth'), 360, hash)
  }
  await open('#/run/new-run'); await click('How Scout chose'); await shows('dialog', `3 real quotes, by ${MODEL}`)
  assert.deepEqual(await page('const d = document.querySelector("dialog"); return [d, ...d.querySelectorAll(".lanes, .lanes *")].filter((x) => x.clientWidth && x.scrollWidth > x.clientWidth).map((x) => x.className || x.tagName)'), [], 'the panel with a long model name')
  await open('', demo); await shows('.start', 'Rauch')
  assert.equal(await page('return document.documentElement.scrollWidth'), 360, 'the demo')
  assert.deepEqual(errors, [])
})

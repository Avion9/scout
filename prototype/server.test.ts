import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'

const status = (port: number, path: string) => new Promise<number>((done, fail) => { request({ port, host: '127.0.0.1', path, headers: { host: `localhost:${port}` } }, (response) => { response.resume(); done(response.statusCode!) }).on('error', fail).end() })
const until = async (ready: () => unknown) => { for (let i = 0; i < 50 && !await ready(); i++) await new Promise((done) => setTimeout(done, 100)) }
/** Starts Scout with only these settings, so a developer's own .env is never used. */
async function start(t: TestContext, port: number, settings: object, files: Record<string, string> = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'scout-server-'))
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text)
  const server = spawn(process.execPath, [new URL('./server.ts', import.meta.url).pathname], { env: { ...process.env, GEMINI_API_KEY: '', GROQ_API_KEY: '', AI_KEY: '', AI_MODEL: '', AI_URL: '', ...settings, PORT: String(port), RUNS_DIR: folder }, stdio: ['ignore', 'pipe', 'pipe'] })
  let out = ''
  for (const stream of [server.stdout, server.stderr]) stream.on('data', (chunk) => out += chunk)
  t.after(() => { server.kill(); rmSync(folder, { recursive: true, force: true }) })
  await until(async () => await status(port, '/').catch(() => 0) === 200)
  const api = (path: string, body?: object) => fetch(`http://localhost:${port}/api/runs${path}`, body ? { method: 'POST', body: JSON.stringify(body) } : {})
  return { folder, api, printed: () => out }
}

test('starts empty and despite damaged saved runs, and survives an odd address', async (t) => {
  const { api } = await start(t, 4298, {}, { 'cut-off.json': '[{"seq":1', 'empty.json': '[]' })
  assert.deepEqual(await (await api('')).json(), [])
  assert.equal(await status(4298, '//'), 400)
  assert.equal(await status(4298, '/'), 200)
})

const search = { company: 'A', url: 'example.com', text: 'We sell bikes. '.repeat(50) }
test('explains missing or incomplete settings before a search starts', async (t) => {
  const [half, none] = await Promise.all([start(t, 4296, { AI_KEY: 'k-secret', GEMINI_API_KEY: 'g' }), start(t, 4295, {})])
  for (const [{ api }, words] of [[half, /AI_MODEL and AI_URL are missing/], [none, /^Add an AI key to the \.env file, then start Scout again\.$/]] as const) {
    const answer = await api('', search)
    assert.equal(answer.status, 503); assert.match((await answer.json()).message, words)
    assert.deepEqual(await (await api('')).json(), [])
  }
})

test('an own model alone is enough, and its key stays out of saved runs and answers', async (t) => {
  let asked = 0
  const ai = createServer((request, response) => { asked++; response.writeHead(401).end(JSON.stringify({ error: { message: `Wrong key: ${request.headers.authorization}` } })) }).listen(4297)
  t.after(() => ai.close())
  const { folder, api, printed } = await start(t, 4294, { AI_KEY: 'k-secret', AI_MODEL: 'big-1', AI_URL: 'http://localhost:4297/v1' })
  const { id } = await (await api('', search)).json(), file = join(folder, `${id}.json`)
  await until(() => existsSync(file))
  const saved = readFileSync(file, 'utf8'), answered = await (await api(`/${id}`)).text()
  assert.ok(asked > 0)
  for (const text of [saved, answered]) assert.match(text, /Check AI_KEY/)
  assert.doesNotMatch(saved + answered + printed(), /k-secret/)
})

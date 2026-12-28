// PROTOTYPE: npm run prototype, then open http://localhost:4200
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import { pathToFileURL } from 'node:url'
import { runBlueprint, runResearch, type Idea } from './engine.ts'
import { createAsk, readOwnModel, type OwnModel } from './models.ts'
import { load, readAddress } from './site.ts'

const here = (path: string) => new URL(path, import.meta.url)
if (existsSync(here('../.env'))) process.loadEnvFile(here('../.env'))
const { GEMINI_API_KEY, GROQ_API_KEY } = process.env
let own: OwnModel | null = null, problem = ''
try { own = readOwnModel(process.env) } catch (error) { problem = (error as Error).message }
if (!own && !GEMINI_API_KEY && !GROQ_API_KEY) problem ||= 'Add an AI key to the .env file, then start Scout again.'
const ask = createAsk(GEMINI_API_KEY, GROQ_API_KEY, own)

type Event = { seq: number; at: number; type: string; [key: string]: unknown }
interface Run { events: Event[]; listeners: Set<ServerResponse>; stop?: AbortController }
const runs = new Map<string, Run>()
const folder = process.env.RUNS_DIR ? pathToFileURL(process.env.RUNS_DIR + '/') : here('./runs/')
await mkdir(folder, { recursive: true })
for (const file of await readdir(folder)) if (file.endsWith('.json')) try {
  const events = JSON.parse(await readFile(new URL(file, folder), 'utf8'))
  if (events[0]?.type !== 'run.started') throw new Error('no start')
  runs.set(file.slice(0, -5), { events, listeners: new Set() })
} catch { console.warn(`Skipped a saved run that can't be read: ${file}`) }

const port = Number(process.env.PORT) || 4200
const busy = () => [...runs.values()].some((run) => run.stop)
async function work(id: string, run: Run, job: (tools: Parameters<typeof runResearch>[0]) => Promise<void>) {
  run.stop = new AbortController()
  await job({ ask, load, signal: run.stop.signal, emit: (event) => {
    const full = { seq: run.events.length + 1, at: Date.now(), ...event } as Event
    run.events.push(full)
    for (const listener of run.listeners) listener.write(`data: ${JSON.stringify(full)}\n\n`)
  } })
  run.stop = undefined
  for (const listener of run.listeners) listener.end('event: done\ndata: {}\n\n')
  run.listeners.clear()
  // Written under another name first, so quitting halfway never leaves a damaged run.
  const file = new URL(`${id}.json`, folder), draft = new URL(`${id}.draft`, folder)
  try { await writeFile(draft, JSON.stringify(run.events, null, 1)); await rename(draft, file) } catch (error) { console.error(`Couldn't save this run: ${(error as Error).message}`) }
}

const files: Record<string, [URL, string]> = {
  '/': [here('./index.html'), 'text/html; charset=utf-8'],
  '/run.js': [here('./run.js'), 'text/javascript; charset=utf-8'],
  '/michroma.woff2': [here('../node_modules/@fontsource/michroma/files/michroma-latin-400-normal.woff2'), 'font/woff2'],
  '/mona-sans.woff2': [here('../node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2'), 'font/woff2'],
  '/mona-sans-ext.woff2': [here('../node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-ext-wdth-normal.woff2'), 'font/woff2'],
}
const send = (response: ServerResponse, status: number, body: unknown) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
createServer(async (request, response) => {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/
  const origin = request.headers.origin
  if (!local.test(request.headers.host ?? '') || (origin && !local.test(origin.replace(/^http:\/\//, '')))) return send(response, 403, { message: 'Local use only.' })
  try {
    const { pathname, searchParams } = new URL(request.url!, 'http://localhost')
    const [, id, action] = /^\/api\/runs\/([\w-]+)(?:\/(\w+))?$/.exec(pathname) ?? []
    const run = runs.get(id)
    if (request.method === 'GET' && Object.hasOwn(files, pathname)) {
      const [file, type] = files[pathname]
      return response.writeHead(200, { 'content-type': type, 'cache-control': type === 'font/woff2' ? 'max-age=86400' : 'no-cache', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src data:" }).end(await readFile(file))
    }
    if (request.method === 'GET' && pathname === '/api/runs') return send(response, 200, [...runs].map(([id, { events, stop }]) => {
      const start = events[0]
      const chosen = (events.find((event) => event.type === 'choice.ready')?.ideaIds ?? []) as string[]
      const titles = events.filter((event) => event.type === 'idea.proposed' && chosen.includes((event.idea as Idea).id)).map((event) => (event.idea as Idea).title)
      return { id, company: start.company, url: start.url, at: start.at, titles, working: !!stop }
    }).filter((item) => item.titles.length || item.working).sort((a, b) => a.at - b.at))
    if (run && request.method === 'GET' && !action) return send(response, 200, { events: run.events, working: !!run.stop })
    if (run && request.method === 'GET' && action === 'events') {
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      for (const event of run.events.slice(Number(searchParams.get('after')) || 0)) response.write(`data: ${JSON.stringify(event)}\n\n`)
      if (!run.stop) return response.end('event: done\ndata: {}\n\n')
      run.listeners.add(response)
      return request.on('close', () => run.listeners.delete(response))
    }
    if (run && request.method === 'POST' && action === 'stop') { run.stop?.abort(); return send(response, 200, {}) }
    if (request.method === 'POST' && (pathname === '/api/runs' || (run && action === 'blueprints'))) {
      let body = ''
      for await (const chunk of request) if ((body += chunk).length > 40_000) return send(response, 413, { message: 'Too much text.' })
      const input = JSON.parse(body) as { company?: string; url?: string; text?: string; ideaId?: string }
      if (problem) return send(response, 503, { message: problem })
      if (busy()) return send(response, 409, { message: 'Scout is still working on something else. Wait until it is done, or stop it.' })
      if (run) {
        const idea = run.events.find((event) => event.type === 'idea.proposed' && (event.idea as Idea).id === input.ideaId)?.idea as Idea | undefined
        const allowed = (run.events.find((event) => event.type === 'choice.ready')?.ideaIds as string[] | undefined)?.includes(input.ideaId ?? '')
        if (!idea || !allowed) return send(response, 400, { message: "This idea wasn't accepted, so it has no blueprint." })
        const profile = run.events.find((event) => event.type === 'profile.ready')!.profile as { summary: string }
        void work(id, run, (tools) => runBlueprint(tools, String(run.events[0].company), profile.summary, idea))
        return send(response, 201, { id })
      }
      const company = input.company?.trim() ?? ''
      let url: string
      try { url = readAddress(input.url ?? '') } catch { return send(response, 400, { message: 'Enter a public website address, such as example.com.' }) }
      if (!company || company.length > 100) return send(response, 400, { message: 'Enter a company name of up to 100 characters.' })
      const text = input.text?.trim().slice(0, 16_000)
      if (text !== undefined && text.length < 500) return send(response, 400, { message: 'Paste a little more text, at least 500 characters.' })
      const newId = randomUUID()
      const created: Run = { events: [], listeners: new Set() }
      runs.set(newId, created)
      void work(newId, created, (tools) => runResearch(text ? { ...tools, load: async () => ({ page: { url, title: company, text }, links: [] }) } : tools, company, url))
      return send(response, 201, { id: newId })
    }
    send(response, 404, { message: 'Not found.' })
  } catch (error) { console.error((error as Error).name); if (!response.headersSent) send(response, 400, { message: "Scout couldn't read that request." }) }
}).listen(port, '127.0.0.1', () => console.log(`Scout prototype: http://localhost:${port}`))

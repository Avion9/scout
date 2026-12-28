// npm run demo: makes the online demo, a folder of plain files with the app's page and the recorded searches in prototype/demo.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { files, POLICY } from './files.ts'
import { readRun } from './run.js'

const out = resolve(process.argv[2] ?? 'dist/demo')
await mkdir(join(out, 'api/runs'), { recursive: true })
for (const [name, [file]] of Object.entries(files)) if (name !== '/') await copyFile(file, join(out, name))

const page = await readFile(files['/'][0], 'utf8'), start = '<html lang="en">\n<head>\n'
if (!page.includes(start)) throw new Error('The start of index.html has changed, so it can\'t be marked as the demo.')
await writeFile(join(out, 'index.html'), page.replace(start, `<html lang="en" data-demo>\n<head>\n<meta http-equiv="Content-Security-Policy" content="${POLICY}">\n`))

const runs = []
for (const id of ['adesso', 'rauch']) {
  const events = JSON.parse(await readFile(new URL(`./demo/${id}.json`, import.meta.url), 'utf8')), run = readRun(events)
  runs.push({ id, company: run.company, titles: run.accepted.map((idea: { title: string }) => idea.title) })
  await writeFile(join(out, `api/runs/${id}.json`), JSON.stringify({ events, working: false }))
}
await writeFile(join(out, 'api/runs.json'), JSON.stringify(runs))
console.log(`The demo is in ${out}`)

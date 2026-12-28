// The files the page is made of. The server sends them, and the demo is a copy of them.
const from = (path: string) => new URL(path, import.meta.url)
export const files: Record<string, [URL, string]> = {
  '/': [from('./index.html'), 'text/html; charset=utf-8'],
  '/run.js': [from('./run.js'), 'text/javascript; charset=utf-8'],
  '/michroma.woff2': [from('../node_modules/@fontsource/michroma/files/michroma-latin-400-normal.woff2'), 'font/woff2'],
  '/mona-sans.woff2': [from('../node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2'), 'font/woff2'],
  '/mona-sans-ext.woff2': [from('../node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-ext-wdth-normal.woff2'), 'font/woff2'],
}
export const POLICY = "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src data:"

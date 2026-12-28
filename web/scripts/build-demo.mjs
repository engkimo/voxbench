import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

// Keep the demo independent of the inspector's proxy, public files and local .env.
process.env.NODE_ENV = 'production'
const { output } = await build({
  configFile: false,
  publicDir: false,
  envFile: false,
  envPrefix: [],
  build: {
    write: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: 'src/demo/main.tsx',
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
})

const script = output.find(item => item.type === 'chunk' && item.isEntry)
const styles = output.find(item => item.type === 'asset' && item.fileName.endsWith('.css'))
if (output.length !== 2 || !script || !styles || script.imports.length || script.dynamicImports.length) {
  throw new Error('The standalone demo requires one script, one stylesheet and no external imports.')
}

// Include notices for the runtime packages actually bundled into the download.
const packages = new Set()
for (const id of script.moduleIds) {
  const pkg = id.match(/\/node_modules\/((?:@[^/]+\/)?[^/]+)\//)
  if (pkg) packages.add(pkg[1])
}
const notices = await Promise.all([...packages].sort().map(async name =>
  `${name}\n${await readFile(`node_modules/${name}/LICENSE`, 'utf8')}`
))

notices.unshift('VoxBench\n' + await readFile('../LICENSE', 'utf8'))

// Classic inline scripts also work when the downloaded file is opened via file://.
const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
    <title>VoxBench · RTP timing demo</title>
    <link rel="icon" href="data:,">
    <style>${styles.source.replace(/<\/(style)/gi, '<\\/$1')}</style>
  </head>
  <body>
    <noscript>Enable JavaScript to compare the two synthetic calls.</noscript>
    <div id="root"></div>
    <script>${script.code.replace(/<\/(script)/gi, '<\\/$1')}</script>
    <pre hidden>${notices.join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</pre>
  </body>
</html>
`
await mkdir('dist/demo', { recursive: true })
await writeFile('dist/demo/index.html', html)
console.log('Built dist/demo/index.html')

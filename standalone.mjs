import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'

// One offline file for quick playtests, including the bundled local fonts.
const read = (path) => readFileSync('dist' + path, 'utf8')
// The online build fetches the sculpt data on demand. Inline all modules
// for file://, where relative module imports are blocked by the browser.
const { output } = await build({
  logLevel: 'error',
  build: { write: false, rolldownOptions: { output: { codeSplitting: false } } },
})
const script = output.find((asset) => asset.type === 'chunk' && asset.isEntry).code
let html = read('/index.html')
html = html.replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, path) => {
  const css = read(path).replace(/url\(["']?(\/assets\/[^'")]+)["']?\)/g, (_, font) => {
    const data = readFileSync('dist' + font).toString('base64')
    return 'url(data:font/' + font.split('.').pop() + ';base64,' + data + ')'
  })
  return '<style>' + css + '</style>'
})
html = html.replace(
  /<script type="module" crossorigin src="([^"]+)"><\/script>/,
  () => '<script type="module">' + script.replace(/<\/script/gi, '<\\/script') + '</script>',
)
if (/(href|src)="\/assets\//.test(html)) throw new Error('Unbundled content')
const licenses = ['three', '@fontsource/nunito']
  .map((pkg) => readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n')
writeFileSync('dist/Pocket-Harvest.html', html + '\n<!--\n' + licenses + '\n-->')
writeFileSync('dist/LICENSES.txt', licenses)

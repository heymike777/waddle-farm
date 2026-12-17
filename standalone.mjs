import { readFileSync, writeFileSync } from 'node:fs'

// One offline file for quick playtests, including the bundled local fonts.
const read = (path) => readFileSync('dist' + path, 'utf8')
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
  (_, path) => '<script type="module">' + read(path).replace(/<\/script/gi, '<\\/script') + '</script>',
)
if (/(href|src)="\/assets\//.test(html)) throw new Error('Unbundled content')
const licenses = ['three', '@fontsource/nunito']
  .map((pkg) => readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n')
writeFileSync('dist/Pocket-Harvest.html', html + '\n<!--\n' + licenses + '\n-->')
writeFileSync('dist/LICENSES.txt', licenses)

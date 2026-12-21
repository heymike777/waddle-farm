// Production bundles on loopback only. No injected probe or fixture goes into the deployed game.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { build } from 'vite'
import { localFarm, demoKey } from '../src/local-farm.js'
import { openPad, upgrades } from '../src/chapter.js'
import { helperSlot, isHire, shiftSeconds } from '../src/economy.js'
import { bins, couriers } from '../src/supply.js'

const {
  values: { ios, before, seconds = '7', out, reverse },
} = parseArgs({
  options: {
    ios: { type: 'string' },
    before: { type: 'string' },
    seconds: { type: 'string' },
    out: { type: 'string' },
    reverse: { type: 'boolean' },
  },
})
assert.ok(+seconds >= 2 && +seconds <= 45)
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16000000 })
// Only use trusted revisions with the same game format and dependencies.
const ref = before && git('rev-parse', '--verify', '--end-of-options', before + '^{commit}').trim()

function fixture(staffed) {
  let db = null
  localFarm({ getItem: () => db, setItem: (_, v) => (db = v) }, { demo: true })
  const p = JSON.parse(db)
  p.active = 2
  p.fields[0].inventory = 0
  const start = Math.floor(Date.now() / 1000),
    end = start + shiftSeconds
  for (const [i, f] of p.fields.entries()) {
    const d = f.depot
    // Identical upgraded buildings and initial feed in both runs. Seed the
    // suppliers as well so carriers do not wait for a long production chain.
    if (i !== 9) d.stock[bins[i][0]] = 12
    if (couriers.includes(i)) {
      for (const id of bins[i].slice(i === 9 ? 0 : 1)) d.stock[id] = 4
      if (staffed) d.until = d.second.until = end
    }
    f.until = Array(Math.max(6, upgrades[i].length)).fill(staffed ? end : 0)
    if (i < 2) {
      f.ready.fill(0)
      f.worker = staffed
      continue
    }
    upgrades[i].forEach(([, max], j) => {
      if (openPad(i, j)) f.upgrades[j] = isHire(i, j) ? Number(staffed) : max
    })
    if (i === 7) f.site = 63
    if (i === 8 && staffed) f.flags = 17
    f.handTimes = [0, 0]
    if (helperSlot[i] >= 0 && staffed) f.assistant = { at: start, stock: Array(12).fill(0) }
  }
  return p
}

// Inserted only into the benchmark's in-memory copy of main.js. Sample rendered
// frames, not the simulation's clamped dt. Include shadow and postprocess passes.
function probe() {
  const gl = renderer.getContext(),
    debug = gl.getExtension('WEBGL_debug_renderer_info')
  const metadata = {
    size: [innerWidth, innerHeight],
    gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    mobile,
  }
  renderer.info.autoReset = false
  // Columns: segment, active zone, raw frame ms, update ms, submit ms,
  // draw calls, submitted triangles, renderer pixel ratio, visible zones.
  const rows = []
  let started,
    previousFrame,
    finished = false
  const duration = Number(new URLSearchParams(location.search).get('seconds')) * 1000
  const warm = 4000
  let section = -1
  function move(x, z, key) {
    stopMovement()
    velocity.set(0, 0)
    player.set(x, 0, z)
    focus.set(x, 0, z - 1)
    if (key) keys.add(key)
  }
  function report(data) {
    finished = true
    stopMovement()
    fetch('./result', { method: 'POST', body: JSON.stringify(data) }).then(async (r) => {
      const next = await r.text()
      if (next) location.replace(next)
      else document.body.textContent = 'Frame test complete'
    })
  }
  document.addEventListener('visibilitychange', () => {
    if (!finished && document.hidden) report({ error: 'Page hidden during measurement' })
  })
  return (now, cpu, submit) => {
    if (finished) return
    started ??= now
    const elapsed = now - started - warm
    const dt = now - previousFrame
    previousFrame = now
    if (elapsed < 0) return
    const index = Math.floor(elapsed / duration)
    if (index >= 4) {
      const s = account.state
      report({ metadata, rows, revision: s.rev, sales: s.fields.map((f) => f.sales), coins: s.coins })
      return
    }
    if (index !== section) {
      section = index
      if (index === 1) move(-5.95, 7.6, 'ArrowDown')
      if (index === 2) move(0, 0.34)
      if (index === 3) move(-5.7, 0.34, 'ArrowLeft')
      return
    }
    if (index === 1 && stage === 5 && player.z >= -7.5) keys.clear()
    if (index === 3 && stage === 4 && player.x <= 5.4) keys.clear()
    const { calls, triangles } = renderer.info.render
    rows.push([
      index,
      stage,
      dt,
      cpu,
      submit,
      calls,
      triangles,
      renderer.getPixelRatio(),
      [...zones.values()].filter((z) => z.scene.visible).length,
    ])
  }
}

async function bundle(commit) {
  const prefix = process.cwd() + '/'
  const { output } = await build({
    configFile: false,
    envFile: false,
    logLevel: 'error',
    publicDir: false,
    build: { write: false, target: 'esnext' },
    plugins: [
      {
        name: 'frame-probe',
        enforce: 'pre',
        transform(code, id) {
          if (!id.startsWith(prefix + 'src/')) return
          const path = id.slice(prefix.length)
          if (commit && /\.(js|css)$/.test(path)) code = git('show', commit + ':' + path)
          if (path !== 'src/main.js') return code
          assert.ok(code.includes('  render(scene)\n  requestAnimationFrame(frame)'))
          return code
            .replace(
              'function frame(now) {',
              'const sample = (' +
                probe.toString() +
                ')()\nfunction frame(now) {\n const t0 = performance.now()',
            )
            .replace(
              '  render(scene)\n  requestAnimationFrame(frame)',
              '  const t1=performance.now();renderer.info.reset();render(scene);sample(now,t1-t0,performance.now()-t1)\n  requestAnimationFrame(frame)',
            )
        },
      },
    ],
  })
  return new Map(output.map((o) => ['/' + o.fileName, o.code ?? o.source]))
}

function summary(rows) {
  const result = {}
  for (const [i, name] of ['coop', 'bridge', 'dairy', 'road'].entries()) {
    const frames = rows.filter((r) => r[0] === i)
    const avg = (k) => frames.reduce((n, r) => n + r[k], 0) / frames.length
    const times = frames.map((r) => r[2]).sort((a, b) => a - b)
    const round = (n) => +n.toFixed(2)
    result[name] = {
      fps: round(1000 / avg(2)),
      p95: round(times[Math.ceil(times.length * 0.95) - 1]),
      max: round(times.at(-1)),
      over50: times.filter((t) => t > 50).length,
      cpu: round(avg(3)),
      submit: round(avg(4)),
      calls: Math.round(avg(5)),
      triangles: Math.round(avg(6)),
      dpr: round(avg(7)),
      zones: round(avg(8)),
    }
  }
  return result
}

// The fixture and probe require a matching index, dependency graph and data format.
if (ref) {
  const files = git(
    'diff',
    '--name-only',
    ref,
    '--',
    'index.html',
    'package.json',
    'package-lock.json',
    'skins.json',
    'src',
  )
    .split('\n')
    .filter(Boolean)
  assert.ok(
    files.every((path) => /^src\/.*\.(js|css)$/.test(path)),
    'Use a baseline with matching data, markup and dependencies',
  )
}
const current = await bundle()
const old = ref && (await bundle(ref))
const runs = [
  ['current', true],
  ['current', false],
]
if (old) runs.push(['before', false], ['before', true])
if (reverse) runs.reverse()
const results = []
let index = 0
const url = () => '/?demo=1&seconds=' + seconds + '&run=' + index
const done = Promise.withResolvers()
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  res.setHeader('Cache-Control', 'no-store')
  if (path === '/result' && req.method === 'POST') {
    let data = ''
    req.on('data', (chunk) => (data += chunk))
    req.on('end', () => {
      try {
        const run = JSON.parse(data)
        assert.ok(!run.error, run.error)
        const [version, staffed] = runs[index]
        const stats = summary(run.rows)
        console.log(version, staffed ? 'crew' : 'idle', run.metadata, run.revision, run.sales)
        console.table(stats)
        results.push({ version, staffed, stats, ...run })
        assert.ok(run.metadata.mobile)
        for (const [segment, zone] of [
          [0, 2],
          [1, 5],
          [2, 5],
          [3, 4],
        ])
          assert.ok(
            run.rows.some((r) => r[0] === segment && r[1] === zone),
            'Missed zone ' + zone + ' in segment ' + segment,
          )
        if (staffed) assert.ok(run.revision > 2 && run.coins > 50000, 'Inactive crew')
        else assert.equal(run.coins, 50000, 'Unexpected sales without crew')
        if (++index < runs.length) res.end(url())
        else {
          res.end()
          done.resolve()
        }
      } catch (e) {
        res.end()
        done.reject(e)
      }
    })
    return
  }
  const [version, staffed] = runs[index] ?? runs[0]
  const assets = version === 'current' ? current : old
  if (path === '/') {
    const init = JSON.stringify(JSON.stringify(fixture(staffed)))
    const setup =
      '<script>sessionStorage.setItem("' +
      demoKey +
      '",' +
      init +
      ');window.onerror=(msg)=>fetch("/result",{method:"POST",body:JSON.stringify({error:String(msg)})})</script>'
    res.setHeader('Content-Type', 'text/html')
    res.end(
      assets
        .get('/index.html')
        .toString()
        .replace('<head>', '<head>' + setup),
    )
  } else if (assets.has(path)) {
    res.setHeader(
      'Content-Type',
      path.endsWith('.js')
        ? 'text/javascript'
        : path.endsWith('.css')
          ? 'text/css'
          : 'application/octet-stream',
    )
    res.end(assets.get(path))
  } else res.writeHead(404).end()
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const start = 'http://127.0.0.1:' + server.address().port + url()
let browser
const timeout = setTimeout(() => done.reject(Error('Test timed out')), runs.length * (seconds * 4000 + 22000))
try {
  if (ios) execFileSync('xcrun', ['simctl', 'openurl', ios, start])
  else {
    browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] })
    const page = await browser.newPage({
      viewport: { width: 402, height: 714 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    })
    page.on('pageerror', (e) => done.reject(e))
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 180))
    })
    await page.goto(start)
  }
  await done.promise
} finally {
  clearTimeout(timeout)
  mkdirSync('test-results', { recursive: true })
  writeFileSync(
    out ?? 'test-results/fps-' + (ios ? 'ios' : 'chrome') + '.json',
    JSON.stringify({ ref, head: git('rev-parse', 'HEAD').trim(), seconds, results }),
  )
  await browser?.close()
  server.close()
}

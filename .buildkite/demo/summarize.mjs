// Usage: node summarize.mjs results/
// Expects results/builds/*.json (Buildkite REST "get a build" responses) and
// results/metrics/<job id>.json (artifacts from test jobs). Drops nothing silently.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const VCPU = 2
const dir = process.argv[2]
const load = (d) => readdirSync(join(dir, d)).filter((f) => f.endsWith('.json'))
  .map((f) => [f.replace('.json', ''), JSON.parse(readFileSync(join(dir, d, f)))])
const metrics = Object.fromEntries(load('metrics'))
const sec = (a, b) => (a && b ? (Date.parse(b) - Date.parse(a)) / 1000 : null)
export const median = (xs) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const rows = load('builds').map(([, b]) => {
  const jobs = b.jobs.filter((j) => j.type === 'script' && j.started_at)
  const m = jobs.map((j) => metrics[j.id]).filter(Boolean)
  return {
    build: b.number, url: b.web_url, state: b.state, arm: b.env.DEMO_ARM, cache: b.env.DEMO_CACHE,
    scenario: b.branch, pilot: b.env.DEMO_PILOT === '1',
    wall: sec(b.created_at, b.finished_at),
    queue: jobs.reduce((n, j) => n + (sec(j.runnable_at ?? j.scheduled_at, j.started_at) ?? 0), 0),
    vcpuMin: jobs.reduce((n, j) => n + (sec(j.started_at, j.finished_at) ?? 0), 0) * VCPU / 60,
    setup: m.reduce((n, x) => n + x.setupSeconds, 0),
    test: m.reduce((n, x) => n + x.testSeconds, 0),
    tests: m.flatMap((x) => Object.values(x.perPackage)).reduce((n, p) => n + p.tests, 0),
    packages: m.flatMap((x) => x.projects).length,
    cacheStates: m.map((x) => x.cacheState).join('+'),
  }
})
const group = {}
for (const r of rows.filter((r) => !r.pilot)) {
  // A warm build where any job missed the cache is counted on its own line.
  const missed = r.cache === 'warm' && r.cacheStates.includes('miss')
  const key = [r.arm, ['A', 'C'].includes(r.arm) ? 'full' : r.scenario, missed ? 'warm (missed)' : r.cache].join(' | ')
  ;(group[key] ??= []).push(r)
}
const f = (x, d = 0) => (x == null ? 'n/a' : x.toFixed(d))
console.log('| Setup | Passed / runs | Median total s (range) | Median queue s | Median setup s | Median test s | Median job vCPU min | Tests |')
console.log('|---|---|---|---|---|---|---|---|')
for (const [k, rs] of Object.entries(group).sort()) {
  const ok = rs.filter((r) => r.state === 'passed')
  const med = (key) => median(ok.map((r) => r[key]))
  const w = ok.map((r) => r.wall)
  const range = w.length ? ` (${f(Math.min(...w))}–${f(Math.max(...w))})` : ''
  console.log(`| ${k.replaceAll(' | ', ', ')} | ${ok.length} / ${rs.length} | ${f(med('wall'))}${range} | ${f(med('queue'))} | ${f(med('setup'))} | ${f(med('test'))} | ${f(med('vcpuMin'), 1)} | ${[...new Set(ok.map((r) => r.tests))].join(', ')} |`)
}
console.log('\nEvery build:\n')
for (const r of rows) console.log(`- [#${r.build}](${r.url}) ${r.arm} ${r.scenario} ${r.cache} cache=${r.cacheStates} ${r.state}${r.pilot ? ' (pilot, excluded)' : ''}`)

// Runs the selected packages, then checks that every one of them really ran tests.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { affectedProjects, allProjects } from './lib.mjs'

const select = process.env.DEMO_SELECT
const projects = select === 'all' ? allProjects() : select === 'affected' ? affectedProjects() : select.split(',')
const started = Date.now()
let out = ''
const code = projects.length === 0 ? 0 : await new Promise((resolve) => {
  const child = spawn('npx', ['--no-install', 'nx', 'run-many', '--target=test:lib',
    `--projects=${projects.join(',')}`, `--parallel=${process.env.DEMO_PARALLEL || 2}`,
    '--skip-nx-cache', '--outputStyle=stream'],
    { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } })
  for (const s of ['stdout', 'stderr']) {
    child[s].on('data', (d) => { out += d; process[s].write(d) })
  }
  child.on('close', (c) => resolve(c ?? 1))
})
const clean = out.replace(/\x1b\[[0-9;]*m/g, '')
const perPackage = Object.fromEntries(projects.map((p) => {
  const lines = clean.split('\n').filter((l) => l.startsWith(`${p}:`))
  const sum = (re) => lines.reduce((n, l) => n + Number(l.match(re)?.[1] ?? 0), 0)
  return [p, {
    files: sum(/Test Files .*\((\d+)\)/), tests: sum(/ Tests .*\((\d+)\)/),
    failed: sum(/ Tests .*?(\d+) failed/),
  }]
}))
const empty = projects.filter((p) => perPackage[p].tests === 0)
const setup = existsSync('/tmp/setup.json') ? JSON.parse(readFileSync('/tmp/setup.json')) : {}
const env = process.env
mkdirSync('metrics', { recursive: true })
writeFileSync(`metrics/${env.BUILDKITE_JOB_ID || 'local'}.json`, JSON.stringify({
  arm: env.DEMO_ARM, build: env.BUILDKITE_BUILD_NUMBER, branch: env.BUILDKITE_BRANCH,
  commit: env.BUILDKITE_COMMIT, ...setup, testSeconds: (Date.now() - started) / 1000,
  exitCode: code, projects, perPackage, packagesWithoutTests: empty,
}, null, 2))
if (code === 0 && empty.length) {
  console.error(`Passed, but these packages reported no tests: ${empty.join(', ')}`)
  process.exit(2)
}
// Nx can return 130 when a test fails, which looks like a cancelled job. The raw code is in the metrics file.
process.exit(code === 0 ? 0 : 1)

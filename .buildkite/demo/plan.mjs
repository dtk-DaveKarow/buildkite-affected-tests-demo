import { readFileSync } from 'node:fs'
import { affectedProjects, allProjects, split } from './lib.mjs'

const mode = process.argv[2]
const { DEMO_ARM: arm, DEMO_CACHE: cache } = process.env
if (!['A', 'B', 'C', 'D'].includes(arm)) throw new Error('Set DEMO_ARM to A, B, C or D')
if (!['warm', 'cold'].includes(cache)) throw new Error('Set DEMO_CACHE to warm or cold')

const step = (label, key, command, env = {}) => ({
  label, key, command,
  image: 'node:24.22.1',
  agents: { queue: 'linux-small' },
  timeout_in_minutes: 30,
  retry: { automatic: false },
  env: {
    DEMO_ARM: arm, DEMO_CACHE: cache, CI: '1',
    NX_NO_CLOUD: 'true', NX_SKIP_NX_CACHE: 'true', NX_DAEMON: 'false', ...env,
  },
  ...(cache === 'warm'
    ? { cache: { paths: ['.pnpm-store'], name: 'demo-pnpm-store', size: '20g' } } : {}),
})
const test = (label, key, select) =>
  step(label, key, 'bash .buildkite/demo/test.sh', { DEMO_SELECT: select })

function steps() {
  if (mode === 'start') {
    if (arm === 'A') return [test('All tests', 'tests', 'all')]
    if (arm === 'B') return [test('Affected tests', 'tests', 'affected')]
    return [step('Plan the split', 'plan', 'bash .buildkite/demo/upload.sh split')]
  }
  const projects = arm === 'C' ? allProjects() : affectedProjects()
  if (!projects.length) return [{ label: 'No affected packages', command: 'echo "Nx found nothing to test"', agents: { queue: 'linux-small' } }]
  const weights = JSON.parse(readFileSync(new URL('./weights.json', import.meta.url)))
  return split(projects, weights, 4).map((g, i, all) =>
    test(`Tests ${i + 1} of ${all.length} (${g.projects.length} ${g.projects.length === 1 ? 'package' : 'packages'})`, `tests-${i + 1}`, g.projects.join(',')))
}
console.log(JSON.stringify({ steps: steps() }, null, 2))

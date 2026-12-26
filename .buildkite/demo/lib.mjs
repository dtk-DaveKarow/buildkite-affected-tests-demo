import { execFileSync } from 'node:child_process'

export const sh = (cmd, args) =>
  execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

const nxProjects = (extra) =>
  JSON.parse(
    sh('npx', ['--no-install', 'nx', 'show', 'projects', '--withTarget=test:lib',
      '--exclude=examples/**', '--json', ...extra]),
  ).sort()

export const base = () => process.env.DEMO_BASE || sh('git', ['merge-base', 'origin/main', 'HEAD'])
export const allProjects = () => nxProjects([])
export const affectedProjects = () => nxProjects(['--affected', `--base=${base()}`, '--head=HEAD'])

// Longest first into the emptiest group.
export function split(projects, weights, max) {
  const n = Math.min(max, projects.length)
  const groups = Array.from({ length: n }, () => ({ total: 0, projects: [] }))
  const w = (p) => weights[p] ?? 10
  for (const p of [...projects].sort((a, b) => w(b) - w(a) || a.localeCompare(b))) {
    const g = groups.reduce((x, y) => (y.total < x.total ? y : x))
    g.projects.push(p)
    g.total += w(p)
  }
  return groups
}

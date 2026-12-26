# Full test runs vs affected-only runs on Buildkite

An independent demo. Not affiliated with or endorsed by Buildkite, TanStack or Nx.

This repository is a snapshot of [TanStack Query](https://github.com/TanStack/query) at commit
[`2bd4cd0`](https://github.com/TanStack/query/commit/2bd4cd05a74f38f5ad147567939ce3edb967efbf), used under its
[MIT license](../LICENSE). The upstream `.github/` directory was removed so no upstream workflow runs here, and `.buildkite/` and this README were added. For the real project, go upstream.

## Question

When a change touches part of a monorepo, how much does running only the affected tests save, and which tool earns the credit?

|  | One machine | Split across up to 4 machines |
|---|---|---|
| All tests | A | C |
| Affected tests only | B | D |

- A to B is the value of selection. **Nx** picks the packages.
- A to C is the value of splitting. **Buildkite** adds the steps to a running build; extra machines do the work.
- B to D is what splitting adds after selection.

Buildkite does not choose the tests here. The generator in [`.buildkite/demo/plan.mjs`](../.buildkite/demo/plan.mjs) is custom code that asks Nx.

## Changes

| Branch | One-line edit in | Packages Nx selects, of 27 |
|---|---|---|
| `change/vue-query` | `packages/vue-query` | 2 |
| `change/query-devtools` | `packages/query-devtools` | 7 |
| `change/query-core` | `packages/query-core` | 24 |

## Controls

- Every job uses a Buildkite hosted Linux AMD64 Small machine (2 vCPU, 4 GB) and the `node:24.22.1` image.
- Nx result caching and Nx Cloud are off. Every reported test ran.
- `warm` means the pnpm download store is on a cache volume. Buildkite attaches volumes on a
  [best-effort basis](https://buildkite.com/docs/agent/buildkite-hosted/cache-volumes), so each job records a hit or miss.
- Two packages run at once on every machine. One at a time left the machine underused and would have made the
  one-machine arms look worse than they need to.
- No automatic retries. Failed builds stay in the results.
- Test counts are test executions. `vue-query` runs its suite three times, once per supported Vue version.
- A run fails if any selected package reports zero tests.

## Checks outside the timings

- `check/broken-vue-query` breaks `vue-query` on purpose. An affected-only run should fail.
- `.buildkite/if-changed.yml` applies a plain path rule, to compare its choice with Nx's.

## Run it

Create a Buildkite pipeline that uses `.buildkite/pipeline.yml`, then start a build on a `change/*` branch with
`DEMO_ARM` (`A`, `B`, `C` or `D`) and `DEMO_CACHE` (`warm` or `cold`).

## Results

Not measured yet.

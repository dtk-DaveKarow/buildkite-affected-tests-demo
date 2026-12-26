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

Measured December 26, 2026: 50 builds, five per setup, one build at a time, setups interleaved. All 50 passed.
Eight earlier pilot builds were discarded. Times run from build creation to finish and include queueing.

| Tests run | Split? | Cache | Median time (range) | Median machine use | Test executions |
|---|---|---|---|---|---|
| All 27 packages (A) | No | Warm | 207 s (204–217) | 6.4 vCPU min | 8,081 |
| All 27 packages (C) | Up to 4 | Warm | 125 s (122–177) | 11.0 vCPU min | 8,081 |
| `vue-query` change, 2 packages (B) | No | Warm | 78 s (78–88) | 2.2 vCPU min | 1,310 |
| `vue-query` change (D) | 2 | Warm | 96 s (94–102) | 3.6 vCPU min | 1,310 |
| `query-devtools` change, 7 packages (B) | No | Warm | 86 s (84–91) | 2.5 vCPU min | 642 |
| `query-devtools` change (D) | 4 | Warm | 91 s (85–93) | 6.5 vCPU min | 642 |
| `query-core` change, 24 packages (B) | No | Warm | 197 s (192–209) | 6.1 vCPU min | 6,308 |
| `query-core` change (D) | 4 | Warm | 136 s (124–205) | 10.9 vCPU min | 6,308 |
| All 27 packages (A) | No | Cold | 204 s (202–206) | 6.4 vCPU min | 8,081 |
| `vue-query` change (D) | 2 | Cold | 101 s (98–104) | 3.9 vCPU min | 1,310 |

Machine use is job run time times 2 vCPUs, not a billed figure.

### What this shows

- Selecting tests cut the small change from 207 s to 78 s, and the medium change to 86 s. **Nx earns that.**
- Splitting cut the full suite from 207 s to 125 s and the wide change from 197 s to 136 s, using over 70% more machine
  time. **Buildkite's dynamic pipelines earn the orchestration; the extra machines do the work.**
- Splitting made the small and medium changes slower. Planning and repeated setup cost more than they saved.
- On the wide change, selection alone saved about 5%.
- The dependency cache made no useful difference. All 90 warm test jobs hit the cache.

### Slow runs, kept in the results

- [#38](https://buildkite.com/dave-karows-sandbox/affected-tests-demo/builds/38) (D, `query-core`, 205 s): cloning this repo took 68 s instead of under 1 s.
- [#50](https://buildkite.com/dave-karows-sandbox/affected-tests-demo/builds/50) (C, 177 s): one job spent about 71 s in pnpm's lockfile check, despite a cache hit.

### Checks

- [#59](https://buildkite.com/dave-karows-sandbox/affected-tests-demo/builds/59): with `vue-query` broken on purpose, the affected-only run failed, as it should, with 49 failed test executions.
- [#60](https://buildkite.com/dave-karows-sandbox/affected-tests-demo/builds/60): a path rule on each package's own folder ran `vue-query` but skipped `vue-query-devtools`, which depends on it. Nx selected both. A hand-written rule could list the dependency too, but someone has to maintain it.

### Limits

- One repository, one machine size, five runs per setup. This gives a direction, not statistical proof.
- The split is a simple one based on earlier timings, and it was uneven on the wide change. A better split would likely help D.
- Other CI vendors were not tested.
- The Buildkite pipeline is private, so build links may not open for you. The data behind the table is in [`results/`](../results).
  Reproduce it with `node .buildkite/demo/summarize.mjs results/`.

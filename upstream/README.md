# Files from the A2UI repository

This folder holds data files copied from [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui), at the commit in [`COMMIT`](COMMIT). They are licensed under Apache 2.0, like the rest of this repository.

1. `conformance/core`, `conformance/adapter` and `conformance/e2e`: the shared conformance suites that `packages/a2ui-solid/tests` runs.
2. `catalogs/`: catalog definitions the e2e scenarios load, and the examples the explorer shows.

Do not edit these files here. To update them, run:

```bash
scripts/sync-upstream.sh [git-ref]
```

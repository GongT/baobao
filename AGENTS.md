# "BAOBAO" Project

This is a `pnpm` workspace for my function collection. it's mainly written in `typescript`.

Must read [guidelines](./.agent/shared/prompts/guidelines.md) before anything else.

# Memory

_This is not a forced rule._

you can reconstruct rules files in `.agent` into memory storage, for better and faster access.

also be careful don't mix different job's rules together, writing code and create commit message may have different rules.

# Tooling

- Programming language is mainly TypeScript.
- Use `pnpm` for managing packages and scripts.
- Use `vitest` for testing
  - but some old tests are still not using any framework, they are used for human testing (cancel it and read it's output)
  - most time you don't need to worry about these kind of test. but some of them never returns, so you should add timeout for all test runs to avoid hangs.
- Generators used are `autoindex` and `codegen` in this workspace.

# Transpiling packages

- All packages can be cleanly built by `pnpm run --filter=xxx build`.
- Most packages can be checked by `tsc -p xxx/src`, which is faster than build, and catch type errors early, you must execute it before running the clean build.
- Never run `build` for the root package, it's a meta package and will build everything, this is not the intended usage in most cases.
- When editing multiple packages, the build order should be considered. Never run build simultaneously for safety reason.
- Command `node @build-script/package-tools/bins/load.devel.js monorepo-list --sort=b` can be used to list packages in build order, you should remember it's output, since the script may be broken during editing.

## Bootstrapping

Use `pnpm install` to setup the workspace initially.

This project contains a [self bootstrapping mechanism](`./@idlebox/native-executer`), it's uncommon in most projects.

It also highly depend on the [customized decouple logic](@build-script/monorepo-lib/src/workspace/common/deduplicate-dependency.ts).

Careful when something unusual happens during development, it may caused by the bootstrapping mechanism, don't goes too far before checking it.

# Linting

You can lint all packages by running `pnpm run check` in the root. There are no separate lint commands for individual packages.
- Full linting is not required in most cases, since it will be done automatically on Github Actions.
- `biome check --stdin-file-path=<EDITED_FILE> --unsafe` is enough for most cases.

# Documentation

When you are asked to write docs, follow rules in [this file](.agent/documentation.md).

# Releasing a2ui-solid

Releases are published from GitHub Actions (`.github/workflows/release.yml`) through npm trusted publishing: no npm token is stored anywhere, and npm adds provenance. Each release is staged, and appears on npm once a maintainer approves it.

## A release

1. On `main`, set the version in `packages/a2ui-solid/package.json`.
2. In `packages/a2ui-solid/CHANGELOG.md`, rename `## Unreleased` to `## <version>`.
3. Commit, then tag and push:

   ```bash
   git commit -am "release: a2ui-solid <version>"
   git tag v<version>
   git push origin main v<version>
   ```

4. The Release workflow checks that the tag matches the package version, builds, runs the checks and tests, stages the package on npm and creates the GitHub release with the changelog section as notes.
5. Approve the staged release on npmjs.com (or with `npm stage approve`), with 2FA.

## Check a release before tagging

```bash
cd packages/a2ui-solid
pnpm run clean && pnpm build
pnpm pack --pack-destination /some/empty/dir
```

Install that tarball in an empty project and import each entry point (`a2ui-solid`, `a2ui-solid/v0_9`, `a2ui-solid/v0_9/basic_catalog`, `a2ui-solid/catalogs/basic/v1`). `pnpm pack` does not clean `dist`, so build from a clean `dist`: leftover chunks of earlier builds would be packed too.

## One-time setup

npm configures a trusted publisher on an existing package, so the first version (0.1.0) was published by hand:

```bash
npm login
cd packages/a2ui-solid
pnpm run clean && pnpm build && pnpm pack
npm publish a2ui-solid-0.1.0.tgz --access public
```

Before the first release from GitHub Actions, on npmjs.com, in the package's Settings → Trusted publishing, add GitHub Actions with organization `oddcelot`, repository `a2ui-solid` and workflow `release.yml`. A new trusted publisher must publish within 2 days, or it expires and has to be created again, so add it right before pushing the tag. Once a release has gone through, set Publishing access to "Require two-factor authentication and disallow tokens".

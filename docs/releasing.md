# Release process

[Back to README](../README.md)

## Current state

The legacy index and README installation command pin `50f63055ef98b062b18e3a9560997d5b90122ff9`, a manifest-v2 snapshot at version 0.2.0. The existing `v0.2.0` tag points to the older manifest-v1 upstream identity. Do not move, delete or reuse it. The current development version also declares 0.2.0; it is not a published release.

## Release checklist

1. Review the current source, compiled artifacts, privacy behavior and dependencies. Select a new unused version after checking tags (for example, 0.3.0 if appropriate). Update package.json, package-lock.json and orca-plugin.json consistently.
2. Run `npm ci`, `npm run typecheck`, `npm test`, and `orca plugin validate .`. Check that rebuilt dist matches the committed artifacts.
3. Run the compatibility drift check. Review the current upstream contracts and update the baseline only after verification; record the exact release, date and validation evidence.
4. Test the actual plugin with a supported Orca installation and Discord desktop. Verify default privacy, workspace/branch masking, bot and progress behavior, connection recovery, artwork and timer limitations. Record tested host/platform combinations; do not claim untested support.
5. Commit reviewed code and artifacts and create a new matching version tag. The [release workflow](../.github/workflows/release.yml) builds, checks artifacts, tests, compares the tag to the manifest version and creates a GitHub release. [Manifest tests](../test/manifest.test.mjs) also compare package and plugin versions. Do not move an already published tag if a correction is needed.
6. Verify the tag and release, then update the legacy index and the README install reference together. Align the feature matrix and screenshots with the installed release.
7. If migrating to the current catalog format, generate the entry from the reviewed committed tree using Orca's release-entry command, and validate the catalog using the target host tooling. Do not fabricate the commit or content hash. Follow the [upstream catalog instructions](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md). A legacy index alone does not establish marketplace listing.

Keep the current pin until a reviewed replacement is available. Do not switch it to a moving branch. Review whether external artwork URLs should be pinned to immutable asset references, and verify the artwork's provenance and reuse rights.

## Release evidence to record

- Version, commit and manifest format.
- Orca versions and platforms tested.
- Build, test and manifest-validation results.
- Live Discord verification, including privacy modes and provider limitations.
- Catalog and installation reference checks.
- Relevant migration or upgrade notes.

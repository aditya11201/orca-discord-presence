# Contributing

[Back to README](README.md)

## Development setup

CI uses Node.js 22 and a committed npm lockfile.

```bash
git clone https://github.com/aditya11201/orca-discord-presence.git
cd orca-discord-presence
npm ci
npm run typecheck
npm test
```

The test command rebuilds `dist/` before running Node's test runner. For a build without tests, run `npm run build`. Keep compiled artifacts committed and in sync with the source: Orca loads the compiled entry without a host-side build step, and CI checks for stale artifacts. Type declarations are not emitted by the current build.

Enable plugins in Orca, add the checkout as a development folder under Settings → Plugins, and review/approve the plugin. See [upstream authoring](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md) for the current CLI and UI workflow.

## Validation

```bash
orca plugin validate .
npm run check:orca-compatibility
```

Compatibility checking queries upstream GitHub; drift requires a review of the actual contracts. It is not a substitute for runtime testing.

## Live Discord smoke test

Only run with a real Discord client when you intend to change your visible activity:

```bash
node scripts/smoke-live-discord.mjs
node scripts/smoke-live-discord.mjs omp
```

The script publishes a real activity for approximately three seconds and clears it. It is deliberately separate from automated tests.

## Submitting a change

Open a focused PR with the reason for the change, relevant tests and documentation updates. For privacy-related behavior, verify both minimal and full payloads and avoid including confidential sample data. For changes affecting Orca contracts, review the [compatibility baseline](orca-compatibility.json), hand-maintained host types and [compatibility guide](docs/compatibility.md).

Report bugs through [GitHub Issues](https://github.com/aditya11201/orca-discord-presence/issues) with sanitized reproduction details. Preserve the original MIT license and attribution. Review the provenance and reuse permissions of new artwork.

For versioning and publication, see [release process](docs/releasing.md).

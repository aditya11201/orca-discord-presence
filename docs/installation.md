# Installation and updates

[Back to README](../README.md)

## Choose an installation source

| Source | Version | Manifest | Notes |
| --- | --- | --- | --- |
| `50f63055ef98b062b18e3a9560997d5b90122ff9` | 0.2.0 | v2 | Recommended pinned development snapshot |
| `main` | 0.2.0 | v2 | Development source; includes newer functionality |
| `v0.2.0` | 0.2.0 | v1 | Legacy upstream identity; not the recommended target |

No GitHub release is currently published for this repository. Do not infer identical behavior from the shared version number. See the [comparison](https://github.com/aditya11201/orca-discord-presence/compare/50f63055ef98b062b18e3a9560997d5b90122ff9...main).

## Install and verify

Follow the [quick start](../README.md#quick-start). For CLI syntax and code approval, consult [Orca's plugin authoring guide](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md); recent upstream documentation describes the `owner/repo@ref` syntax and an approval fingerprint for code-running plugins. Check your installed CLI's help if syntax differs.

The Git-installed key is normally `aditya11201.discord-presence`, and a local development folder uses `local.discord-presence`. Confirm the actual key in Orca before editing settings or managing the installation.

After enabling the plugin, run **Discord Presence: Show Connection Status** and verify the activity on Discord desktop. The plugin defaults to `minimal` privacy.

## What differs from main?

The pinned snapshot includes OMP intent progress and the older default agent artwork. It does not include the current OpenCode tool-title reader, custom Claude/Antigravity artwork mappings, animated OMP default, or structured chat/bot identity integration. Artwork URLs can still change independently of the installed commit.

## Update or remove

Use Orca's plugin settings or its documented `orca plugin update` command to manage installed plugins. Review the selected reference and requested permissions before accepting an update; an immutable commit pin does not automatically become the latest development version. For removal, disable the plugin first and use the uninstall control for the installed entry in Orca's plugin settings. For a development folder, upstream documents `orca plugin dev unload <dir>`.

Back up settings you intend to keep before changing sources or uninstalling. The v1 upstream installation, local folder and Git-owner installation can have different storage keys; settings and elapsed time do not automatically migrate. Do not assume removal preserves plugin data.

## Development installation

See [Contributing](../CONTRIBUTING.md) for building and loading a local checkout. Use a separate development environment when testing an unreviewed version.

## Catalog status

The repository includes a legacy [marketplace index](../orca-marketplace.json) pinned to the same commit. It is not evidence of a public marketplace listing. Current upstream authoring docs describe `orca-catalog.json` with versioned releases and content hashes. This repository does not yet provide that catalog; see [release management](releasing.md).

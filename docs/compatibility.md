# Compatibility

[Back to README](../README.md)

| Item | Current evidence |
| --- | --- |
| Manifest | v2, trusted-worker, plugin API 1 |
| Minimum Orca | 1.4.246, declared by the manifest |
| Historical reviewed baseline | 1.4.192, 2026-08-30, manifest v1 contracts |
| Automated CI | Ubuntu, Node.js 22 |
| Live v2 verification | Not established by the historical baseline or CI configuration |

The [manifest](../orca-plugin.json) is the declared requirement; [orca-compatibility.json](../orca-compatibility.json) is a historical contract snapshot. The compatibility script compares tracked Git object IDs on upstream main and the latest release. A matching baseline is not proof of end-to-end compatibility, and drift requires review rather than blindly updating the hashes.

Run `orca plugin validate .` using the intended host version and perform an actual install and Discord smoke test before claiming a version is verified. See [release process](releasing.md).

## Platform handling

The source includes Windows named pipes and Unix socket discovery. On Linux it probes typical runtime paths, including Flatpak and Snap layouts and a UID-based path when XDG_RUNTIME_DIR is unavailable. The Discord client must expose an IPC socket reachable by the worker; container, sandbox or remote environments may prevent access. The settings paths are documented in [configuration](configuration.md#settings-file).

The current OpenCode progress reader resolves its database from HOME and XDG_DATA_HOME (or its internal test override); this does not establish availability on all systems.

## Host lifecycle and contracts

The historical host was documented to reap an inactive worker after five minutes. Presence can disappear until new host traffic restarts the worker; the exact timeout must be rechecked for the target host version. The [current upstream authoring guide](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md) distinguishes stable plugin contracts from experimental worker lifecycle and agent-event details.

Agent status storage, CLI metadata and workspace handles are host internals that may change. Local socket access may also be affected by future capability restrictions. Command arguments and shortcut behavior depend on the installed host.

## Migration

The publisher is derived from installation source with manifest v2. Moving from the old upstream installation to a Git-owner or local key creates a separate storage location. Settings and elapsed time are not transferred automatically.

# Orca Discord Presence

Show your [Orca](https://github.com/stablyai/orca) agents in Discord Rich Presence — with live agent activity, dynamic artwork and optional workspace context.

<!-- These are artwork assets, not screenshots of Discord. -->
<p align="center">
  <img src="assets/omp-tetris-transparent.webp" alt="Animated Oh My Pi logo" width="100">
  <img src="assets/opencode-wave.webp" alt="Optional animated OpenCode logo" width="100">
  <img src="assets/claude-working.gif" alt="Optional animated working badge" width="100">
</p>

Example presence while an agent is working (illustrative, not a Discord screenshot):

```text
Oh My Pi (OMP)
Vibing · 2/5 working · 1 blocked
00:14 elapsed
```

The artwork above is from the current development branch. OpenCode animation and the working badge are optional overrides; the installed snapshot uses different defaults.

[Quick start](#quick-start) · [Features](#features) · [Privacy](#privacy) · [Configuration](#configuration) · [Troubleshooting](#troubleshooting)

## Quick start

**Requirements:** Orca `>=1.4.246` (declared minimum), and Discord desktop running where the Orca worker can access its local IPC socket. The browser client alone is not sufficient. No Discord Developer Portal setup is required with the built-in application ID.

Enable plugins in Orca's Settings → Plugins, then install the pinned snapshot:

```bash
orca plugin install aditya11201/orca-discord-presence --ref 50f63055ef98b062b18e3a9560997d5b90122ff9
```

If your CLI uses the newer source syntax, see the [upstream plugin authoring guide](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md). Review the requested access and approve the plugin in Orca. If the CLI reports that approval is required, follow its review and approval instructions rather than bypassing them.

Open the Orca command palette and run **Discord Presence: Show Connection Status**. Start an agent and check your Discord profile. Presence is enabled by default with `minimal` privacy. Use **Discord Presence: Reconnect** if the connection fails.

> **Version note:** this installs a manifest-v2 development snapshot, not a published release. The `main` branch contains newer features. The existing `v0.2.0` tag refers to the older upstream manifest-v1 implementation and is not the recommended install target.

See [installation and updates](docs/installation.md) for version details and development installation.

## Features

- **Agent presence:** follow the latest identified agent and its artwork.
- **Fleet activity:** display working, waiting and blocked counts with rotating working labels.
- **Workspace context:** include the focused workspace at `full` privacy.
- **OMP progress:** optionally publish current-turn tool intent at `full` privacy.
- **Privacy controls:** select `minimal`, `full` or `off`.
- **Custom artwork:** configure agent images and an optional working badge.
- **Elapsed time:** persist the timer across worker and agent changes. It may also survive an Orca restart, so it is not a reliable measure of the current app session.

### Supported agent artwork and progress

This table describes built-in mappings, not a live-tested provider support guarantee.

| Agent | Pinned snapshot artwork | Current development artwork | Progress at `full` |
| --- | --- | --- | --- |
| Oh My Pi (OMP) | Project image | Animated custom image | Intent label |
| OpenCode / OpenCode 2 | Upstream image | Upstream image | Tool title (development only) |
| Claude Code | Upstream image | Custom image | — |
| OpenClaude | Upstream image | Upstream image | — |
| Antigravity | Fallback | Custom image | — |
| Other identified agents | Fallback | Fallback | — |

Current development also resolves structured Orca chat and bot identities through the Orca CLI. A selected bot can display its name at `full` privacy. This behavior is **not included in the pinned installation**. Provider progress depends on available local metadata and falls back to ordinary activity when unavailable.

## Privacy

Privacy defaults to **`minimal`**, which suppresses automatically resolved workspace, branch, bot and progress information.

| Level | What Discord may receive |
| --- | --- |
| `minimal` (default) | Agent identity, configured header, fleet counts, rotating activity labels, artwork and elapsed time |
| `full` | The above plus focused workspace, conditional busy workspace names, branch information (template or fallback), and provider progress; current development can also publish bot names |
| `off` | Presence is cleared |

Custom headers, artwork URLs and tooltip text are not automatically redacted. Tool titles and intent labels may contain confidential task or environment names. Use `minimal` if they should not be public.

The plugin reads local metadata to build presence; privacy controls restrict what is published, not all local processing. Raw prompts, assistant messages, tool inputs and outputs are not deliberately copied into the presence payload. The worker uses local Discord IPC; image URLs may be fetched by Discord.

See [privacy and permissions](docs/privacy.md) for the exact data sources and capability scope.

## Commands

Open the Orca command palette and search for **Discord Presence**.

| Command | Effect |
| --- | --- |
| Toggle | Enable or disable publishing |
| Cycle Privacy Level | Cycle `full` → `minimal` → `off` |
| Set Header | Cycle header presets; accepts a custom argument if the host supplies one |
| Toggle Agent Logo | Switch between the latest agent image and the configured fixed image |
| Reconnect | Re-establish the connection and publish when enabled |
| Show Connection Status | Report connection, selected logo, privacy and diagnostic information |

Commands that change settings persist those settings when storage access is available. You can assign your own shortcuts in Settings → Shortcuts → Plugins.

## Configuration

All settings have defaults. For example:

```json
{
  "enabled": true,
  "privacy": "minimal",
  "header": "{agent}",
  "dynamicAgentImage": true
}
```

Use the command palette for everyday changes. Edit the plugin settings file for custom headers, images, badges or your own Discord application ID. See the [configuration guide](docs/configuration.md) for paths, all settings and artwork examples.

## Compatibility and limitations

- The development and pinned manifests declare Orca `>=1.4.246`; the recorded compatibility baseline is historical (`1.4.192`, manifest v1), not a live verification of v2.
- Presence may disappear when Orca stops an inactive worker. New agent events can restart it; use Reconnect when necessary.
- Focus and progress are refreshed periodically, so changes may not appear immediately.
- Local IPC discovery includes Windows named pipes and Unix sockets, including common Linux sandbox locations. End-to-end compatibility across platforms is not established by the Ubuntu CI job.
- Agent metadata and the worker lifecycle depend on Orca internals that may change.

See [compatibility details](docs/compatibility.md) and [architecture](docs/architecture.md).

## Troubleshooting

| Symptom | First action |
| --- | --- |
| No Discord activity | Start Discord desktop; run Show Connection Status |
| Disconnected or quiet fleet | Run Reconnect |
| Wrong or fixed artwork | Check Toggle Agent Logo and `dynamicAgentImage` |
| Missing workspace or progress | Check privacy, agent support and the installed snapshot |

See the [troubleshooting guide](docs/troubleshooting.md) for diagnostic steps.

## Documentation and contributing

- [Installation and updates](docs/installation.md)
- [Configuration](docs/configuration.md)
- [Privacy and permissions](docs/privacy.md)
- [Compatibility](docs/compatibility.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Architecture](docs/architecture.md)
- [Contributing](CONTRIBUTING.md) and [release process](docs/releasing.md)

Report reproducible problems through [GitHub Issues](https://github.com/aditya11201/orca-discord-presence/issues). Remove sensitive workspace names, paths, tool titles and other private data from logs or screenshots before sharing them.

## License and attribution

MIT — see [LICENSE](LICENSE). Maintained by [aditya11201](https://github.com/aditya11201), based on [Lutica_CANARD's Orca Discord Presence](https://github.com/LuticaCANARD/orca-discord-presence). The original copyright © 2026 Lutica_CANARD and MIT license are retained.

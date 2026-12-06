# Troubleshooting

[Back to README](../README.md)

## No activity in Discord

1. Confirm Discord desktop is running and activity sharing is enabled in Discord.
2. Confirm the plugin is approved and enabled in Orca and privacy is not off.
3. Run **Discord Presence: Show Connection Status**.
4. Run **Discord Presence: Reconnect** to refresh the connection when publishing is enabled.
5. Inspect Settings → Plugins → View logs. The upstream CLI also documents `orca plugin logs <publisher.id>`.

The web client alone does not expose a local IPC socket. A remote or sandboxed worker may not be able to reach the desktop client. Retry after starting Discord; automatic retries depend on the worker staying alive.

## Presence disappears when idle

Orca can stop an inactive worker. Presence may return with the next agent event. Reconnect starts a fresh attempt; status age and the elapsed timer are not exact measures of the current app session.

## Artwork is missing or stays fixed

Confirm `dynamicAgentImage` is true or use **Toggle Agent Logo**. A blank `largeImage` disables all artwork, including dynamic images and badges. Unknown agent identities use the fallback image. Check the configured URL or asset key and [artwork settings](configuration.md#agent-artwork-overrides). Discord caching or removed upstream assets can affect rendering.

## Missing workspace, bot or tool progress

Check privacy first. Workspace and provider progress require full privacy; bot identity and OpenCode tool-title progress require the newer development implementation. Missing metadata, an unavailable CLI, an ambiguous workspace or an unreadable local store can produce the normal fallback rather than a detailed status. Agent selection follows status updates, not merely a focused tab.

## Settings changes do not apply

Check the actual installation key and [settings file location](configuration.md#settings-file). Restart Orca or disable and re-enable the plugin after file edits. Different installation sources can use different settings locations.

## Reporting an issue

Open a [GitHub issue](https://github.com/aditya11201/orca-discord-presence/issues) with the exact commit or tag, plugin and Orca versions, operating system, agent, privacy mode, expected and actual behavior, and sanitized logs. Do not include private paths, workspace or bot names, prompts, tool titles, secrets or other confidential information.

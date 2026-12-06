# Configuration

[Back to README](../README.md)

This reference describes the current development source unless a snapshot is explicitly identified. See [installation differences](installation.md#what-differs-from-main). Commands that change settings persist when the host grants settings access; file edits require reloading the plugin.

## Header templates

Use **Set Header** to change the header:

- **With an argument** — the argument becomes the header, so a keybinding or automation can set it outright: `"My Fleet"`, or `{ "header": "My Fleet" }`. An empty string hides the header.
- **With no argument** — it cycles the presets, which is all the command palette can drive on its own:

  `{agent}` → `{workspace}` → `{workspace} · {branch}` → *hidden* → `{agent}` → …

`{workspace}` and `{branch}` resolve only at `full` privacy. At `minimal`, they blank out and take their separators with them. A template left with no visible text reads `AI Agent`, except the default `{agent}` header reads `Idle` when no agents are running.

`{agent}` shows the latest agent's display name, such as `OpenCode 2` or
`Oh My Pi (OMP)`. It follows the same pane as the dynamic logo and remains
available at `minimal` privacy or with artwork disabled. The default header
shows `Idle` when no agents are running, or `AI Agent` when an agent's identity is unknown.
Custom headers are preserved; include `{agent}` to make them agent-aware.

At `full`, the default details read `OpenCode 2 - Tracing log di production`.
Directory paths and branch refs are not appended. Workspace-name hyphens and
underscores become spaces; long details end in `...` within 64 characters.
The workspace reported by Orca is checked every **15 seconds**, plus publish
debouncing. Switching workspaces does not reset the elapsed timer.
The agent name and artwork use the latest identified pane in that workspace.
Opaque `term_` handles are resolved through `orca terminal list --json` to a
stable `worktreeId`, so display-name edits and branch switches do not break matching.
On the current development branch, the CLI must be available to the worker. The executable is selected from ORCA_CLI_COMMAND, otherwise orca-ide on Linux and orca on other platforms. Lookups have a
five-second timeout; if unavailable, matching falls back to legacy terminal ids
and a unique branch. Unknown or ambiguous workspaces show `AI Agent` and the
fallback logo rather than another workspace's agent.
At `minimal`, agent selection remains global and workspace names stay hidden.

## Working indicator and progress

While at least one agent is `working`, the status cycles through working labels,
including `Vibing`, `Overthinking`, and `Hoping it compiles`, followed by the real
fleet counts. Labels advance in 15-second phases; the plugin refreshes every 15
seconds, so the visible change can lag by one refresh.
When no agent is working, the status shows the actual waiting, blocked, or idle
summary instead.

These are display-only labels, not agent thoughts or a task transcript. Prompt
text, reasoning, assistant messages, and tool output are not sent to Discord.

At `full` privacy, a working OMP agent can show its current tool intent after
the rotating label and agent count: `Vibing · 1/23 working · Checking deployment`.
Discord may truncate the end of the line when there is not enough room.
This uses existing local metadata and requires no additional OMP extension. The plugin follows
`providerSession.transcriptPath` from Orca and reads only the `data.intent`
label of a current-turn `tool_execution_start` marker in the existing JSONL.
Only the last 128 KiB is inspected; missing, incomplete, or unreadable markers
fall back to the normal status. Labels are sanitized and limited to 64 characters.
The 15-second poll and existing agent events refresh them. Old-turn labels are
rejected, and a completed agent or session switch clears the previous label.
`minimal` privacy never publishes progress. Intent labels can contain task or
environment names, so use `minimal` if those should not be public.

On the current development branch, OpenCode and OpenCode 2 can show the running tool title in the
same slot: `Vibing · 1/3 working · npm test`. The plugin follows the session id
Orca links to the pane (`providerSession.id`) and reads only running tools'
`metadata.title` from OpenCode's local SQLite session store (`session_part`).
Prompts, tool input, and tool output are never copied. Titles are sanitized and limited to 64 characters. Only running tools are selected; stale rows are rejected when the turn-start and row timestamps are available.
The same `full`-privacy and truncation rules as OMP apply.

## Artwork and badges

`largeImage` defaults to an `https://` image URL. Discord proxies and caches it, so the logos work without uploading art assets to the Discord application.

Point `clientId` at your own application and you can go back to asset keys: upload a logo under *Rich Presence → Art Assets* and set `largeImage` to its key.

`smallImage` is the badge in the logo's corner and is off by default. Set it to an uploaded asset key to show a badge. A badge is omitted when the large image is disabled.

## Custom Discord application

The name above the header belongs to the Discord application selected by `clientId`. To use another name, select an application you own or rename it in the Developer Portal. Renaming it does not change its ID, so `clientId` can stay the same:

1. [Discord Developer Portal](https://discord.com/developers/applications) → **New Application**
2. Name it whatever the status should read as
3. Copy the **Application ID** from *General Information* into `clientId`
4. Optionally upload artwork under *Rich Presence → Art Assets* and set `largeImage` to its key. URL-based agent logos need no upload.

A Rich Presence application id is a public identifier — it travels in every client's IPC traffic and grants nothing on its own. The sensitive half is the OAuth client secret, which Rich Presence never needs and this plugin never asks for. That is why an id ships in the source.

## Settings file

Settings not covered by commands can be edited in the plugin's settings file. The plugin key depends on its installation source (`local.discord-presence` for a local folder, or `<repository-owner>.discord-presence` for a Git install):

| Platform | Path |
| --- | --- |
| Linux | `~/.config/Orca/plugins-data/<plugin-key>/settings.json` |
| macOS | `~/Library/Application Support/Orca/plugins-data/<plugin-key>/settings.json` |
| Windows | `%APPDATA%\Orca\plugins-data\<plugin-key>\settings.json` |

```json
{
  "enabled": true,
  "privacy": "minimal",
  "header": "{agent}",
  "dynamicAgentImage": true
}
```

| Key | Default | Effect |
| --- | --- | --- |
| `enabled` | `true` | Publish at all |
| `privacy` | `"minimal"` | See [Privacy](privacy.md) |
| `clientId` | Built-in application ID | The Discord application to publish through |
| `header` | `"{agent}"` | Line one; takes `{agent}`, `{workspace}`, and `{branch}`; `""` hides it |
| `largeImage` | *(Orca logo URL)* | Asset key or `https://` image URL for the logo; `""` publishes no image |
| `largeText` | `"Orca"` | Tooltip when hovering the logo |
| `dynamicAgentImage` | `true` | Follow the latest agent's logo instead of the pinned one |
| `agentImages` | `{}` | Per-agent artwork: asset key or `https://` image URL |
| `agentStateDir` | *(resolved)* | Directory holding the host's `agent-hooks/` rows |
| `smallImage` | `""` *(off)* | Asset key or HTTPS image URL for the static corner badge |
| `workingSmallImage` | `""` *(off)* | Badge shown only while the displayed agent is `working`; falls back to `smallImage` otherwise |
| `smallText` | `""` | Tooltip when hovering the badge |

Every key is optional. Empty strings have setting-specific meanings: `header: ""` hides the header, and `largeImage: ""` hides the logo. Restart Orca, or disable and re-enable the plugin, to pick up changes.

For an animated working badge, set `workingSmallImage` to a direct HTTPS GIF
or animated WebP URL. The large agent artwork is unchanged. At `full` privacy,
the badge follows the selected agent in the focused workspace, not other busy
workspaces. Waiting, blocked, and done agents use the static badge or no badge.
Discord plays the animation; the plugin does not send individual frames.

## Agent artwork overrides

Discord proxies and caches HTTPS image URLs. The current source defines default
artwork for these agents:

| Agent | Default artwork |
| --- | --- |
| `opencode` · `opencode2` | `raw.githubusercontent.com/stablyai/orca/main/resources/opencode.webp` |
| `claude` | `https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/claude-code.webp` |
| `openclaude` | `raw.githubusercontent.com/stablyai/orca/main/resources/openclaude-logo.png` |
| `antigravity` | `https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/antigravity-gradient-smaller.webp` |
| `omp` | `https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/omp-tetris-transparent.webp` |

An agent with no artwork of its own keeps `largeImage`. To use the optional
OpenCode animation and working badge shown in the README, set direct image URLs:

```json
{
  "agentImages": {
    "opencode": "https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/opencode-wave.webp",
    "opencode2": "https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/opencode-wave.webp"
  },
  "workingSmallImage": "https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/claude-working.gif"
}
```

`agentImages` overrides the built-in artwork. You can also upload assets to your
own application in the Discord Developer Portal and use their keys instead.

`largeImage: ""` still means "publish no image at all" and outranks the dynamic
logo; the agent hover text follows whichever image is published.

Image URLs for per-agent overrides must use HTTPS and end in a supported image extension (PNG, JPEG, GIF or WebP), or be a valid application asset key. The defaults use mutable upstream/repository URLs; they are not frozen by the installed commit. Availability and Discord rendering are not guaranteed.

## Shortcuts

Assign shortcuts in Settings → Shortcuts → Plugins. The manifest contributes no default keybindings; this avoids conflicts and unnecessary approval churn. Host consent and shortcut behavior can change with Orca versions.

Host argument delivery is version-dependent. If a command only cycles presets in your host, edit the settings file for a free-form header instead. The historical 1.4.192 baseline did not forward custom arguments through its palette and recorded shortcuts.

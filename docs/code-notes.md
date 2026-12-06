# Catatan kode (dipindah dari komentar)

Dokumen ini berisi komentar yang dipindah keluar dari kode saat pembersihan
komentar. Teks di bawah diambil apa adanya dari commit `e9f4e2a`, jadi nomor
baris merujuk ke versi itu. Setiap entri menyebut kode yang berada tepat di
bawah komentar, supaya mudah dicari di sumber.

Catatan kerja tertunda (`ponytail:`) juga dipindahkan ke sini. Status hasil
pengecekan terhadap kode saat ini:

- `src/main.mts` (poll refresh 15 detik): **masih berlaku, tidak mendesak.**
  Interval 15 detik dipakai untuk refresh fokus sekaligus penjadwalan publish,
  sehingga perubahan status bisa tertunda sampai sekitar 15 detik. Belum ada
  fitur yang membutuhkan batas waktu yang tepat.
- `src/lib/agent-identity.mts` (tail 128 KiB): **masih berlaku.** Pembacaan
  transkrip OMP hanya melihat 128 KiB terakhir. Jika entri setelah marker
  `tool_execution_start` lebih besar dari itu, label intent hilang dan tidak ada
  pencarian mundur.
- `src/lib/presence-model.mts` (cabang ambigu): **masih berlaku.** Host belum
  menyediakan `worktreeId` di `workspace.readContext`. Field itu hanya diisi
  plugin dari daftar terminal atau chat (lihat `src/lib/orca-api.mts`), jadi
  cabang yang namanya sama di beberapa worktree tetap tidak diberi nama.

Total 113 blok.

## `scripts/smoke-live-discord.mjs`

### baris 1-7

> Live smoke test: connects to the Discord IPC socket that is actually running
> on this machine and publishes one activity, then clears it. Not part of the
> suite — it mutates the user's Discord profile for a second or two.
>
> Run: node scripts/smoke-live-discord.mjs

Menempel pada: `import { DiscordPresenceClient } from '../dist/lib/discord-ipc.mjs'`

### baris 43-45

> Real agent identities from the running Orca install, joined onto a fake pane.
// An argument forces one agent id, which is how the OMP/default artwork paths
// get checked against the live proxy without waiting for that agent to run.

Menempel pada: `const forcedAgent = process.argv[2]`

## `src/lib/agent-identity.mts`

### baris 1-6

> Agent identities come from Orca's internal `agent-hooks/last-status` storage.
> Missing or invalid data yields no identity; `agentStateDir` overrides the path.
> Only agent IDs and current-turn OMP intent labels are extracted, not prompts,
> assistant messages, or tool arguments.

Menempel pada: `import { closeSync, constants, fstatSync, openSync, readFileSync, readSync, statSync } from 'node:fs'`

### baris 18-21

> The real file carries prompts and last assistant messages, so it grows with
> the fleet; a cap keeps a pathological host file from stalling the worker.

Menempel pada: `export const AGENT_STATE_MAX_BYTES = 2 * 1024 * 1024`

### baris 23

> Rows beyond this are ignored; Orca panes are far fewer.

Menempel pada: `export const AGENT_ENTRY_LIMIT = 512`

### baris 35-41

> Where `<userData>` lives, per platform. Deliberately derived from the worker
> environment allowlist (HOME, USERPROFILE) rather than electron's app paths:
> a plugin worker has neither `app.getPath` nor `APPDATA`/`XDG_CONFIG_HOME`
> guaranteed, but it does have HOME and USERPROFILE, and the XDG default
> (`~/.config`) needs nothing else.

Menempel pada: `export function resolveUserDataDir(`

### baris 95-99

> Agent id for one persisted row. `payload.agentType` is the authoritative
> field; `agentPresence.agent` is the host's own presence record; `source` is
> last because it names whatever wrote the row, not necessarily an agent.

Menempel pada: `function readRowAgent(entry: Record<string, unknown>): string {`

### baris 128

> ponytail: 128 KiB tail; scan backward in chunks if large entries hide progress markers.

Menempel pada: `const length = Math.min(file.size, 128 * 1024)`

### baris 146

> A missing, rotating, or unreadable transcript must not stop presence updates.

Menempel pada: `} finally {`

### baris 164

> OpenCode stores its session parts in a SQLite database under the XDG data dir.

Menempel pada: `function resolveOpenCodeDbPath(override?: unknown, env: NodeJS.ProcessEnv = process.env): string | null {`

### baris 174-177

> OpenCode has no intent transcript; the TUI's per-tool label lives in
> `session_part.data.state.metadata.title` while a tool is running.

Menempel pada: `function readOpenCodeProgress(entry: Record<string, unknown>, override?: unknown): string | undefined {`

### baris 206

> A missing or reshaped OpenCode store must not stop presence updates.

Menempel pada: `} finally {`

### baris 223-229

> paneKey → agent identity, for the panes Orca has a persisted row for.
>
> Every failure mode returns an empty map: the file being absent is the normal
> state before the first agent runs, and a host that reshapes or drops it must
> not take the presence down with it.

Menempel pada: `export function readAgentIdentities(`

### baris 268

> Older Orca releases store the same data as JSON.

Menempel pada: `}`

### baris 302-309

> Artwork for the agents this plugin can name without configuration. Every URL
> is checked to respond with an image content type before being shipped here;
> Discord proxies each one once and caches it, so publishing costs no request.
>
> `omp` and `claude` use this repository's transparent animated artwork;
> `agentImages` can still override them.

Menempel pada: `export const DEFAULT_AGENT_IMAGE_SOURCES: Readonly<Record<string, string>> = Object.freeze({`

### baris 313

> Orca's second OpenCode runtime; same product, same artwork.

Menempel pada: `opencode2: 'https://raw.githubusercontent.com/stablyai/orca/main/resources/opencode.webp',`

### baris 334-339

> Discord accepts either an `https://` image URL (proxied once, then cached) or
> a plain asset key naming art uploaded to the application. Anything else — a
> file path, a non-image URL, a key with a colon — would be sent as-is and
> rejected, so it is filtered out here.

Menempel pada: `const IMAGE_URL_RE = /^https:\/\/\S+\.(?:png|jpe?g|gif|webp)$/i`

### baris 360-364

> Artwork for one agent. A per-agent override wins over the built-in source,
> and an unmapped agent keeps `fallbackImage` — a missing asset key would
> publish an empty square, which is worse than the Orca logo.

Menempel pada: `export function resolveAgentImage(`

## `src/lib/discord-ipc.mts`

### baris 1-11

> Minimal Discord Rich Presence IPC client.
>
> Deliberately dependency-free: Orca installs plugins as plain directories with
> no install step, so a `node_modules` tree would have to be vendored into the
> repo. The protocol is small enough that talking to it directly is less code
> than vendoring `discord-rpc` would be.
>
> Wire format is an 8-byte little-endian header (opcode, payload length)
> followed by a UTF-8 JSON payload.

Menempel pada: `import net from 'node:net'`

### baris 28

> Defensive cap: a well-behaved Discord never sends frames near this size.

Menempel pada: `const MAX_PAYLOAD_BYTES = 1024 * 1024`

### baris 61-67

> Arguments for Discord's SET_ACTIVITY command.
>
> `null` must survive JSON serialization: it is the protocol's explicit
> "clear this process' activity" value. Omitting the property leaves Discord
> free to retain the previous card.

Menempel pada: `export function activityCommandArgs(`

### baris 84-89

> Streaming frame decoder. Returns a `push(chunk)` that yields whole frames and
> keeps the remainder buffered — a socket read can split or coalesce frames
> arbitrarily, so neither "one chunk is one frame" nor "one frame per read"
> holds.

Menempel pada: `export function createFrameDecoder(): (chunk: Buffer) => DecodedFrame[] {`

### baris 152-158

> Connects, handshakes, and keeps one activity published.
>
> The client owns no retry policy of its own — the caller drives reconnection,
> because in Orca the worker itself may be reaped at any time and a retry loop
> that outlives its owner is worse than no retry loop.

Menempel pada: `export class DiscordPresenceClient {`

## `src/lib/orca-api.mts`

### baris 1-16

> Type declarations for Orca's plugin worker API (`pluginApi: 1`).
>
> Orca ships no types package for plugin authors, so this file is a
> hand-maintained transcription of the host's own contracts:
>
> - `src/shared/plugins/plugin-host-api.ts`     — method params/results
> - `src/shared/plugins/plugin-events.ts`       — event payloads
> - `src/shared/plugins/plugin-capabilities.ts` — capability kinds
> - `src/shared/agent-status-types.ts`          — agent states
> - `src/main/plugins/plugin-host-runtime.ts`   — the `orca` object's shape
>
> The whole plugin API is marked EXPERIMENTAL upstream ("no compatibility
> promises until pluginApi v1 freezes"), so treat a type error after an Orca
> upgrade as a real signal rather than something to cast away.

Menempel pada: `export type PluginCapabilityKind =`

### baris 50

> `PLUGIN_EVENT_NAMES` — a closed set in v0.

Menempel pada: `export type PluginEventMap = {`

### baris 59-62

> Result of `workspace.readContext`. Nullable: there may be no focused
> worktree, in which case the host returns null rather than an empty object.

Menempel pada: `export type WorkspaceContext = {`

### baris 67

> Enriched locally from Orca's terminal list, not the plugin host projection.

Menempel pada: `worktreeId?: string`

### baris 74-78

> `PLUGIN_HOST_API_V0`. `params: void` marks the methods whose parameters the
> host schema declares optional — the call signature below then forbids
> passing one at all, which keeps a typo from silently becoming an argument.

Menempel pada: `export type HostCallMap = {`

## `src/lib/orca-sessions.mts`

### baris 1-9

> Chat and bot sessions from the `orca` CLI. Orca runs bots and agent chats as
> structured sessions whose pane keys are `structured-agent-session-<id>:<suffix>`,
> and they never appear in the persisted terminal-agent rows, so their harness
> and bot name come from `orca agent list` and `orca bot list` / `orca bot chats`.
>
> Every parser takes the already-decoded JSON and returns an empty result for
> anything it does not recognise. None of them throw.

Menempel pada: `import type { AgentIdentity } from './agent-identity.mjs'`

### baris 50-54

> Worktree id of a focused workspace that has only chats (bots, folder chats):
> Orca's focus context carries no id and no terminals for those, so the chat
> rows that name the workspace are the only link. Ambiguous names stay unresolved.

Menempel pada: `export function resolveChatWorktree(chats: ReadonlyMap<string, ChatAgent>, displayName: string): string | undefined {`

### baris 91-94

> Identities for chat panes. A chat whose `orcaSessionId` is in a bot's chat
> list is attributed to that bot; the first bot listing it wins.

Menempel pada: `export function buildChatIdentities(`

### baris 113-116

> The `orca` executable, shared by every CLI call the plugin makes. Overridable
> with `ORCA_CLI_COMMAND`; Linux ships the CLI as `orca-ide`.

Menempel pada: `export function orcaCliCommand(env: NodeJS.ProcessEnv = process.env, platform: string = process.platform): string {`

## `src/lib/presence-model.mts`

### baris 1-13

> Pure state model: Orca events in, a Discord activity payload out.
>
> Kept free of IPC and of the `orca` host API so the interesting parts — what
> counts as "working", what leaks at each privacy level, how a payload degrades
> when a field is missing — are testable without a Discord client or a running
> Orca.
>
> Event payloads arrive as `unknown` even though the host validates them with
> zod before delivery. The host's guarantee is worth trusting for shape, not
> for this plugin's own storage round-trip, and one validation path is simpler
> to reason about than two.

Menempel pada: `import { basename } from 'node:path'`

### baris 26-30

> Default is `minimal`, not `full`. Branch names routinely carry ticket ids and
> client names, and a status that silently published them the moment the plugin
> was enabled would be a bad default even though it is the more interesting one.

Menempel pada: `export const DEFAULT_PRIVACY: PrivacyLevel = 'minimal'`

### baris 49-54

> Leading segment of the details line — the closest thing to a card "header"
> this plugin controls. Discord renders the application's own name above it and
> that name cannot be set over IPC, so the header lives in `details` instead.
> Set the setting to `""` to drop the segment entirely.

Menempel pada: `export const DEFAULT_HEADER = '{agent}'`

### baris 57-62

> A header is a template, not a literal, so that a header naming the workspace
> still obeys the privacy level. Baking `checkout-service` into the setting
> would keep publishing it after a drop to `minimal`; `{workspace}` blanks out
> instead.

Menempel pada: `const HEADER_TOKENS = /\{(workspace|branch|agent)\}/g`

### baris 68-72

> What the **Set Header** command cycles through when the host hands it no
> argument. Ends on `''` — hiding the header entirely is a real choice, and a
> cycle that cannot reach it would force a trip to the settings file.

Menempel pada: `export const HEADER_PRESETS: readonly string[] = [`

### baris 80

> A public image URL works without an uploaded Discord art asset.

Menempel pada: `export const DEFAULT_LARGE_IMAGE =`

### baris 88-91

> How many workspace names the status line lists before collapsing the rest
> into `+N`. Three keeps the line readable on a Discord profile card.

Menempel pada: `const MAX_WORKSPACE_NAMES = 3`

### baris 98-102

> Pane statuses older than this are dropped. The worker is reaped after 5
> minutes idle and rehydrates from storage on the next event, so without a TTL
> a fleet that was busy yesterday would still read as busy today.

Menempel pada: `export const STALE_STATUS_MS = 6 * 60 * 60 * 1000`

### baris 106-110

> `agent` is not carried by the plugin event stream; it is joined in from the
> host's persisted agent rows (`agent-identity.mts`) and survives a worker reap
> through storage.

Menempel pada: `export type PaneRecord = {`

### baris 199-200

> Why: the event stream carries no agent identity, so a status update must
    // not clear one an earlier identity join filled in.

Menempel pada: `...(previous?.agent ? { agent: previous.agent } : {})`

### baris 206-210

> Joins host-persisted agent identities onto the panes already tracked.
> Identities for unknown panes are ignored: adopting them would inflate the
> fleet counts with panes Orca never projected to this plugin.

Menempel pada: `export function applyAgentIdentities(`

### baris 241

> Storage holds JSON, so Maps round-trip through plain objects.

Menempel pada: `export function serializeState(state: PresenceState): {`

### baris 283-289

> Most recent identified agent, scoped to the focused workspace when provided.
> Terminal ids identify the workspace first; a unique branch is the fallback.
>
> Ties and zero timestamps resolve by pane key so the choice is deterministic
> across worker restarts — an unstable payload would republish for nothing.

Menempel pada: `export function latestAgent(state: PresenceState, focus?: WorkspaceContext): LatestAgent | null {`

### baris 306

> ponytail: ambiguous branches stay unnamed; a host-provided worktree id would remove this limit.

Menempel pada: `if (matches.length !== 1) return null`

### baris 344-346

> Sorted, not insertion-ordered: pane events arrive in whatever order the
    // fleet happens to emit them, and an unstable order would republish an
    // otherwise identical payload against the rate limit.

Menempel pada: `activeWorktreeIds: [...activeWorktrees].sort()`

### baris 351-355

> Display name for a worktree. The path's basename is the directory an agent
> actually works in, which is what a reader recognises; the branch is the
> fallback for a worktree the host reported without a path.

Menempel pada: `function worktreeName(record: WorktreeRecord | undefined): string {`

### baris 363-369

> Names of the workspaces (worktrees) that currently have a working agent.
>
> Only worktrees seen through `worktree.created` can be named — one that
> existed before the plugin was installed is known by id alone, so the list
> comes back short and `describeActivity` falls back to counting.

Menempel pada: `export function describeWorkspaces(`

### baris 392-402

> The status line: a display-only working label followed by the fleet counts.
>
> `blocked` and `waiting` are separate segments even though Orca renders both
> as its `permission` status — the distinction is free here and tells a reader
> whether the fleet is stuck or merely asking.
>
> `workspaces` names the worktrees the working agents sit in. It is passed only
> at `full` privacy — at `minimal` the trailing segment stays a bare count, so
> the shape of the fleet still shows without leaking what it is working on.

Menempel pada: `export function describeActivity(`

### baris 433-437

> Project label from whatever the host gave us. `workspace.readContext` returns
> a display name for the focused worktree; a worktree seen only through
> `worktree.created` has just a path, whose basename is the best available name.

Menempel pada: `export function describeProject(focus: WorkspaceContext, state: PresenceState): string {`

### baris 459-467

> Expands a header template. `{workspace}` and `{branch}` resolve only at
> `full`; at `minimal` they blank out. Templates rendered blank fall back to AI Agent,
> except the default header shows Idle when no agents are running. `{agent}`
> uses the same latest pane as the logo, regardless of artwork settings.
>
> Segments are split on `·` so that a token dropping out takes its separator
> with it, so `{workspace} · {branch}` never reads as `· `.

Menempel pada: `export function renderHeader(template: string, { focus, state, privacy }: HeaderContext): string {`

### baris 488-491

> Next template in the cycle. A header the user typed by hand is not in the
> list, so cycling from it starts the presets over from the top.

Menempel pada: `export function nextHeader(current: string): string {`

### baris 507

> Drops repeats so a header of "Orca" plus a project named "orca" reads once.

Menempel pada: `function dedupeSegments(segments: readonly string[]): string[] {`

### baris 524-525

> Badge in the corner of the logo. Off by default: the shipped application
> hosts no artwork under any other key, so a default would render blank.

Menempel pada: `smallImage?: string | undefined`

### baris 549-560

> Builds the payload handed to SET_ACTIVITY. Returns `null` when nothing should
> be published — the caller clears the status rather than sending an empty one.
>
> The card reads top to bottom as:
>
> OpenCode 2 - my app                  ← details: agent and focused workspace
> Vibing · 2 agents working · in my-app ← state: working label and fleet
>
> `startedAt` is supplied by the runtime and stays unchanged across workspace
> switches. Public details are limited to 64 characters, including "...".

Menempel pada: `export function buildActivity({`

### baris 580-581

> Why: a bot's name is a workspace-level label, so it follows the same rule as
  // workspace names — shown at `full`, absent everywhere else.

Menempel pada: `const bot = privacy === 'full' ? pane?.bot : undefined`

### baris 604-605

> `minimal`: the fleet's shape is not sensitive, its names are — so the
    // header is all that survives, and a blanked header leaves details unset.

Menempel pada: `activity.details = heading ? clampField(heading) : undefined`

### baris 616-617

> `assets.largeImage === ''` means "publish no image at all", so it outranks
  // the dynamic logo and must not fall through to the default asset.

Menempel pada: `const imageOff = assets?.largeImage === ''`

### baris 628-629

> A small image needs a large one to sit on: Discord renders it as a badge in
  // the logo's corner, and on its own it is simply dropped.

Menempel pada: `const workingImage = selected && state.panes.get(selected.paneKey)?.state === 'working'`

## `src/lib/socket-path.mts`

### baris 1-13

> Discord Rich Presence socket discovery.
>
> Discord listens on a local IPC endpoint named `discord-ipc-<n>`, where `n`
> counts up from 0 for each concurrently running client. Where that endpoint
> lives depends on the platform and on how Discord was packaged.
>
> The hard case is Linux under Orca. The plugin worker's environment is an
> allowlist (see Orca's `plugin-worker-env.ts`) that deliberately omits
> `XDG_RUNTIME_DIR` — the variable that normally points at `/run/user/<uid>`,
> where the socket actually is. So we reconstruct that path from the uid
> instead of trusting the environment to carry it.

Menempel pada: `import { existsSync } from 'node:fs'`

### baris 18

> Discord numbers sockets 0..9; beyond that it stops accepting clients.

Menempel pada: `export const IPC_INDEX_LIMIT = 10`

### baris 21-25

> Sandboxed builds keep their socket under a private subdirectory of the
> runtime dir rather than at its root, so a plain `/run/user/<uid>` scan
> misses every Flatpak and Snap install.

Menempel pada: `const SANDBOX_SUBDIRS = [`

### baris 59-60

> Present when Orca's env allowlist grows, or when the plugin runs outside
  // the worker (tests, manual probing). Cheap to honour, so honour it first.

Menempel pada: `pushBase(bases, env['XDG_RUNTIME_DIR'])`

### baris 62-64

> Why: the allowlist drops XDG_RUNTIME_DIR today, and this reconstruction is
  // what makes Linux work at all — `/run/user/<uid>` is where systemd-logind
  // puts the runtime dir on every mainstream distro.

Menempel pada: `if (typeof uid === 'number' && Number.isInteger(uid) && uid >= 0) {`

### baris 68

> macOS puts it in the per-user temp dir, which the allowlist does carry.

Menempel pada: `pushBase(bases, env['TMPDIR'])`

### baris 76-79

> Every path worth trying, in probe order. Windows named pipes need no
> directory search — the pipe namespace is flat and global.

Menempel pada: `export function candidateSocketPaths({`

### baris 109-113

> Narrow the candidate list to paths that exist. Windows is returned unfiltered:
> `existsSync` does not report named pipes reliably, so there the connect
> attempt itself is the existence check.

Menempel pada: `export function probeSocketPaths({`

## `src/main.mts`

### baris 1-11

> Orca plugin worker entry: mirrors the agent fleet into Discord Rich Presence.
>
> Lifetime note, because it shapes everything below: Orca reaps a plugin worker
> after 5 minutes with no in-flight work (`PLUGIN_WORKER_IDLE_REAP_MS`) and
> re-forks it on the next event. A worker cannot keep itself alive — only
> host→worker traffic refreshes the idle clock. So the presence is deliberately
> *ephemeral*: it appears while the fleet is active, disappears once things have
> been quiet for a few minutes, and comes back on the next agent event. State
> survives the gap in plugin storage rather than in memory.

Menempel pada: `import { execFile } from 'node:child_process'`

### baris 71-74

> Default Discord application ID. Public, not an OAuth client secret.
> Override with `clientId` in plugin settings.

Menempel pada: `export const DEFAULT_CLIENT_ID = '1560068042283687946'`

### baris 77

> Coalesce bursts: a single agent transition can fan out several events.

Menempel pada: `const PUBLISH_DEBOUNCE_MS = 1_500`

### baris 79

> Discord throttles SET_ACTIVITY at roughly 5 calls / 15s; stay well under.

Menempel pada: `const MIN_PUBLISH_INTERVAL_MS = 4_000`

### baris 82

> Bot lists change rarely and cost one CLI call per bot, so they refresh slower.

Menempel pada: `const BOT_CHATS_INTERVAL_MS = 60_000`

### baris 86-89

> `header` and the asset keys are `undefined` when unset so the model can tell
> "not configured" (take the default) from `""` (deliberately turned off).

Menempel pada: `type PluginSettings = {`

### baris 98

> Per-agent artwork overrides: asset key or `https://` image URL.

Menempel pada: `agentImages: Record<string, string>`

### baris 129-133

> Module-scoped because the host ignores whatever `activate` returns and calls
> the `deactivate` export for teardown — there is nowhere else to hand the
> runtime across.

Menempel pada: `let activeRuntime: PresenceRuntime | null = null`

### baris 143-144

> Takes a level when the host passes one, and cycles otherwise — same shape
  // as the header command, for the same reason.

Menempel pada: `orca.commands.register('presence.privacy', (args) => runtime.setPrivacy(args))`

### baris 148-150

> Takes the new header as its argument when the host passes one, and cycles
  // the presets when it does not — Orca has no text-input affordance for
  // commands, so the cycle is what makes this usable from the palette alone.

Menempel pada: `orca.commands.register('presence.header', (args) => runtime.setHeader(args))`

### baris 162-164

> The event carries no agent identity, so the join runs against the host's
    // persisted rows on every status change — the moment a new agent speaks up
    // is exactly when the logo has to move.

Menempel pada: `runtime.onEvent((state) => applyAgentIdentities(state, runtime.readIdentities()))`

### baris 172-173

> Clear the status on the way out: a stale "3 agents working" left sitting on
  // a profile after Orca quits is worse than no presence at all.

Menempel pada: `await runtime?.shutdown()`

### baris 222-223

> Consent is granted per manifest, but a host that narrows a grant should
    // cost us a skipped call, not a failing one every 30 seconds.

Menempel pada: `this.#granted = new Set(orca.grantedCapabilities ?? [])`

### baris 229

> ponytail: reuse the refresh poll; use a phase timer if exact boundaries matter.

Menempel pada: `this.#refreshTimer = setInterval(() => {`

### baris 251-256

> Orca's plugin API exposes no reliable app-session identity or start time,
> so this stamp is persisted and never cleared here. It survives worker
> restarts and agent transitions and can continue across Orca restarts; it
> does not reliably mark the current app session's start time.

Menempel pada: `if (this.#sessionSince > 0) {`

### baris 273-278

> Agent identities from the host's persisted rows. Public because the event
> handlers in `activate()` run outside the class but need the same join.
> Returns an empty map whenever the file is missing, oversized or unreadable
> — the presence keeps working with the Orca logo in that case.

Menempel pada: `readIdentities(): Map<string, AgentIdentity> {`

### baris 280-283

> Why: no `dynamicAgentImage` guard here. Turning the logo off must stop
    // publishing agent artwork, not stop *learning* which agent each pane runs —
    // with the guard, a pane's identity never lands in storage, so re-enabling
    // the logo later shows nothing until a fresh status event happens to arrive.

Menempel pada: `const identities = readAgentIdentities({ agentStateDir: this.#settings.agentStateDir })`

### baris 285-286

> Chat panes are not in the persisted terminal rows; they fill only the keys
    // the terminal rows do not already name.

Menempel pada: `for (const [paneKey, identity] of this.#chatIdentities) {`

### baris 293-297

> Refreshes the chat identity cache from the `orca` CLI. Agent chats are listed
> on every poll; bot chat lists are refetched at most once a minute. A failure
> keeps the previous cache, so a flaky CLI never blanks a known chat.

Menempel pada: `async #refreshChats(): Promise<void> {`

### baris 341-342

> The fallback key is what would have been published anyway; publishing it
    // through this path would only obscure the status report.

Menempel pada: `return image.key === (this.#settings.assets.largeImage ?? DEFAULT_LARGE_IMAGE)`

### baris 405-409

> Migrates a `busy-since` stamp written by a build whose timer restarted on
> every idle→busy transition. Adopting it rather than starting fresh
> preserves the existing timestamp across the upgrade.

Menempel pada: `async #adoptLegacySessionSince(): Promise<void> {`

### baris 475-476

> Bot and folder workspaces have no terminals, so nothing above can name
    // their worktree; without an id the focused agent, bot and logo stay unknown.

Menempel pada: `if (next && !next.worktreeId) {`

### baris 482-484

> The focus poll also refreshes agent identities and bounded OMP progress tails
    // while the fleet is quiet, so switching panes updates both artwork and status.
    // It runs regardless of `dynamicAgentImage`: identities are state, not publication.

Menempel pada: `this.onEvent((state) => applyAgentIdentities(state, this.readIdentities()))`

### baris 486-487

> `workspace.changed` exists, but this manifest doesn't declare it, so
    // polling is how this worker notices focus changes.

Menempel pada: `if (this.#settings.privacy === 'full' && !sameFocus(previous, next)) {`

### baris 493

> Applies events only after persisted state has loaded or failed to load.

Menempel pada: `onEvent(mutate: (state: PresenceState) => void): void {`

### baris 544-545

> Why: identical payloads still cost a rate-limit slot, and a fleet can emit
    // many events that do not change what the status would say.

Menempel pada: `const encoded = JSON.stringify(activity)`

### baris 661-662

> Templates and their result differ; showing both is what makes it obvious
    // that `{workspace}` is empty because privacy is masking it, not broken.

Menempel pada: `await this.#notify(`

### baris 696-704

> Drops the connection and publishes again straight away.
>
> The reconnect backoff already recovers on its own, but only while the
> worker is alive — Discord started after Orca, or restarted during a quiet
> stretch, leaves a reaped worker with nothing to retry. Invoking the command
> re-forks the worker, and this makes that fork reconnect now instead of
> waiting out the backoff.

Menempel pada: `async reconnectNow(): Promise<PresenceStatusReport> {`

### baris 739-740

> Mirrors what would actually be published, workspace names included — the
    // point of the command is to show what Discord is being told.

Menempel pada: `const body = [`

### baris 839

> Terminals are irrelevant to the card, so they do not make a focus change.

Menempel pada: `function sameFocus(left: WorkspaceContext, right: WorkspaceContext): boolean {`

### baris 859-862

> Keeps `""` distinct from "absent": a blank string is how the settings file
> turns the header or the logo off, whereas a missing key takes the default.

Menempel pada: `function readOptionalString(configured: unknown): string | undefined {`

### baris 867-871

> Privacy level handed to the command. Same shapes as the header argument,
> since both travel through Orca's `unknown` command argument; anything that
> is not a known level means "no argument", which cycles instead.

Menempel pada: `function readPrivacyArg(args: unknown): PrivacyLevel | undefined {`

### baris 888-892

> Header handed to the command. Accepts a bare string or the object shapes a
> host or keybinding is likely to send, since Orca's command arguments are
> `unknown` by contract. `""` is a value, not an absence — it hides the header.

Menempel pada: `function readHeaderArg(args: unknown): string | undefined {`

## `test/agent-identity.test.mjs`

### baris 171-172

> An unmapped agent keeps the fallback: publishing an asset key the Discord
  // application does not host would render an empty square.

Menempel pada: `assert.deepEqual(resolveAgentImage('some-new-agent', { agentImages, fallbackImage: 'orca' }), {`

### baris 213-214

> A file path or a non-image URL would be sent to Discord as-is and rejected,
  // so it is ignored rather than published.

Menempel pada: `assert.equal(`

## `test/manifest.test.mjs`

### baris 41-43

> A manifest keybinding binds consent to the plugin's file tree and can
  // disable another plugin's command when a chord collides. Users bind their
  // own chords under Settings → Shortcuts → Plugins.

Menempel pada: `assert.deepEqual(manifest.contributes.keybindings ?? [], [])`

## `test/presence-worker.test.mjs`

### baris 1-6

> Drives `main.mjs` through a fake `orca` host — the same shape the real worker
> runtime builds in `plugin-host-runtime.ts`. These assert what the plugin
> guarantees whether Discord is reachable or not; a host that has Discord
> running gets real connections here, a host without one gets the failure path.

Menempel pada: `import assert from 'node:assert/strict'`

### baris 17-18

> The worker shells out to the `orca` CLI for chat and terminal identities; a
// missing executable keeps these tests hermetic instead of querying the host's Orca.

Menempel pada: `process.env['ORCA_CLI_COMMAND'] = join(tmpdir(), 'orca-cli-absent-for-tests')`

### baris 118-119

> Read from the manifest rather than a literal: a command added to one and
  // not the other then fails here instead of silently missing from the palette.

Menempel pada: `const manifest = JSON.parse(`

### baris 471-474

> Discord may or may not be running on the host — the machine running the
  // suite is the same machine the developer's Discord is open on. The contract
  // that holds either way: the command reports state instead of rejecting, and
  // the fleet summary it was given is what comes back.

Menempel pada: `const status = await fake.invoke('presence.reconnect')`

## `test/presence.test.mjs`

### baris 207-208

> Orca maps `waiting` and `blocked` alike onto "agent needs user attention",
  // so a fleet sitting on permission prompts must not read as "Fleet idle".

Menempel pada: `const state = createPresenceState()`

### baris 232-233

> Nothing configured: the shipped application hosts no badge artwork, so
  // publishing a key would render an empty square.

Menempel pada: `assert.equal(buildActivity(input).assets.small_image, undefined)`

## `.github/workflows/ci.yml`

### baris 20-22

> Why: Orca installs the plugin directory as-is with no build step, so a
> dist/ that lags behind src/ ships a stale plugin to every user. Fail the
> build rather than let the two drift.

Menempel pada: `- name: dist/ is up to date with src/`

## `.github/workflows/release.yml`

### baris 23-24

> Why: Orca installs the tagged tree as-is. A dist/ that disagrees with
> src/ at the tag ships a plugin nobody can reproduce from the sources.

Menempel pada: `- name: dist/ is up to date with src/`

### baris 35-37

> Why: the legacy marketplace index pins an immutable commit, while the
> release tag and manifest carry a version. A tag that disagrees with the
> manifest version would mislabel the release contents.

Menempel pada: `- name: Tag matches the manifest version`


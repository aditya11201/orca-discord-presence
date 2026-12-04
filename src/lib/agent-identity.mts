/**
 * Agent identities come from Orca's internal `agent-hooks/last-status` storage.
 * Missing or invalid data yields no identity; `agentStateDir` overrides the path.
 * Only agent IDs and current-turn OMP intent labels are extracted, not prompts,
 * assistant messages, or tool arguments.
 */

import { closeSync, constants, fstatSync, openSync, readFileSync, readSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { createRequire } from 'node:module'
import { stripVTControlCharacters } from 'node:util'

/** Directory under userData holding the persisted agent status rows. */
export const AGENT_STATE_DIR_NAME = 'agent-hooks'
/** File under that directory holding one row per pane key. */
export const AGENT_STATE_FILE_NAME = 'last-status.json'

/**
 * The real file carries prompts and last assistant messages, so it grows with
 * the fleet; a cap keeps a pathological host file from stalling the worker.
 */
export const AGENT_STATE_MAX_BYTES = 2 * 1024 * 1024
/** Rows beyond this are ignored; Orca panes are far fewer. */
export const AGENT_ENTRY_LIMIT = 512

/** Agent id as Orca reports it, per pane key. */
export type AgentIdentity = {
  agent: string
  receivedAt: number
  progress?: string | undefined
  /** Bot the chat belongs to; set only for bot chats, never for terminal agents. */
  bot?: string | undefined
}

/**
 * Where `<userData>` lives, per platform. Deliberately derived from the worker
 * environment allowlist (HOME, USERPROFILE) rather than electron's app paths:
 * a plugin worker has neither `app.getPath` nor `APPDATA`/`XDG_CONFIG_HOME`
 * guaranteed, but it does have HOME and USERPROFILE, and the XDG default
 * (`~/.config`) needs nothing else.
 */
export function resolveUserDataDir(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  override?: unknown
): string | null {
  if (typeof override === 'string' && isAbsolute(override.trim())) {
    return override.trim()
  }
  if (platform === 'win32') {
    const profile = env['USERPROFILE']
    return profile ? join(profile, 'AppData', 'Roaming', 'Orca') : null
  }
  if (platform === 'darwin') {
    const home = env['HOME']
    return home ? join(home, 'Library', 'Application Support', 'Orca') : null
  }
  const home = env['HOME']
  if (!home) {
    return null
  }
  const xdg = env['XDG_CONFIG_HOME']
  const base = xdg && isAbsolute(xdg) ? xdg : join(home, '.config')
  return join(base, 'Orca')
}

/** Absolute path of the persisted agent status file. */
export function resolveAgentStateFile(agentStateDir?: unknown): string | null {
  const userData = resolveUserDataDir(process.platform, process.env, agentStateDir)
  return userData ? join(userData, AGENT_STATE_DIR_NAME, AGENT_STATE_FILE_NAME) : null
}

export type ReadAgentIdentitiesOptions = {
  /** Directory holding `agent-hooks/`. Defaults to the resolved userData dir. */
  agentStateDir?: unknown
  maxBytes?: number
  maxEntries?: number
  /** Absolute path of the OpenCode session store; defaults to the XDG data dir. */
  openCodeDbPath?: unknown
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function firstString(...values: readonly unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }
  return ''
}

/**
 * Agent id for one persisted row. `payload.agentType` is the authoritative
 * field; `agentPresence.agent` is the host's own presence record; `source` is
 * last because it names whatever wrote the row, not necessarily an agent.
 */
function readRowAgent(entry: Record<string, unknown>): string {
  const payload = asRecord(entry['payload'])
  const presence = asRecord(entry['agentPresence'])
  return firstString(payload?.['agentType'], presence?.['agent'], entry['source'])
}

function readRowReceivedAt(entry: Record<string, unknown>): number {
  const payload = asRecord(entry['payload'])
  for (const value of [payload?.['receivedAt'], entry['receivedAt']]) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return value
    }
  }
  return 0
}

function readOmpProgress(entry: Record<string, unknown>): string | undefined {
  const payload = asRecord(entry['payload'])
  const session = asRecord(entry['providerSession'])
  const path = firstString(session?.['transcriptPath'])
  const startedAt = entry['turnStartedAt']
  if (payload?.['state'] !== 'working' || !isAbsolute(path) || !path.endsWith('.jsonl') ||
      typeof startedAt !== 'number' || !Number.isFinite(startedAt) || startedAt <= 0) return undefined
  let fd: number | undefined
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK)
    const file = fstatSync(fd)
    if (!file.isFile() || file.size === 0) return undefined
    // ponytail: 128 KiB tail; scan backward in chunks if large entries hide progress markers.
    const length = Math.min(file.size, 128 * 1024)
    const offset = file.size - length
    const buffer = Buffer.allocUnsafe(length)
    const count = readSync(fd, buffer, 0, length, offset)
    const lines = buffer.toString('utf8', 0, count).split('\n')
    for (let index = lines.length - 1; index >= (offset > 0 ? 1 : 0); index--) {
      let marker: Record<string, unknown> | null
      try { marker = asRecord(JSON.parse(lines[index]!)) } catch { continue }
      if (marker?.['type'] !== 'custom' || marker['customType'] !== 'tool_execution_start') continue
      const time = typeof marker['timestamp'] === 'string' ? Date.parse(marker['timestamp']) : NaN
      if (!Number.isFinite(time) || time < startedAt) continue
      const data = asRecord(marker['data'])
      if (typeof data?.['intent'] !== 'string') continue
      const label = sanitizeProgress(data['intent'])
      if (label) return label
    }
  } catch {
    // A missing, rotating, or unreadable transcript must not stop presence updates.
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
  return undefined
}

const CONTROL_CHAR_RE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f]', 'g')

/** Strip control characters and clamp to Discord's 64-character field limit. */
function sanitizeProgress(value: string): string | undefined {
  const label = stripVTControlCharacters(value)
    .replace(CONTROL_CHAR_RE, ' ').replace(/\s+/g, ' ').trim()
  if (!label) return undefined
  const characters = Array.from(label)
  return characters.length > 64 ? `${characters.slice(0, 61).join('')}...` : label
}

/** OpenCode stores its session parts in a SQLite database under the XDG data dir. */
function resolveOpenCodeDbPath(override?: unknown, env: NodeJS.ProcessEnv = process.env): string | null {
  if (typeof override === 'string' && isAbsolute(override.trim())) return override.trim()
  const home = env['HOME']
  if (!home) return null
  const xdg = env['XDG_DATA_HOME']
  const base = xdg && isAbsolute(xdg) ? xdg : join(home, '.local', 'share')
  return join(base, 'opencode', 'opencode.db')
}

/**
 * OpenCode has no intent transcript; the TUI's per-tool label lives in
 * `session_part.data.state.metadata.title` while a tool is running.
 */
function readOpenCodeProgress(entry: Record<string, unknown>, override?: unknown): string | undefined {
  if (asRecord(entry['payload'])?.['state'] !== 'working') return undefined
  const sessionId = firstString(asRecord(entry['providerSession'])?.['id'])
  if (!sessionId.startsWith('ses_')) return undefined
  const path = resolveOpenCodeDbPath(override)
  if (!path) return undefined
  const startedAt = entry['turnStartedAt']
  let db: import('node:sqlite').DatabaseSync | undefined
  try {
    const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
    db = new DatabaseSync(path, { readOnly: true })
    const rows = db.prepare(
      `SELECT data, time_updated FROM session_part
       WHERE session_id = ? AND type = 'tool'
       ORDER BY time_updated DESC, ordinal DESC LIMIT 8`
    ).all(sessionId)
    for (const row of rows) {
      if (typeof row['data'] !== 'string') continue
      if (typeof startedAt === 'number' && Number.isFinite(startedAt) && startedAt > 0 &&
          typeof row['time_updated'] === 'number' && row['time_updated'] < startedAt) continue
      const state = asRecord(asRecord(JSON.parse(row['data']))?.['state'])
      if (state?.['status'] !== 'running') continue
      const title = asRecord(state['metadata'])?.['title']
      if (typeof title !== 'string') continue
      const label = sanitizeProgress(title)
      if (label) return label
    }
  } catch {
    // A missing or reshaped OpenCode store must not stop presence updates.
  } finally {
    db?.close()
  }
  return undefined
}

function readProgress(
  agent: string,
  entry: Record<string, unknown>,
  options: ReadAgentIdentitiesOptions
): string | undefined {
  if (agent === 'omp') return readOmpProgress(entry)
  if (agent === 'opencode' || agent === 'opencode2') return readOpenCodeProgress(entry, options.openCodeDbPath)
  return undefined
}

/**
 * paneKey → agent identity, for the panes Orca has a persisted row for.
 *
 * Every failure mode returns an empty map: the file being absent is the normal
 * state before the first agent runs, and a host that reshapes or drops it must
 * not take the presence down with it.
 */
export function readAgentIdentities(
  options: ReadAgentIdentitiesOptions = {}
): Map<string, AgentIdentity> {
  const identities = new Map<string, AgentIdentity>()
  const path = resolveAgentStateFile(options.agentStateDir)
  if (!path) {
    return identities
  }
  const maxBytes = options.maxBytes ?? AGENT_STATE_MAX_BYTES
  const maxEntries = options.maxEntries ?? AGENT_ENTRY_LIMIT
  try {
    const databasePath = join(dirname(path), 'last-status.db')
    if (statSync(databasePath).size > maxBytes) return identities
    const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
    const db = new DatabaseSync(databasePath, { readOnly: true })
    try {
      const rows = db.prepare("SELECT value FROM rows WHERE substr(key, 1, 5) = 'entry' ORDER BY seq DESC LIMIT ?").all(maxEntries)
      for (const row of rows) {
        try {
          if (typeof row['value'] !== 'string') continue
          const entry = asRecord(JSON.parse(row['value']))
          const paneKey = entry?.['paneKey']
          if (!entry || typeof paneKey !== 'string' || !paneKey || identities.has(paneKey)) continue
          const agent = readRowAgent(entry)
          if (!agent) continue
          const progress = readProgress(agent, entry, options)
          identities.set(paneKey, {
            agent, receivedAt: readRowReceivedAt(entry), ...(progress ? { progress } : {})
          })
        } catch {
          // Ignore invalid rows without losing other agents.
        }
      }
      return identities
    } finally {
      db.close()
    }
  } catch {
    // Older Orca releases store the same data as JSON.
  }
  try {
    if (statSync(path).size > maxBytes) {
      return identities
    }
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'))
    const entries = asRecord(asRecord(parsed)?.['entries'])
    if (!entries) {
      return identities
    }
    for (const [paneKey, value] of Object.entries(entries)) {
      if (identities.size >= maxEntries) {
        break
      }
      const entry = asRecord(value)
      if (!paneKey || !entry) {
        continue
      }
      const agent = readRowAgent(entry)
      if (!agent) {
        continue
      }
      const progress = readProgress(agent, entry, options)
      identities.set(paneKey, {
        agent, receivedAt: readRowReceivedAt(entry), ...(progress ? { progress } : {})
      })
    }
  } catch {
    // Unreadable, permission-denied or reshaped: no identities is a valid answer.
  }
  return identities
}

/**
 * Artwork for the agents this plugin can name without configuration. Every URL
 * is checked to respond with an image content type before being shipped here;
 * Discord proxies each one once and caches it, so publishing costs no request.
 *
 * `omp` and `claude` use this repository's transparent animated artwork;
 * `agentImages` can still override them.
 */
export const DEFAULT_AGENT_IMAGE_SOURCES: Readonly<Record<string, string>> = Object.freeze({
  omp: 'https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/omp-tetris-transparent.webp',
  opencode: 'https://raw.githubusercontent.com/stablyai/orca/main/resources/opencode.webp',
  // Orca's second OpenCode runtime; same product, same artwork.
  opencode2: 'https://raw.githubusercontent.com/stablyai/orca/main/resources/opencode.webp',
  claude: 'https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/claude-code.webp',
  openclaude: 'https://raw.githubusercontent.com/stablyai/orca/main/resources/openclaude-logo.png',
  antigravity: 'https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/antigravity-gradient-smaller.webp'
})

/** Display names for the agents Orca ships artwork for. */
const AGENT_DISPLAY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  omp: 'Oh My Pi (OMP)',
  opencode: 'OpenCode',
  opencode2: 'OpenCode 2',
  claude: 'Claude Code',
  openclaude: 'OpenClaude',
  antigravity: 'Antigravity'
})

export function describeAgent(agent: string): string {
  return AGENT_DISPLAY_NAMES[agent] ?? agent
}

/**
 * Discord accepts either an `https://` image URL (proxied once, then cached) or
 * a plain asset key naming art uploaded to the application. Anything else — a
 * file path, a non-image URL, a key with a colon — would be sent as-is and
 * rejected, so it is filtered out here.
 */
const IMAGE_URL_RE = /^https:\/\/\S+\.(?:png|jpe?g|gif|webp)$/i
const ASSET_KEY_RE = /^[A-Za-z0-9_-]+$/

function isUsableImage(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return false
  }
  return IMAGE_URL_RE.test(trimmed) || ASSET_KEY_RE.test(trimmed)
}

export type ResolveAgentImageInput = {
  agentImages?: Record<string, unknown> | undefined
  /** Asset key to fall back to when the agent has no artwork of its own. */
  fallbackImage?: string | undefined
}

/**
 * Artwork for one agent. A per-agent override wins over the built-in source,
 * and an unmapped agent keeps `fallbackImage` — a missing asset key would
 * publish an empty square, which is worse than the Orca logo.
 */
export function resolveAgentImage(
  agent: string,
  { agentImages, fallbackImage }: ResolveAgentImageInput
): { key: string; text: string } {
  const override = agentImages?.[agent]
  if (isUsableImage(override)) {
    return { key: override.trim(), text: describeAgent(agent) }
  }
  const source = DEFAULT_AGENT_IMAGE_SOURCES[agent]
  if (source) {
    return { key: source, text: describeAgent(agent) }
  }
  return { key: fallbackImage ?? '', text: describeAgent(agent) }
}

/** Reads a `{ "<agent>": "<asset key or https url>" }` settings object. */
export function readAgentImages(configured: unknown): Record<string, string> {
  const record = asRecord(configured)
  if (!record) {
    return {}
  }
  const images: Record<string, string> = {}
  for (const [agent, value] of Object.entries(record)) {
    if (isUsableImage(value)) {
      images[agent.trim()] = value.trim()
    }
  }
  return images
}

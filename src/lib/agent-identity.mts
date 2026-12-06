
import { closeSync, constants, fstatSync, openSync, readFileSync, readSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, posix, win32 } from 'node:path'
import { createRequire } from 'node:module'
import { stripVTControlCharacters } from 'node:util'

export const AGENT_STATE_DIR_NAME = 'agent-hooks'
export const AGENT_STATE_FILE_NAME = 'last-status.json'

export const AGENT_STATE_MAX_BYTES = 2 * 1024 * 1024
export const AGENT_ENTRY_LIMIT = 512

export type AgentIdentity = {
  agent: string
  receivedAt: number
  progress?: string | undefined
  bot?: string | undefined
}

export function resolveUserDataDir(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  override?: unknown
): string | null {
  const path = platform === 'win32' ? win32 : posix
  if (typeof override === 'string' && path.isAbsolute(override.trim())) {
    return override.trim()
  }
  if (platform === 'win32') {
    const profile = env['USERPROFILE']
    return profile ? path.join(profile, 'AppData', 'Roaming', 'Orca') : null
  }
  if (platform === 'darwin') {
    const home = env['HOME']
    return home ? path.join(home, 'Library', 'Application Support', 'Orca') : null
  }
  const home = env['HOME']
  if (!home) {
    return null
  }
  const xdg = env['XDG_CONFIG_HOME']
  const base = xdg && path.isAbsolute(xdg) ? xdg : path.join(home, '.config')
  return path.join(base, 'Orca')
}

export function resolveAgentStateFile(agentStateDir?: unknown): string | null {
  const userData = resolveUserDataDir(process.platform, process.env, agentStateDir)
  return userData ? join(userData, AGENT_STATE_DIR_NAME, AGENT_STATE_FILE_NAME) : null
}

export type ReadAgentIdentitiesOptions = {
  agentStateDir?: unknown
  maxBytes?: number
  maxEntries?: number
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
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
  return undefined
}

const CONTROL_CHAR_RE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f]', 'g')

function sanitizeProgress(value: string): string | undefined {
  const label = stripVTControlCharacters(value)
    .replace(CONTROL_CHAR_RE, ' ').replace(/\s+/g, ' ').trim()
  if (!label) return undefined
  const characters = Array.from(label)
  return characters.length > 64 ? `${characters.slice(0, 61).join('')}...` : label
}

function resolveOpenCodeDbPath(override?: unknown, env: NodeJS.ProcessEnv = process.env): string | null {
  if (typeof override === 'string' && isAbsolute(override.trim())) return override.trim()
  const home = env['HOME']
  if (!home) return null
  const xdg = env['XDG_DATA_HOME']
  const base = xdg && isAbsolute(xdg) ? xdg : join(home, '.local', 'share')
  return join(base, 'opencode', 'opencode.db')
}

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
        }
      }
      return identities
    } finally {
      db.close()
    }
  } catch {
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
  }
  return identities
}

export const DEFAULT_AGENT_IMAGE_SOURCES: Readonly<Record<string, string>> = Object.freeze({
  omp: 'https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/omp-tetris-transparent.webp',
  opencode: 'https://raw.githubusercontent.com/stablyai/orca/main/resources/opencode.webp',
  opencode2: 'https://raw.githubusercontent.com/stablyai/orca/main/resources/opencode.webp',
  claude: 'https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/claude-code.webp',
  openclaude: 'https://raw.githubusercontent.com/stablyai/orca/main/resources/openclaude-logo.png',
  antigravity: 'https://raw.githubusercontent.com/aditya11201/orca-discord-presence/main/assets/antigravity-gradient-smaller.webp'
})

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
  fallbackImage?: string | undefined
}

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

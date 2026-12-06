
import type { AgentIdentity } from './agent-identity.mjs'

export type ChatAgent = { agent: string; orcaSessionId: string; worktreeId: string; workspace: string }
export type BotChats = { bot: string; ids: string[] }

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function nonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function resultOf(json: unknown): Record<string, unknown> | null {
  return asRecord(asRecord(json)?.['result'])
}

export function parseChatAgents(agentListJson: unknown): Map<string, ChatAgent> {
  const chats = new Map<string, ChatAgent>()
  const rows = resultOf(agentListJson)?.['agents']
  if (!Array.isArray(rows)) return chats
  for (const row of rows) {
    const record = asRecord(row)
    if (record?.['kind'] !== 'chat') continue
    const paneKey = nonEmptyString(record['paneKey'])
    const agent = nonEmptyString(record['agent'])
    if (!paneKey || !agent) continue
    chats.set(paneKey, {
      agent,
      orcaSessionId: nonEmptyString(record['orcaSessionId']),
      worktreeId: nonEmptyString(record['worktreeId']),
      workspace: nonEmptyString(record['workspace'])
    })
  }
  return chats
}

export function resolveChatWorktree(chats: ReadonlyMap<string, ChatAgent>, displayName: string): string | undefined {
  const name = displayName.trim()
  if (!name) return undefined
  const ids = new Set<string>()
  for (const chat of chats.values()) {
    if (chat.workspace === name && chat.worktreeId) ids.add(chat.worktreeId)
  }
  return ids.size === 1 ? [...ids][0] : undefined
}

export function parseBotNames(botListJson: unknown): string[] {
  const rows = resultOf(botListJson)?.['bots']
  if (!Array.isArray(rows)) return []
  const names: string[] = []
  for (const row of rows) {
    const name = nonEmptyString(asRecord(row)?.['name'])
    if (name) names.push(name)
  }
  return names
}

export function parseBotChatIds(botChatsJson: unknown): BotChats | null {
  const result = resultOf(botChatsJson)
  const bot = nonEmptyString(result?.['bot'])
  if (!bot) return null
  const rows = Array.isArray(result?.['chats']) ? result['chats'] : []
  const ids: string[] = []
  for (const row of rows) {
    const id = nonEmptyString(asRecord(row)?.['id'])
    if (id) ids.push(id)
  }
  return { bot, ids }
}

export function buildChatIdentities(
  chats: ReadonlyMap<string, ChatAgent>,
  botChats: ReadonlyArray<BotChats>
): Map<string, AgentIdentity> {
  const botBySession = new Map<string, string>()
  for (const { bot, ids } of botChats) {
    for (const id of ids) {
      if (!botBySession.has(id)) botBySession.set(id, bot)
    }
  }
  const identities = new Map<string, AgentIdentity>()
  for (const [paneKey, chat] of chats) {
    const bot = botBySession.get(chat.orcaSessionId)
    identities.set(paneKey, { agent: chat.agent, receivedAt: 0, ...(bot ? { bot } : {}) })
  }
  return identities
}

export function orcaCliCommand(env: NodeJS.ProcessEnv = process.env, platform: string = process.platform): string {
  return env['ORCA_CLI_COMMAND'] ?? (platform === 'linux' ? 'orca-ide' : 'orca')
}

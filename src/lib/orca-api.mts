
export type PluginCapabilityKind =
  | 'workspace:read'
  | 'terminal:send'
  | 'notifications:show'
  | 'storage:own'
  | 'agent:read'
  | 'settings:own'

export type AgentStatusState = 'working' | 'blocked' | 'waiting' | 'done'

export type WorktreeCreatedPayload = {
  workspaceId: string
  kind: 'worktree' | 'folder'
  path: string
  branch: string
}

export type WorktreeRemovedPayload = {
  workspaceId: string
  kind: 'worktree' | 'folder'
  path: string
}

export type AgentStatusChangedPayload = {
  workspaceId: string | null
  paneKey: string
  state: AgentStatusState
  receivedAt: number
}

export type PluginEventMap = {
  'workspace.created': WorktreeCreatedPayload
  'workspace.removed': WorktreeRemovedPayload
  'agent.status.changed': AgentStatusChangedPayload
}

export type PluginEventName = keyof PluginEventMap

export type WorkspaceContext = {
  branch: string
  displayName: string
  terminals: Array<{ id: string }>
  worktreeId?: string
} | null

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export type HostCallMap = {
  'workspace.readContext': { params: void; result: WorkspaceContext }
  'terminal.sendText': {
    params: { terminalId: string; text: string; enter?: boolean }
    result: { accepted: boolean }
  }
  'notifications.show': {
    params: { title: string; body?: string }
    result: { delivered: boolean }
  }
  'storage.get': { params: { key: string }; result: { value: JsonValue | null } }
  'storage.set': { params: { key: string; value: JsonValue }; result: { ok: true } }
  'storage.delete': { params: { key: string }; result: { ok: true } }
  'storage.keys': { params: void; result: { keys: string[] } }
  'secrets.get': { params: { key: string }; result: { value: string | null } }
  'secrets.set': { params: { key: string; value: string }; result: { ok: true } }
  'secrets.delete': { params: { key: string }; result: { ok: true } }
  'settings.get': { params: void; result: { settings: Record<string, JsonValue> } }
  'settings.set': { params: { key: string; value: JsonValue }; result: { ok: true } }
  'events.subscribe': {
    params: { events: PluginEventName[] }
    result: { subscribed: PluginEventName[] }
  }
}

export type HostMethod = keyof HostCallMap

export interface OrcaHostApi {
  call<M extends HostMethod>(
    method: M,
    ...params: HostCallMap[M]['params'] extends void ? [] : [params: HostCallMap[M]['params']]
  ): Promise<HostCallMap[M]['result']>
}

export interface OrcaCommandsApi {
  register(commandId: string, handler: (args?: unknown) => unknown | Promise<unknown>): void
}

export interface OrcaEventsApi {
  on<E extends PluginEventName>(
    event: E,
    handler: (payload: PluginEventMap[E]) => unknown | Promise<unknown>
  ): void
}

export interface OrcaPluginApi {
  commands: OrcaCommandsApi
  events: OrcaEventsApi
  host: OrcaHostApi
  grantedCapabilities: readonly PluginCapabilityKind[]
  log(message: string): void
}

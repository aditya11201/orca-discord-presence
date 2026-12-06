
import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import activate, { deactivate, DEFAULT_CLIENT_ID } from '../dist/main.mjs'
import { quiesce, startMockDiscord, until } from './helpers/mock-discord.mjs'

process.env['ORCA_CLI_COMMAND'] = join(tmpdir(), 'orca-cli-absent-for-tests')

function createFakeOrca({
  settings = {},
  capabilities,
  initialStorage = new Map(),
  beforeStorageGet = async () => {},
  workspace = {
    branch: 'feat/presence',
    displayName: 'orca-discord-presence',
    terminals: []
  }
} = {}) {
  const storage = initialStorage
  const calls = []
  const commands = new Map()
  const events = new Map()
  const logs = []
  const stored = { ...settings }
  let focusedWorkspace = workspace

  const orca = {
    grantedCapabilities: capabilities ?? [
      'workspace:read',
      'agent:read',
      'storage:own',
      'settings:own',
      'notifications:show'
    ],
    commands: { register: (id, handler) => commands.set(id, handler) },
    events: {
      on: (name, handler) => {
        const list = events.get(name) ?? []
        list.push(handler)
        events.set(name, list)
      }
    },
    host: {
      async call(method, params) {
        calls.push({ method, params })
        switch (method) {
          case 'settings.get':
            return { settings: stored }
          case 'settings.set':
            stored[params.key] = params.value
            return { ok: true }
          case 'storage.get':
            await beforeStorageGet(params.key)
            return { value: storage.get(params.key) ?? null }
          case 'storage.set':
            storage.set(params.key, params.value)
            return { ok: true }
          case 'storage.delete':
            storage.delete(params.key)
            return { ok: true }
          case 'workspace.readContext':
            return focusedWorkspace
          case 'notifications.show':
            return { delivered: true }
          default:
            throw new Error(`unexpected host method: ${method}`)
        }
      }
    },
    log: (line) => logs.push(line)
  }

  return {
    orca,
    calls,
    logs,
    storage,
    stored,
    emit: async (name, payload) => {
      for (const handler of events.get(name) ?? []) {
        await handler(payload)
      }
    },
    invoke: (id, args) => commands.get(id)?.(args),
    commandIds: () => [...commands.keys()],
    setWorkspace: (next) => {
      focusedWorkspace = next
    }
  }
}

const settle = () => new Promise((resolve) => setImmediate(resolve))

function deferred() {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

test('activate registers the manifest commands and event handlers', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()
  const manifest = JSON.parse(
    readFileSync(fileURLToPath(new URL('../orca-plugin.json', import.meta.url)), 'utf8')
  )
  const expected = manifest.contributes.commands.map((command) => command.id).sort()
  assert.deepEqual(fake.commandIds().sort(), expected)
  await deactivate()
})

test('v2 workspace events track and remove running agents', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()
  await fake.emit('workspace.created', { workspaceId: 'w1', kind: 'worktree', path: '/repos/app', branch: 'main' })
  await fake.emit('agent.status.changed', { workspaceId: 'w1', paneKey: 'p1', state: 'working', receivedAt: Date.now() })
  assert.equal((await fake.invoke('presence.status')).summary.activeWorktrees, 1)
  await fake.emit('workspace.removed', { workspaceId: 'w1', kind: 'worktree', path: '/repos/app' })
  assert.equal((await fake.invoke('presence.status')).summary.panes, 0)
  await deactivate()
})

test('events during a delayed restore replay in order after persisted state loads', async () => {
  const storageReady = deferred()
  const releaseStorage = deferred()
  const now = Date.now()
  const fake = createFakeOrca({
    initialStorage: new Map([['presence-state', {
      worktrees: { prior: { path: '/repos/prior', branch: 'main' } },
      panes: { old: { worktreeId: 'prior', state: 'waiting', receivedAt: now } }
    }]]),
    beforeStorageGet: async (key) => {
      if (key !== 'presence-state') return
      storageReady.resolve()
      await releaseStorage.promise
    }
  })

  activate(fake.orca)
  await storageReady.promise
  await fake.emit('workspace.created', {
    workspaceId: 'w1', kind: 'worktree', path: '/repos/first', branch: 'main'
  })
  await fake.emit('agent.status.changed', {
    workspaceId: 'w1', paneKey: 'p1', state: 'working', receivedAt: now
  })
  await fake.emit('workspace.removed', {
    workspaceId: 'w1', kind: 'worktree', path: '/repos/first'
  })
  await fake.emit('workspace.created', {
    workspaceId: 'w2', kind: 'worktree', path: '/repos/latest', branch: 'feature'
  })
  await fake.emit('agent.status.changed', {
    workspaceId: 'w2', paneKey: 'p2', state: 'blocked', receivedAt: now + 1
  })
  await fake.emit('agent.status.changed', {
    workspaceId: 'w2', paneKey: 'p2', state: 'done', receivedAt: now + 2
  })

  releaseStorage.resolve()
  await settle()
  const summary = (await fake.invoke('presence.status')).summary
  assert.equal(summary.worktrees, 2, 'the stored worktree and latest creation both survive')
  assert.equal(summary.panes, 2, 'removing w1 deletes its earlier pane update')
  assert.equal(summary.waiting, 1)
  assert.equal(summary.done, 1, 'the latest queued agent transition wins')
  assert.equal(summary.blocked, 0)
  await deactivate()
})

test('events during a failed state restore apply with the default privacy level', async () => {
  const storageReady = deferred()
  const releaseStorage = deferred()
  const now = Date.now()
  const fake = createFakeOrca({
    beforeStorageGet: async (key) => {
      if (key !== 'presence-state') return
      storageReady.resolve()
      await releaseStorage.promise
      throw new Error('storage unavailable')
    }
  })

  activate(fake.orca)
  await storageReady.promise
  await fake.emit('workspace.created', {
    workspaceId: 'w1', kind: 'worktree', path: '/repos/app', branch: 'main'
  })
  await fake.emit('agent.status.changed', {
    workspaceId: 'w1', paneKey: 'p1', state: 'working', receivedAt: now
  })
  releaseStorage.resolve()
  await settle()

  const status = await fake.invoke('presence.status')
  assert.equal(status.privacy, 'minimal')
  assert.equal(status.summary.working, 1)
  assert.equal(status.summary.activeWorktrees, 1)
  assert.ok(fake.logs.includes('could not restore state: storage unavailable'))
  await deactivate()
})

test('survives with Discord absent', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()
  await fake.emit('workspace.created', {
    workspaceId: 'w1',
    path: '/repos/app',
    branch: 'feat/presence'
  })
  await fake.emit('agent.status.changed', {
    workspaceId: 'w1',
    paneKey: 'p1',
    state: 'working',
    receivedAt: Date.now()
  })
  await settle()

  const status = await fake.invoke('presence.status')
  assert.equal(status.connected, false)
  assert.equal(status.summary.working, 1)
  await deactivate()
})

test('the shipped application id is a plausible Discord snowflake', () => {
  assert.match(DEFAULT_CLIENT_ID, /^\d{17,20}$/)
})

test('the shipped application id is used when settings name none', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.usingDefaultApplication, true)
  await deactivate()
})

test('a configured client id overrides the shipped one', async () => {
  const fake = createFakeOrca({ settings: { clientId: '987654321098765432' } })
  await activate(fake.orca)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.usingDefaultApplication, false)
  await deactivate()
})

test('a blank client id falls back rather than disabling the plugin', async () => {
  const fake = createFakeOrca({ settings: { clientId: '   ' } })
  await activate(fake.orca)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.usingDefaultApplication, true)
  await deactivate()
})

test('settings can rename the header and swap the artwork', async () => {
  const fake = createFakeOrca({ settings: { header: ' Fleet ', largeImage: 'my-art' } })
  await activate(fake.orca)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.header, 'Fleet')
  assert.equal(status.largeImage, 'my-art')
  await deactivate()
})

test('blank strings turn the header and the logo off', async () => {
  const fake = createFakeOrca({ settings: { header: '', largeImage: '' } })
  await activate(fake.orca)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.header, '')
  assert.equal(status.largeImage, '')
  await deactivate()
})

test('the header command takes a string argument and persists it', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()

  assert.deepEqual(await fake.invoke('presence.header', 'My Fleet'), {
    header: 'My Fleet',
    headerText: 'My Fleet'
  })
  assert.equal(fake.stored.header, 'My Fleet')

  await fake.invoke('presence.header', { header: 'Squad' })
  assert.equal(fake.stored.header, 'Squad')
  await fake.invoke('presence.header', { value: 'Crew' })
  assert.equal(fake.stored.header, 'Crew')

  const hidden = await fake.invoke('presence.header', '')
  assert.equal(hidden.header, '')
  assert.equal(fake.stored.header, '')
  await deactivate()
})

test('a workspace header resolves at full privacy and masks at minimal', async () => {
  const fake = createFakeOrca({ settings: { privacy: 'full', header: '{workspace} · {branch}' } })
  await activate(fake.orca)
  await settle()

  const full = await fake.invoke('presence.status')
  assert.equal(full.header, '{workspace} · {branch}')
  assert.equal(full.headerText, 'orca-discord-presence · feat/presence')

  await fake.invoke('presence.privacy')
  const masked = await fake.invoke('presence.status')
  assert.equal(masked.privacy, 'minimal')
  assert.equal(masked.header, '{workspace} · {branch}')
  assert.ok(!masked.headerText.includes('orca-discord-presence'))
  assert.ok(!masked.headerText.includes('feat/presence'))
  await deactivate()
})

test('status refreshes a changed focused workspace immediately', async () => {
  const fake = createFakeOrca({
    settings: { privacy: 'full', header: '{workspace} · {branch}' },
    workspace: { displayName: 'api', branch: 'main', terminals: [] }
  })
  await activate(fake.orca)
  await settle()

  assert.equal((await fake.invoke('presence.status')).headerText, 'api · main')
  fake.setWorkspace({ displayName: 'web', branch: 'feat/navigation', terminals: [{ id: 't1' }] })
  assert.equal((await fake.invoke('presence.status')).headerText, 'web · feat/navigation')
  await deactivate()
})

test('agent state is persisted so a reaped worker can rehydrate', async () => {
  const first = createFakeOrca()
  await activate(first.orca)
  await settle()
  await first.emit('agent.status.changed', {
    workspaceId: 'w1',
    paneKey: 'p1',
    state: 'blocked',
    receivedAt: Date.now()
  })
  await settle()
  await deactivate()

  const persisted = first.storage.get('presence-state')
  assert.ok(persisted, 'expected state in storage')

  const second = createFakeOrca()
  second.storage.set('presence-state', persisted)
  await activate(second.orca)
  await settle()
  const status = await second.invoke('presence.status')
  assert.equal(status.summary.blocked, 1)
  await deactivate()
})

test('the elapsed timer counts the session, not each stretch of work', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()

  const started = (await fake.invoke('presence.status')).sessionStartedAt
  assert.ok(started > 0, 'the session stamp is written on activation')
  assert.equal(fake.storage.get('session-since'), started)

  for (const state of ['working', 'done', 'working']) {
    await fake.emit('agent.status.changed', {
      workspaceId: 'w1',
      paneKey: 'p1',
      state,
      receivedAt: Date.now()
    })
    await settle()
    assert.equal((await fake.invoke('presence.status')).sessionStartedAt, started)
    assert.equal(fake.storage.get('session-since'), started)
  }

  const second = createFakeOrca()
  second.storage.set('session-since', started)
  second.storage.set('presence-state', fake.storage.get('presence-state'))
  await activate(second.orca)
  await settle()
  assert.equal((await second.invoke('presence.status')).sessionStartedAt, started)
  await deactivate()
})

test('a legacy busy-since stamp is adopted as the session start', async () => {
  const fake = createFakeOrca()
  const legacy = Date.now() - 60_000
  fake.storage.set('busy-since', legacy)
  await activate(fake.orca)
  await settle()

  assert.equal((await fake.invoke('presence.status')).sessionStartedAt, legacy)
  assert.equal(fake.storage.get('session-since'), legacy)
  assert.equal(fake.storage.get('busy-since'), undefined, 'the legacy key is removed')
  await deactivate()
})

test('toggle and privacy commands persist their settings', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()

  assert.deepEqual(await fake.invoke('presence.toggle'), { enabled: false })
  assert.equal(fake.stored.enabled, false)

  assert.deepEqual(await fake.invoke('presence.privacy'), { privacy: 'off' })
  assert.equal(fake.stored.privacy, 'off')

  assert.deepEqual(await fake.invoke('presence.privacy'), { privacy: 'full' })
  await deactivate()
})

test('the privacy command takes a level argument and persists it', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()

  assert.deepEqual(await fake.invoke('presence.privacy', 'full'), { privacy: 'full' })
  assert.equal(fake.stored.privacy, 'full')

  await fake.invoke('presence.privacy', { privacy: 'off' })
  assert.equal(fake.stored.privacy, 'off')
  await fake.invoke('presence.privacy', { level: 'minimal' })
  assert.equal(fake.stored.privacy, 'minimal')

  assert.deepEqual(await fake.invoke('presence.privacy', 'sometimes'), { privacy: 'off' })
  await deactivate()
})

test('reconnect reports the connection state instead of throwing', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()
  await fake.emit('agent.status.changed', {
    workspaceId: 'w1',
    paneKey: 'p1',
    state: 'working',
    receivedAt: Date.now()
  })
  await settle()

  const status = await fake.invoke('presence.reconnect')
  assert.equal(typeof status.connected, 'boolean')
  assert.equal(status.summary.working, 1)
  if (!status.connected) {
    assert.ok(status.lastError, 'a failed connect must be reported')
  }
  await deactivate()
})

test('a configured badge shows up in the status report', async () => {
  const fake = createFakeOrca({ settings: { smallImage: 'busy', smallText: 'Fleet busy' } })
  await activate(fake.orca)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.smallImage, 'busy')
  await deactivate()
})

test('no badge is published unless one is configured', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.smallImage, '')
  await deactivate()
})

test('stored settings are honoured on activate', async () => {
  const fake = createFakeOrca({ settings: { privacy: 'full', enabled: false } })
  await activate(fake.orca)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.privacy, 'full')
  assert.equal(status.enabled, false)
  await deactivate()
})

test('a narrowed capability grant skips every host call it cannot make', async () => {
  const fake = createFakeOrca({ capabilities: ['agent:read'] })
  await activate(fake.orca)
  await settle()
  await fake.emit('agent.status.changed', {
    workspaceId: 'w1',
    paneKey: 'p1',
    state: 'working',
    receivedAt: Date.now()
  })
  await settle()

  const status = await fake.invoke('presence.status')
  assert.equal(status.summary.working, 1)
  assert.deepEqual(fake.calls, [])
  await deactivate()
})

test('an explicitly empty capability grant is not treated as full access', async () => {
  const fake = createFakeOrca({ capabilities: [] })
  await activate(fake.orca)
  await settle()
  await fake.invoke('presence.status')
  assert.deepEqual(fake.calls, [])
  await deactivate()
})

test('malformed events do not take the worker down', async () => {
  const fake = createFakeOrca()
  await activate(fake.orca)
  await settle()
  await fake.emit('agent.status.changed', null)
  await fake.emit('workspace.created', { workspaceId: '' })
  await fake.emit('workspace.removed', undefined)
  await settle()
  const status = await fake.invoke('presence.status')
  assert.equal(status.summary.panes, 0)
  await deactivate()
})

test('a pinned logo still learns which agent each pane runs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'presence-identity-'))
  mkdirSync(join(dir, 'agent-hooks'), { recursive: true })
  writeFileSync(
    join(dir, 'agent-hooks', 'last-status.json'),
    JSON.stringify({
      version: 2,
      entries: { p1: { payload: { agentType: 'opencode2', state: 'working', receivedAt: 1 } } }
    })
  )
  const fake = createFakeOrca({ settings: { dynamicAgentImage: false, agentStateDir: dir } })
  await activate(fake.orca)
  await settle()
  await fake.emit('agent.status.changed', {
    workspaceId: 'w1',
    paneKey: 'p1',
    state: 'working',
    receivedAt: Date.now()
  })
  await settle()

  const status = await fake.invoke('presence.status')
  assert.equal(status.agent, 'opencode2')
  assert.equal(status.publishedImage, status.largeImage, 'pinned logo must stay pinned')
  assert.ok(!status.publishedImage.includes('opencode'))

  const stateWrites = fake.calls.filter(
    (call) => call.method === 'storage.set' && call.params.key === 'presence-state'
  )
  assert.equal(
    stateWrites.at(-1)?.params.value?.panes?.['p1']?.agent,
    'opencode2',
    'identity must still be recorded while the logo is pinned'
  )
  await deactivate()
})

async function activateWithMockDiscord(t, mockOptions) {
  const discord = await startMockDiscord(mockOptions)
  const saved = Object.fromEntries(Object.keys(discord.env).map((key) => [key, process.env[key]]))
  Object.assign(process.env, discord.env)
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 })
  const fake = createFakeOrca({
    settings: { agentStateDir: mkdtempSync(join(tmpdir(), 'presence-rate-')) }
  })
  t.after(async () => {
    await deactivate()
    mock.timers.reset()
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await discord.close()
  })
  activate(fake.orca)
  await quiesce()
  const working = (paneKey, state = 'working') => fake.emit('agent.status.changed', {
    workspaceId: 'w1', paneKey, state, receivedAt: Date.now()
  })
  return { discord, fake, working }
}

async function publishFirstCard({ discord, working }) {
  await working('p0')
  mock.timers.tick(1_500)
  await until(() => discord.activities().length === 1, 'the first card')
  await quiesce()
}

test('a burst of agent events reaches Discord as one card carrying the final state', async (t) => {
  const { discord, working } = await activateWithMockDiscord(t)
  for (let index = 0; index < 10; index += 1) {
    await working(`p${index}`)
    mock.timers.tick(20)
  }
  mock.timers.tick(1_299)
  await quiesce()
  assert.deepEqual(discord.activities(), [], 'nothing is published before the 1.5 s debounce')

  mock.timers.tick(1)
  await until(() => discord.activities().length === 1, 'the debounced card')
  await quiesce()
  assert.equal(discord.activities().length, 1)
  assert.match(discord.activities()[0].state, /10\/10 working/)
})

test('a change right after a publish waits out the 4 s minimum interval', async (t) => {
  const ctx = await activateWithMockDiscord(t)
  const { discord, working } = ctx
  await publishFirstCard(ctx)

  mock.timers.tick(1_000)
  await working('p0', 'blocked')
  mock.timers.tick(2_999)
  await quiesce()
  assert.equal(discord.activities().length, 1, 'held until 4 s after the previous publish')

  mock.timers.tick(1)
  await until(() => discord.activities().length === 2, 'the held card')
  assert.match(discord.activities()[1].state, /1 blocked/)
})

test('events that leave the card unchanged send nothing to Discord', async (t) => {
  const ctx = await activateWithMockDiscord(t)
  const { discord, fake, working } = ctx
  await publishFirstCard(ctx)

  await working('p0')
  await fake.emit('workspace.created', { workspaceId: 'w9', path: '/repos/other-project', branch: 'main' })
  mock.timers.tick(4_000)
  await quiesce()
  assert.equal(discord.activities().length, 1)

  await working('p0', 'waiting')
  mock.timers.tick(4_000)
  await until(() => discord.activities().length === 2, 'the changed card')
  assert.match(discord.activities()[1].state, /1 waiting/)
})

test('privacy off clears the Discord card and minimal brings the same card back', async (t) => {
  const ctx = await activateWithMockDiscord(t)
  const { discord, fake } = ctx
  await publishFirstCard(ctx)
  const card = discord.activities()[0]

  await fake.invoke('presence.privacy', 'off')
  await until(() => discord.activities().length === 2, 'the cleared card')
  assert.equal(discord.activities()[1], null)

  await fake.invoke('presence.privacy', 'minimal')
  mock.timers.tick(3_999)
  await quiesce()
  assert.equal(discord.activities().length, 2)
  mock.timers.tick(1)
  await until(() => discord.activities().length === 3, 'the restored card')
  assert.deepEqual(discord.activities()[2], card)
})

test('after Discord restarts the runtime reconnects and republishes the card', async (t) => {
  const ctx = await activateWithMockDiscord(t)
  const { discord } = ctx
  await publishFirstCard(ctx)
  const card = discord.activities()[0]

  await discord.stop()
  await quiesce()
  await discord.restart()
  mock.timers.tick(15_000)
  await quiesce()
  mock.timers.tick(1_500)
  await until(() => discord.activities().length === 2, 'the republished card')
  assert.equal(discord.handshakes().length, 2)
  assert.equal(discord.activities()[1].details, card.details)
  assert.match(discord.activities()[1].state, /1\/1 working/)
})

test('deactivating while Discord is still handshaking closes the late connection', async (t) => {
  const { discord, working } = await activateWithMockDiscord(t, { holdReady: true })
  await working('p0')
  mock.timers.tick(1_500)
  await until(() => discord.handshakes().length === 1, 'the handshake')
  assert.equal(discord.connections(), 1)

  await deactivate()
  discord.releaseReady()
  await until(() => discord.connections() === 0, 'the plugin to close the late connection')
  assert.deepEqual(discord.activities(), [])
})

async function useFakeOrcaCli(t, mode) {
  const discord = await startMockDiscord()
  const dir = mkdtempSync(join(tmpdir(), 'fake-orca-'))
  const pids = join(dir, 'pids')
  writeFileSync(pids, '')
  const preload = fileURLToPath(new URL('./helpers/fake-orca.cjs', import.meta.url)).replaceAll('\\', '/')
  const next = {
    ...discord.env,
    ORCA_CLI_COMMAND: process.execPath,
    NODE_OPTIONS: `--require "${preload}"`,
    FAKE_ORCA_MODE: mode,
    FAKE_ORCA_PIDS: pids
  }
  const saved = Object.fromEntries(Object.keys(next).map((key) => [key, process.env[key]]))
  Object.assign(process.env, next)
  const spawned = () => readFileSync(pids, 'utf8').split('\n').filter(Boolean).map(Number)
  t.after(async () => {
    await deactivate()
    await discord.close()
    for (const pid of spawned()) {
      try { process.kill(pid) } catch {}
    }
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  return { discord, spawned, setMode: (value) => { process.env.FAKE_ORCA_MODE = value } }
}

function agentStateDirWithTerminalPane() {
  const dir = mkdtempSync(join(tmpdir(), 'presence-cli-'))
  mkdirSync(join(dir, 'agent-hooks'), { recursive: true })
  writeFileSync(join(dir, 'agent-hooks', 'last-status.json'), JSON.stringify({
    version: 2,
    entries: { p1: { payload: { agentType: 'codex', state: 'working', receivedAt: 1 } } }
  }))
  return dir
}

async function emitTerminalThenChat(fake) {
  const now = Date.now()
  await fake.emit('agent.status.changed', { workspaceId: 'w1', paneKey: 'p1', state: 'working', receivedAt: now })
  await fake.emit('agent.status.changed', { workspaceId: 'w1', paneKey: 'chat-1', state: 'working', receivedAt: now + 1 })
}

for (const [mode, expected] of [['ok', 'claude'], ['garbage', 'codex'], ['fail', 'codex']]) {
  test(`orca CLI reply "${mode}" names the latest agent ${expected}`, async (t) => {
    await useFakeOrcaCli(t, mode)
    const fake = createFakeOrca({ settings: { agentStateDir: agentStateDirWithTerminalPane() } })
    await activate(fake.orca)
    await until(
      () => fake.calls.some((call) => call.method === 'storage.set' && call.params.key === 'presence-state'),
      'bootstrap to finish its CLI lookups'
    )
    await emitTerminalThenChat(fake)

    const status = await fake.invoke('presence.status')
    assert.equal(status.agent, expected)
    assert.equal(status.summary.working, 2)
    assert.equal(
      fake.logs.some((line) => line.startsWith('chat identity lookup unavailable')),
      mode !== 'ok'
    )
  })
}

test('a hung orca CLI is killed at the 5 s timeout and the worker keeps going', { timeout: 15_000 }, async (t) => {
  const cli = await useFakeOrcaCli(t, 'hang')
  const { discord } = cli
  const fake = createFakeOrca({ settings: { agentStateDir: agentStateDirWithTerminalPane() } })
  await activate(fake.orca)
  await until(() => cli.spawned().length === 1, 'the CLI to start')
  const [pid] = cli.spawned()
  assert.doesNotThrow(() => process.kill(pid, 0), 'the hung CLI is alive before the timeout')

  await emitTerminalThenChat(fake)
  await until(
    () => fake.logs.some((line) => line.startsWith('chat identity lookup unavailable')),
    'the CLI timeout', 8_000
  )
  assert.ok(discord.activities().length > 0, 'the worker kept publishing while the CLI hung')
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' })

  cli.setMode('garbage')
  const status = await fake.invoke('presence.status')
  assert.equal(status.agent, 'codex')
  assert.equal(status.summary.working, 2)
})

import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildChatIdentities,
  parseBotChatIds,
  parseBotNames,
  parseChatAgents,
  resolveChatWorktree
} from '../dist/lib/orca-sessions.mjs'

const SESSION_A = '1d3b94ec-0000-4000-8000-000000000001'
const SESSION_B = '1d3b94ec-0000-4000-8000-000000000002'
const SESSION_T = '9f0a1b2c-0000-4000-8000-000000000003'

const agentList = {
  result: {
    agents: [
      {
        orcaSessionId: SESSION_A,
        kind: 'chat',
        agent: 'opencode',
        state: 'done',
        paneKey: `structured-agent-session-${SESSION_A}:64a240e4-0000-4000-8000-000000000011`,
        workspace: 'Organize Workspace',
        worktreeId: 'folder:organize'
      },
      {
        orcaSessionId: SESSION_B,
        kind: 'chat',
        agent: 'claude',
        state: 'working',
        paneKey: `structured-agent-session-${SESSION_B}:64a240e4-0000-4000-8000-000000000012`,
        workspace: 'Inbox',
        worktreeId: 'folder:inbox'
      },
      {
        orcaSessionId: SESSION_T,
        kind: 'terminal',
        agent: 'omp',
        state: 'working',
        paneKey: 'tab-1:leaf-1',
        workspace: 'tautog'
      },
      { kind: 'chat', agent: 'opencode', paneKey: '' },
      { kind: 'chat', agent: 42, paneKey: 'structured-agent-session-x:y' },
      'not-a-row',
      null
    ]
  }
}

test('parseChatAgents keeps only chat rows keyed by pane key', () => {
  const chats = parseChatAgents(agentList)
  assert.deepEqual([...chats.keys()], [
    `structured-agent-session-${SESSION_A}:64a240e4-0000-4000-8000-000000000011`,
    `structured-agent-session-${SESSION_B}:64a240e4-0000-4000-8000-000000000012`
  ])
  assert.deepEqual(chats.get(`structured-agent-session-${SESSION_A}:64a240e4-0000-4000-8000-000000000011`), {
    agent: 'opencode',
    orcaSessionId: SESSION_A,
    worktreeId: 'folder:organize',
    workspace: 'Organize Workspace'
  })
  assert.equal(chats.has('tab-1:leaf-1'), false)
})

test('a focused chat-only workspace resolves to its worktree id through its chats', () => {
  const chats = parseChatAgents(agentList)
  assert.equal(resolveChatWorktree(chats, 'Organize Workspace'), 'folder:organize')
  assert.equal(resolveChatWorktree(chats, ' Inbox '), 'folder:inbox')
  assert.equal(resolveChatWorktree(chats, 'tautog'), undefined)
  assert.equal(resolveChatWorktree(chats, ''), undefined)
  // Two workspaces sharing a display name stay unresolved rather than guessed.
  chats.set('structured-agent-session-z:1', { agent: 'claude', orcaSessionId: 'z', worktreeId: 'folder:other', workspace: 'Inbox' })
  assert.equal(resolveChatWorktree(chats, 'Inbox'), undefined)
})

test('parseChatAgents is defensive: garbage in, empty map out', () => {
  for (const input of [null, undefined, 'text', 7, [], {}, { result: null }, { result: { agents: 'nope' } }, '{not json']) {
    assert.equal(parseChatAgents(input).size, 0)
  }
})

test('parseBotNames returns non-empty bot names and skips malformed rows', () => {
  const botList = {
    result: {
      bots: [
        { name: 'Organize Workspace', agent: 'opencode', id: 'bot-1', paused: false, chats: {} },
        { name: '', agent: 'claude', id: 'bot-2' },
        { name: 9, id: 'bot-3' },
        { id: 'bot-4' },
        null,
        { name: '  Inbox Triage  ', id: 'bot-5' }
      ]
    }
  }
  assert.deepEqual(parseBotNames(botList), ['Organize Workspace', 'Inbox Triage'])
})

test('parseBotNames is defensive', () => {
  for (const input of [null, 'text', { result: { bots: 'x' } }, { result: {} }, '[1,2']) {
    assert.deepEqual(parseBotNames(input), [])
  }
})

test('parseBotChatIds reads the bot name and chat ids, ignoring malformed chats', () => {
  const botChats = {
    result: {
      bot: 'Organize Workspace',
      chats: [
        { id: SESSION_A, title: 'Home' },
        { id: '', title: 'empty' },
        { title: 'no id' },
        null,
        { id: SESSION_B }
      ]
    }
  }
  assert.deepEqual(parseBotChatIds(botChats), { bot: 'Organize Workspace', ids: [SESSION_A, SESSION_B] })
})

test('parseBotChatIds returns null without a usable bot name', () => {
  for (const input of [null, 'text', { result: { chats: [{ id: SESSION_A }] } }, { result: { bot: '', chats: [] } }]) {
    assert.equal(parseBotChatIds(input), null)
  }
})

test('buildChatIdentities marks a chat that belongs to a bot and leaves a plain chat unbound', () => {
  const chats = parseChatAgents(agentList)
  const identities = buildChatIdentities(chats, [
    { bot: 'Organize Workspace', ids: [SESSION_A] }
  ])
  const botPane = `structured-agent-session-${SESSION_A}:64a240e4-0000-4000-8000-000000000011`
  const plainPane = `structured-agent-session-${SESSION_B}:64a240e4-0000-4000-8000-000000000012`
  assert.deepEqual(identities.get(botPane), { agent: 'opencode', receivedAt: 0, bot: 'Organize Workspace' })
  assert.deepEqual(identities.get(plainPane), { agent: 'claude', receivedAt: 0 })
  assert.equal('bot' in identities.get(plainPane), false)
})

test('buildChatIdentities tolerates no bot data at all', () => {
  const identities = buildChatIdentities(parseChatAgents(agentList), [])
  assert.equal(identities.size, 2)
  for (const identity of identities.values()) {
    assert.equal('bot' in identity, false)
  }
})

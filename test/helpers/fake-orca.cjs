'use strict'
const { appendFileSync } = require('node:fs')
const { basename } = require('node:path')

const command = [basename(process.argv[1] ?? ''), ...process.argv.slice(2)].join(' ')
const mode = process.env.FAKE_ORCA_MODE ?? 'ok'
if (process.env.FAKE_ORCA_PIDS) appendFileSync(process.env.FAKE_ORCA_PIDS, `${process.pid}\n`)

const replies = {
  'agent list --json': {
    result: {
      agents: [{ kind: 'chat', paneKey: 'chat-1', agent: 'claude', orcaSessionId: 's1', worktreeId: 'w1', workspace: 'app' }]
    }
  },
  'bot list --json': { result: { bots: [] } }
}

if (mode === 'hang') {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60_000)
} else if (mode === 'fail') {
  process.stderr.write('orca: no running Orca instance\n')
}
if (mode === 'garbage') process.stdout.write('Orca is starting up, try again\n')
if (mode === 'ok') process.stdout.write(JSON.stringify(replies[command] ?? { result: {} }))
process.exit(mode === 'fail' ? 1 : 0)

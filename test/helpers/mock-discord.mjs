import net from 'node:net'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createFrameDecoder, encodeFrame, OP } from '../../dist/lib/discord-ipc.mjs'

export async function startMockDiscord({ holdReady = false } = {}) {
  let dir = null
  let env
  let path
  if (process.platform === 'win32') {
    const name = `orca-presence-test-${randomUUID()}`
    env = { DISCORD_IPC_PIPE_NAME: name }
    path = `\\\\?\\pipe\\${name}-0`
  } else {
    dir = mkdtempSync(join(tmpdir(), 'dipc-'))
    env = { XDG_RUNTIME_DIR: dir }
    path = join(dir, 'discord-ipc-0')
  }

  const frames = []
  const sockets = new Set()
  const heldReady = []
  let server = null
  const ready = (socket) => socket.write(encodeFrame(OP.FRAME, { cmd: 'DISPATCH', evt: 'READY', data: { v: 1 } }))

  function onConnection(socket) {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('error', () => {})
    const decode = createFrameDecoder()
    socket.on('data', (chunk) => {
      for (const frame of decode(chunk)) {
        frames.push(frame)
        if (frame.op === OP.HANDSHAKE) {
          if (holdReady) heldReady.push(socket)
          else ready(socket)
        } else if (frame.op === OP.FRAME && frame.data.cmd === 'SET_ACTIVITY') {
          socket.write(encodeFrame(OP.FRAME, {
            cmd: 'SET_ACTIVITY', evt: null, nonce: frame.data.nonce, data: frame.data.args.activity
          }))
        }
      }
    })
  }

  async function listen() {
    server = net.createServer(onConnection)
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(path, resolve)
    })
  }

  async function stop() {
    for (const socket of sockets) socket.destroy()
    if (server?.listening) await new Promise((resolve) => server.close(resolve))
  }

  await listen()
  return {
    env,
    path,
    frames,
    connections: () => sockets.size,
    releaseReady: () => { for (const socket of heldReady.splice(0)) ready(socket) },
    handshakes: () => frames.filter((frame) => frame.op === OP.HANDSHAKE),
    activities: () => frames
      .filter((frame) => frame.op === OP.FRAME && frame.data.cmd === 'SET_ACTIVITY')
      .map((frame) => frame.data.args.activity),
    sendRaw: (bytes) => { for (const socket of sockets) socket.write(bytes) },
    send: (op, payload) => { for (const socket of sockets) socket.write(encodeFrame(op, payload)) },
    dropClients: () => { for (const socket of sockets) socket.destroy() },
    stop,
    restart: listen,
    async close() {
      await stop()
      if (dir) rmSync(dir, { recursive: true, force: true })
    }
  }
}

export function rawFrame(op, length, body = '') {
  const header = Buffer.alloc(8)
  header.writeInt32LE(op, 0)
  header.writeInt32LE(length, 4)
  return Buffer.concat([header, Buffer.from(body, 'utf8')])
}

export async function until(predicate, what, ms = 2_000) {
  const deadline = performance.now() + ms
  while (!predicate()) {
    if (performance.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await new Promise((resolve) => setImmediate(resolve))
  }
}

export async function quiesce(ms = 50) {
  const deadline = performance.now() + ms
  while (performance.now() < deadline) {
    await new Promise((resolve) => setImmediate(resolve))
  }
}

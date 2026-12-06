import assert from 'node:assert/strict'
import test from 'node:test'

import { DiscordPresenceClient, OP } from '../dist/lib/discord-ipc.mjs'
import { rawFrame, startMockDiscord, until } from './helpers/mock-discord.mjs'

async function connectedPair(t) {
  const discord = await startMockDiscord()
  const client = new DiscordPresenceClient({ clientId: '1234567890', env: discord.env })
  t.after(async () => {
    client.close()
    await discord.close()
  })
  const path = await client.connect()
  return { discord, client, path }
}

test('the client handshakes with its application id and Discord receives the activity it sets', async (t) => {
  const { discord, client, path } = await connectedPair(t)
  assert.equal(path, discord.path)
  assert.equal(client.connected, true)
  assert.deepEqual(discord.handshakes().map((frame) => frame.data), [{ v: 1, client_id: '1234567890' }])

  const activity = { details: 'Claude Code · 🚀', state: '1/1 working', instance: false }
  await client.setActivity(activity)
  assert.deepEqual(discord.activities(), [activity])

  await client.setActivity(null)
  assert.deepEqual(discord.activities(), [activity, null])
})

test('a server ping is answered with a pong carrying the same data', async (t) => {
  const { discord } = await connectedPair(t)
  discord.send(OP.PING, { nonce: 'ping-1' })
  await until(() => discord.frames.some((frame) => frame.op === OP.PONG), 'a pong')
  const pongs = discord.frames.filter((frame) => frame.op === OP.PONG)
  assert.deepEqual(pongs.map((frame) => frame.data), [{ nonce: 'ping-1' }])
})

test('a server that drops the socket disconnects the client without crashing it', async (t) => {
  const { discord, client } = await connectedPair(t)
  const disconnects = []
  client.onDisconnect = (error) => disconnects.push(error)

  discord.dropClients()
  await until(() => disconnects.length > 0, 'the disconnect callback')
  assert.equal(client.connected, false)
  assert.equal(disconnects.length, 1)
  await assert.rejects(client.setActivity({ details: 'after drop' }), Error)
  assert.deepEqual(discord.activities(), [])
})

test('an unknown opcode from Discord is ignored and the connection keeps working', async (t) => {
  const { discord, client } = await connectedPair(t)
  discord.send(99, { surprise: true })
  discord.send(OP.PING, { nonce: 'after-unknown' })
  await until(() => discord.frames.some((frame) => frame.op === OP.PONG), 'a pong after the unknown frame')
  assert.equal(client.connected, true)
  await client.setActivity({ details: 'still here' })
  assert.deepEqual(discord.activities(), [{ details: 'still here' }])
})

for (const [name, bytes] of [
  ['a negative length', rawFrame(OP.FRAME, -8)],
  ['a 50 MB length', rawFrame(OP.FRAME, 50_000_000)],
  ['a payload that is not JSON', rawFrame(OP.FRAME, 9, '{not json')]
]) {
  test(`a frame with ${name} from Discord disconnects the client cleanly`, async (t) => {
    const { discord, client } = await connectedPair(t)
    const disconnects = []
    client.onDisconnect = (error) => disconnects.push(error)
    discord.sendRaw(bytes)
    await until(() => disconnects.length > 0, 'the disconnect')
    assert.equal(client.connected, false)
    assert.equal(disconnects.length, 1)
  })
}

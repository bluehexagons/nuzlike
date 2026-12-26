import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { it } from 'node:test'
import { playSfx, setMuted } from '../web/audio.ts'

const connect = () => {}

it('discards sounds queued before mute, stops active audio, and retries failed loads', async (t) => {
  const start = t.mock.fn()
  const stop = t.mock.fn()
  class AudioContextStub {
    readonly state = 'running'
    createBufferSource() {
      return { start, stop, connect, addEventListener() {} }
    }
    createGain() {
      return { connect, gain: { value: 1 } }
    }
    async decodeAudioData() {
      return {}
    }
  }

  const originalContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')
  Object.defineProperty(globalThis, 'AudioContext', {
    configurable: true,
    value: AudioContextStub,
  })
  t.after(() => {
    if (originalContext) {
      Object.defineProperty(globalThis, 'AudioContext', originalContext)
    } else {
      Reflect.deleteProperty(globalThis, 'AudioContext')
    }
  })

  let clock = 0
  t.mock.method(performance, 'now', () => clock)
  let resolveMove!: (response: Response) => void
  const moveResponse = new Promise<Response>((resolve) => {
    resolveMove = resolve
  })
  let stepAttempts = 0
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/move.wav')) return moveResponse
    assert.ok(url.endsWith('/step.wav'))
    stepAttempts++
    return new Response(new ArrayBuffer(0), { status: stepAttempts === 1 ? 503 : 200 })
  })

  playSfx('move')
  setMuted(true)
  playSfx('move')
  setMuted(false)
  resolveMove(new Response(new ArrayBuffer(0)))
  await setImmediate()
  assert.equal(start.mock.callCount(), 0)

  playSfx('move')
  assert.equal(start.mock.callCount(), 1)
  setMuted(true)
  assert.equal(stop.mock.callCount(), 1)
  setMuted(false)

  playSfx('step')
  playSfx('step')
  await setImmediate()
  playSfx('step')
  await setImmediate()
  assert.equal(stepAttempts, 1)
  assert.equal(start.mock.callCount(), 1)

  clock += 5000
  playSfx('step')
  await setImmediate()
  assert.equal(stepAttempts, 2)
  assert.equal(start.mock.callCount(), 2)
})

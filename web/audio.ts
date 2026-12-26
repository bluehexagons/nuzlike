const sfxDefinitions = {
  step: { url: new URL('./sfx/step.wav', import.meta.url), volume: 0.3 },
  back: { url: new URL('./sfx/back.wav', import.meta.url), volume: 0.7 },
  move: { url: new URL('./sfx/move.wav', import.meta.url), volume: 0.7 },
  pick: { url: new URL('./sfx/pick.wav', import.meta.url), volume: 0.7 },
  blab: { url: new URL('./sfx/blab.wav', import.meta.url), volume: 0.7 },
} as const

export type SfxName = keyof typeof sfxDefinitions
const sfxNames = Object.keys(sfxDefinitions) as SfxName[]
const retryDelay = 5000

type AudioContextConstructor = typeof AudioContext

function getAudioContextConstructor(): AudioContextConstructor | null {
  const globalAudio = globalThis as typeof globalThis & {
    webkitAudioContext?: AudioContextConstructor
  }
  return globalAudio.AudioContext ?? globalAudio.webkitAudioContext ?? null
}

let audioContext: AudioContext | null = null
let webAudioUnavailable = false
let muted = false
let muteGeneration = 0
const decodedBuffers = new Map<SfxName, AudioBuffer>()
const pendingDecodes = new Map<SfxName, Promise<AudioBuffer | null>>()
const retryAfter = new Map<SfxName, number>()
const playingSources = new Set<AudioBufferSourceNode>()
const fallbackElements = new Map<SfxName, HTMLAudioElement>()

function ensureAudioContext(): AudioContext | null {
  if (audioContext) return audioContext
  if (webAudioUnavailable) return null
  const Ctor = getAudioContextConstructor()
  if (!Ctor) {
    webAudioUnavailable = true
    return null
  }
  try {
    audioContext = new Ctor()
    return audioContext
  } catch {
    webAudioUnavailable = true
    return null
  }
}

function loadBuffer(ctx: AudioContext, name: SfxName): Promise<AudioBuffer | null> {
  const cached = decodedBuffers.get(name)
  if (cached) return Promise.resolve(cached)
  const existing = pendingDecodes.get(name)
  if (existing) return existing
  if (performance.now() < (retryAfter.get(name) ?? 0)) return Promise.resolve(null)

  const promise = fetch(sfxDefinitions[name].url.href)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.arrayBuffer()
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      decodedBuffers.set(name, buffer)
      retryAfter.delete(name)
      return buffer
    })
    .catch(() => {
      retryAfter.set(name, performance.now() + retryDelay)
      return null
    })
    .finally(() => pendingDecodes.delete(name))
  pendingDecodes.set(name, promise)
  return promise
}

function resumeAudio(ctx: AudioContext): Promise<void> {
  if (ctx.state === 'running' || ctx.state === 'closed') return Promise.resolve()
  return ctx.resume().catch(() => {})
}

function playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number) {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const gain = ctx.createGain()
  gain.gain.value = volume
  source.connect(gain)
  gain.connect(ctx.destination)
  source.addEventListener('ended', () => {
    playingSources.delete(source)
    source.disconnect()
    gain.disconnect()
  })
  source.start(0)
  playingSources.add(source)
}

function playFallback(name: SfxName) {
  let audio = fallbackElements.get(name)
  if (!audio) {
    const def = sfxDefinitions[name]
    audio = new Audio(def.url.href)
    audio.volume = def.volume
    fallbackElements.set(name, audio)
  }
  if (audio.readyState > 0) {
    try {
      audio.currentTime = 0
    } catch {
      // Ignore unseekable media states; sound is optional.
    }
  }
  // Media support and autoplay policies vary. Sound is optional.
  void audio.play().catch(() => {})
}

export function isMuted(): boolean {
  return muted
}

export function setMuted(next: boolean) {
  if (muted === next) return
  muted = next
  if (!muted) return

  muteGeneration++
  for (const source of playingSources) source.stop()
  playingSources.clear()
  for (const audio of fallbackElements.values()) audio.pause()
}

export function unlockAudio() {
  if (muted) return
  const ctx = ensureAudioContext()
  if (!ctx) return
  void resumeAudio(ctx)
  for (const name of sfxNames) void loadBuffer(ctx, name)
}

export function playSfx(name: SfxName) {
  if (muted) return
  const ctx = ensureAudioContext()
  if (!ctx) {
    playFallback(name)
    return
  }
  const volume = sfxDefinitions[name].volume
  const cached = decodedBuffers.get(name)
  if (cached && ctx.state === 'running') {
    playDecodedBuffer(ctx, cached, volume)
    return
  }
  const requestedAt = performance.now()
  const generation = muteGeneration
  void Promise.all([resumeAudio(ctx), loadBuffer(ctx, name)]).then(([, buffer]) => {
    if (
      buffer &&
      !muted &&
      generation === muteGeneration &&
      ctx.state === 'running' &&
      performance.now() - requestedAt < 250
    ) {
      playDecodedBuffer(ctx, buffer, volume)
    }
  })
}

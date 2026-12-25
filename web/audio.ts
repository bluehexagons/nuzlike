const sfxDefinitions = {
  step: { url: new URL('./sfx/step.wav', import.meta.url), volume: 0.3 },
  back: { url: new URL('./sfx/back.wav', import.meta.url), volume: 0.7 },
  move: { url: new URL('./sfx/move.wav', import.meta.url), volume: 0.7 },
  pick: { url: new URL('./sfx/pick.wav', import.meta.url), volume: 0.7 },
  blab: { url: new URL('./sfx/blab.wav', import.meta.url), volume: 0.7 },
} as const

export type SfxName = keyof typeof sfxDefinitions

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
const decodedBuffers = new Map<SfxName, AudioBuffer>()
const pendingDecodes = new Map<SfxName, Promise<AudioBuffer | null>>()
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
  const existing = pendingDecodes.get(name)
  if (existing) return existing
  const promise = fetch(sfxDefinitions[name].url.href)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.arrayBuffer()
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      decodedBuffers.set(name, buffer)
      return buffer
    })
    .catch(() => null)
  pendingDecodes.set(name, promise)
  return promise
}

function playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number) {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const gain = ctx.createGain()
  gain.gain.value = volume
  source.connect(gain)
  gain.connect(ctx.destination)
  source.start(0)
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
  muted = next
}

export function unlockAudio() {
  if (muted) return
  const ctx = ensureAudioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {})
  }
  for (const name of Object.keys(sfxDefinitions) as SfxName[]) {
    void loadBuffer(ctx, name)
  }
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
  const resumePromise = ctx.state === 'suspended' ? ctx.resume().catch(() => {}) : Promise.resolve()
  const bufferPromise = cached ? Promise.resolve(cached) : loadBuffer(ctx, name)
  void Promise.all([resumePromise, bufferPromise]).then(([, buffer]) => {
    if (buffer && ctx.state === 'running' && performance.now() - requestedAt < 250) {
      playDecodedBuffer(ctx, buffer, volume)
    }
  })
}

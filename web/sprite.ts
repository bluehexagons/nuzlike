export interface Frame<T = HTMLCanvasElement> {
  image: T
  duration: number
}

export class Sprite<T = HTMLCanvasElement> {
  name: string
  image!: T
  animated = false
  animating = false
  frame = 0
  start = 0
  elapsed = 0
  next = Infinity
  frames: Frame<T>[] | null = null
  duration = 0
  loop = true

  constructor(name: string) {
    this.name = name
  }

  init() {
    if (this.frames === null || this.frames.length === 0) {
      this.duration = 0
      this.animated = false
      this.next = Infinity
      return
    }
    let total = 0
    for (const frame of this.frames) {
      if (frame.duration > 0) {
        total += frame.duration
      }
    }
    this.duration = total
    this.image = this.frames[0].image
    if (this.duration <= 0) {
      this.animated = false
      this.next = Infinity
      return
    }
    this.next = this.start + this.frames[0].duration
  }

  progress(t: number): number {
    if (this.duration <= 0) {
      return 1
    }
    return Math.max(0, Math.min((t - this.start + this.elapsed) / this.duration, 1))
  }

  reset(t: number) {
    this.animated = this.frames !== null && this.frames.length > 0 && this.duration > 0
    this.animating = true
    this.frame = 0
    this.elapsed = 0
    this.start = t
    if (this.frames !== null && this.frames.length > 0) {
      this.image = this.frames[0].image
      this.next = this.animated ? t + this.frames[0].duration : Infinity
    } else {
      this.next = Infinity
    }
  }

  animate(t: number) {
    if (!this.animated || this.frames === null || this.frames.length === 0 || this.duration <= 0) {
      return
    }
    if (!this.animating) {
      this.start = t
      this.animating = true
    }
    if (this.loop && t >= this.start + this.duration) {
      const skipped = Math.floor((t - this.start) / this.duration)
      this.start += skipped * this.duration
    }
    let current = this.frames[this.frame]
    let steps = 0
    const maxSteps = this.frames.length + 1
    while (t >= this.start + current.duration && steps < maxSteps) {
      steps++
      const frameDuration = Math.max(0, current.duration)
      this.start += frameDuration
      this.elapsed += frameDuration
      this.frame++
      if (this.frame === this.frames.length) {
        if (!this.loop) {
          this.animated = false
          this.frame--
          this.next = Infinity
          this.image = this.frames[this.frame].image
          return
        }
        this.elapsed = 0
        this.frame = 0
      }
      current = this.frames[this.frame]
    }
    this.next = this.start + current.duration
    this.image = current.image
  }
}

export function cloneSprite<T>(template: Sprite<T>, start: number): Sprite<T> {
  if (!template.animated) {
    return template
  }
  const sprite = new Sprite<T>(template.name)
  sprite.image = template.image
  sprite.frames = template.frames
  sprite.animated = true
  sprite.animating = true
  sprite.loop = template.loop
  sprite.duration = template.duration
  sprite.start = start
  sprite.next =
    template.frames !== null && template.frames.length > 0
      ? start + template.frames[0].duration
      : Infinity
  return sprite
}

export function isAnimated<T>(sprites: readonly Sprite<T>[]): boolean {
  for (const sprite of sprites) {
    if (sprite.animated) {
      return true
    }
  }
  return false
}

export function soonestTick<T>(sprites: readonly Sprite<T>[]): number {
  let soonest = Infinity
  for (const sprite of sprites) {
    if (sprite.animated && sprite.next < soonest) {
      soonest = sprite.next
    }
  }
  return soonest
}

export function mergeSpriteTimeline<T>(
  sprites: readonly Sprite<T>[],
  syncTime: number,
  compositeFrame: (images: readonly T[]) => T,
  maxFrames = 16,
): Sprite<T> {
  const name = sprites.map((sprite) => sprite.name).join(':')
  const merged = new Sprite<T>(name)
  const working = sprites.map((sprite) => cloneSprite(sprite, syncTime))
  const frames: Frame<T>[] = []
  let t = syncTime
  for (let tries = 0; tries < maxFrames; tries++) {
    const images: T[] = []
    let next = Infinity
    let synced = true
    for (const sprite of working) {
      if (sprite.animated) {
        sprite.animate(t)
        if (sprite.next < next) {
          next = sprite.next
        }
        if (sprite.frame !== 0 || sprite.start !== t) {
          synced = false
        }
      }
      images.push(sprite.image)
    }
    if (tries > 0 && synced) {
      break
    }
    const image = compositeFrame(images)
    if (!Number.isFinite(next) || next <= t) {
      frames.push({ image, duration: 0 })
      break
    }
    frames.push({ image, duration: next - t })
    t = next
  }
  merged.frames = frames
  merged.animated = frames.length > 1
  merged.animating = true
  merged.start = syncTime
  merged.init()
  return merged
}

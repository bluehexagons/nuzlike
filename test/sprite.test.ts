import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cloneSprite, isAnimated, mergeSpriteTimeline, soonestTick, Sprite } from '../web/sprite.ts'

function makeAnimatedSprite(name: string, durations: number[], loop = true): Sprite<string> {
  const sprite = new Sprite<string>(name)
  sprite.frames = durations.map((duration, index) => ({
    image: `${name}:${index}`,
    duration,
  }))
  sprite.animated = true
  sprite.loop = loop
  sprite.init()
  return sprite
}

describe('Sprite', () => {
  it('advances looping animations and handles large time jumps in O(1)', () => {
    const sprite = cloneSprite(makeAnimatedSprite('budmole', [800, 180]), 0)
    assert.equal(sprite.image, 'budmole:0')
    assert.equal(sprite.next, 800)

    sprite.animate(800)
    assert.equal(sprite.image, 'budmole:1')
    assert.equal(sprite.next, 980)

    // Jump forward one full hour (3,600,000 ms). 3,600,000 % 980 === 460 -> frame 0.
    sprite.animate(3_600_000)
    assert.equal(sprite.frame, 0)
    assert.equal(sprite.image, 'budmole:0')
    assert.equal(sprite.next, 3_600_000 - 460 + 800)
  })

  it('stops on the final frame when loop is false and supports reset', () => {
    const sprite = cloneSprite(makeAnimatedSprite('walk', [60, 165, 60, 165], false), 100)
    assert.equal(sprite.progress(100), 0)
    assert.equal(sprite.progress(325), 0.5)

    sprite.animate(600)
    assert.equal(sprite.animated, false)
    assert.equal(sprite.frame, 3)
    assert.equal(sprite.image, 'walk:3')
    assert.equal(sprite.progress(600), 1)

    sprite.reset(600)
    assert.equal(sprite.animated, true)
    assert.equal(sprite.frame, 0)
    assert.equal(sprite.image, 'walk:0')
    assert.equal(sprite.next, 660)
  })

  it('guards against zero-duration frames without looping forever', () => {
    const sprite = makeAnimatedSprite('broken', [0, 0])
    assert.equal(sprite.animated, false)
    assert.equal(sprite.progress(100), 1)
    sprite.animate(100)
    assert.equal(sprite.frame, 0)
  })

  it('shares static templates and isolates animated clones', () => {
    const staticSprite = new Sprite<string>('grass')
    staticSprite.image = 'grass'
    assert.equal(cloneSprite(staticSprite, 0), staticSprite)
    assert.equal(isAnimated([staticSprite]), false)
    assert.equal(soonestTick([staticSprite]), Infinity)

    const template = makeAnimatedSprite('figure', [500, 200])
    const a = cloneSprite(template, 0)
    const b = cloneSprite(template, 100)
    assert.notEqual(a, b)
    a.animate(500)
    assert.equal(a.frame, 1)
    assert.equal(b.frame, 0)
    assert.equal(soonestTick([staticSprite, a, b]), 600)
  })
})

describe('mergeSpriteTimeline', () => {
  it('composites two animated sprites across their exact combined cycle', () => {
    const a = makeAnimatedSprite('a', [100, 100])
    const b = makeAnimatedSprite('b', [150, 150])
    const merged = mergeSpriteTimeline([a, b], 0, (images) => images.join('+'))

    assert.equal(merged.duration, 600)
    assert.deepEqual(merged.frames, [
      { image: 'a:0+b:0', duration: 100 },
      { image: 'a:1+b:0', duration: 50 },
      { image: 'a:1+b:1', duration: 50 },
      { image: 'a:0+b:1', duration: 100 },
      { image: 'a:1+b:0', duration: 100 },
      { image: 'a:0+b:0', duration: 50 },
      { image: 'a:0+b:1', duration: 50 },
      { image: 'a:1+b:1', duration: 100 },
    ])
  })
})

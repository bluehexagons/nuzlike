import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  AREA_HEIGHT,
  AREA_WIDTH,
  computeCameraViewport,
  computeTileSize,
  FIGURE_ENCOUNTERS,
  generateMapLayout,
  HUT_ENCOUNTER,
  SPAWN,
} from '../web/world.ts'

function mulberry32(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('computeTileSize', () => {
  it('clamps DPR to [1, 2] and returns an even pixel size', () => {
    for (const dpr of [0, -1, Number.NaN, 0.5, 1, 1.1, 1.25, 1.5, 2, 3, 4]) {
      const size = computeTileSize(dpr)
      assert.ok(size >= 48 && size <= 96, `size ${size} out of bounds for dpr=${dpr}`)
      assert.equal(size % 2, 0, `size ${size} must be even for dpr=${dpr}`)
    }
    assert.equal(computeTileSize(1), 48)
    assert.equal(computeTileSize(1.5), 72)
    assert.equal(computeTileSize(2), 96)
    assert.equal(computeTileSize(3), 96)
  })
})

describe('computeCameraViewport', () => {
  it('pixel-snaps offsets and covers the exact viewport width and height', () => {
    const samples = [
      { x: 5, y: 5.5 },
      { x: 5.3333, y: 5.8333 },
      { x: 5.999, y: 5.999 },
      { x: 0, y: 0.5 },
      { x: -1.25, y: -0.75 },
    ]
    for (const tileSize of [48, 52, 72, 96]) {
      for (const { x, y } of samples) {
        const vp = computeCameraViewport(x, y, AREA_WIDTH, AREA_HEIGHT, tileSize)
        assert.ok(Number.isInteger(vp.px) && vp.px >= 0 && vp.px < tileSize)
        assert.ok(Number.isInteger(vp.py) && vp.py >= 0 && vp.py < tileSize)
        assert.equal(vp.ox, vp.px / tileSize)
        assert.equal(vp.oy, vp.py / tileSize)
        assert.equal(vp.x2 - vp.x1, AREA_WIDTH)
        assert.equal(vp.y2 - vp.y1, AREA_HEIGHT)
        assert.equal(tileSize - vp.px + (AREA_WIDTH - 1) * tileSize + vp.px, AREA_WIDTH * tileSize)
        assert.equal(
          tileSize - vp.py + (AREA_HEIGHT - 1) * tileSize + vp.py,
          AREA_HEIGHT * tileSize,
        )
      }
    }
  })
})

describe('generateMapLayout', () => {
  it('keeps spawn passable, places all encounters, and preserves reachability across seeds', () => {
    const targets = [
      ...FIGURE_ENCOUNTERS,
      HUT_ENCOUNTER,
      { sprite: 'tree', x: SPAWN.x, y: SPAWN.y + 1, text: 'first tree' },
    ]

    for (let seed = 1; seed <= 50; seed++) {
      const cells = generateMapLayout(mulberry32(seed))
      assert.equal(cells.length, AREA_WIDTH * AREA_HEIGHT)

      const cellAt = (x: number, y: number) =>
        x >= 0 && x < AREA_WIDTH && y >= 0 && y < AREA_HEIGHT ? cells[y * AREA_WIDTH + x] : null

      const spawnCell = cellAt(SPAWN.x, SPAWN.y)
      assert.ok(spawnCell?.passable, `seed ${seed}: spawn must be passable`)
      assert.equal(spawnCell?.encounter, null)
      assert.equal(spawnCell?.cuttableTree, false)

      const firstTree = cellAt(SPAWN.x, SPAWN.y + 1)
      assert.equal(firstTree?.cuttableTree, true)
      assert.equal(firstTree?.passable, false)

      for (const cell of cells) {
        if (cell.encounter !== null || cell.cuttableTree) {
          assert.equal(cell.canopies.length, 0, 'tree canopy must not cover an entity')
        }
      }

      // BFS from spawn across passable tiles.
      const visited = new Set<number>([SPAWN.y * AREA_WIDTH + SPAWN.x])
      const queue: Array<[number, number]> = [[SPAWN.x, SPAWN.y]]
      while (queue.length > 0) {
        const current = queue.shift()
        if (!current) break
        const [cx, cy] = current
        for (const [dx, dy] of [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ]) {
          const nx = cx + dx
          const ny = cy + dy
          const next = cellAt(nx, ny)
          const index = ny * AREA_WIDTH + nx
          if (next?.passable && !visited.has(index)) {
            visited.add(index)
            queue.push([nx, ny])
          }
        }
      }

      for (const target of targets) {
        const adjacentReachable = [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ].some(([dx, dy]) => visited.has((target.y + dy) * AREA_WIDTH + (target.x + dx)))
        assert.ok(
          adjacentReachable,
          `seed ${seed}: target "${target.sprite}" at (${target.x}, ${target.y}) must be reachable`,
        )
      }
    }
  })
})

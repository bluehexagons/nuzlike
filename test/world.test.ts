import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  AREA_HEIGHT,
  AREA_WIDTH,
  clampCamera,
  computeCameraViewport,
  computeTileSize,
  FIGURE_SPAWNS,
  FIGURE_SPECIES_LIST,
  generateMapLayout,
  getRegionAt,
  isBridge,
  isWater,
  REGIONS,
  SPAWN,
  TOTAL_BERRY_BUSHES,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
  WORLD_PROPS,
  type CellLayout,
  type RegionId,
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

function bfsReachable(cells: readonly CellLayout[], allowCuttable: boolean): Set<number> {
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
      if (nx < 0 || nx >= AREA_WIDTH || ny < 0 || ny >= AREA_HEIGHT) continue
      const index = ny * AREA_WIDTH + nx
      if (visited.has(index)) continue
      const cell = cells[index]
      const walkable = cell.passable || (allowCuttable && cell.cuttableTree)
      if (walkable && cell.figureSpawn === null) {
        visited.add(index)
        queue.push([nx, ny])
      }
    }
  }
  return visited
}

function isAdjacentToVisited(visited: ReadonlySet<number>, x: number, y: number): boolean {
  return [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ].some(([dx, dy]) => {
    const nx = x + dx
    const ny = y + dy
    return (
      nx >= 0 && nx < AREA_WIDTH && ny >= 0 && ny < AREA_HEIGHT && visited.has(ny * AREA_WIDTH + nx)
    )
  })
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

describe('clampCamera', () => {
  it('clamps the camera cleanly near all map edges and stays exact in the interior', () => {
    const topLeft = clampCamera(0, 0.5, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, AREA_WIDTH, AREA_HEIGHT)
    assert.equal(topLeft.x, VIEWPORT_WIDTH / 2 - 1.5)
    assert.equal(topLeft.y, VIEWPORT_HEIGHT / 2 - 1)

    const bottomRight = clampCamera(
      AREA_WIDTH - 1,
      AREA_HEIGHT - 0.5,
      VIEWPORT_WIDTH,
      VIEWPORT_HEIGHT,
      AREA_WIDTH,
      AREA_HEIGHT,
    )
    assert.equal(bottomRight.x, AREA_WIDTH - VIEWPORT_WIDTH / 2 + 0.5)
    assert.equal(bottomRight.y, AREA_HEIGHT - VIEWPORT_HEIGHT / 2 + 1)

    const middle = clampCamera(24, 18.5, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, AREA_WIDTH, AREA_HEIGHT)
    assert.deepEqual(middle, { x: 24, y: 18.5 })
  })
})

describe('computeCameraViewport', () => {
  it('pixel-snaps offsets and covers the exact viewport width and height', () => {
    const samples = [
      { x: 9, y: 14.5 },
      { x: 15.3333, y: 12.8333 },
      { x: 22.999, y: 19.999 },
      { x: 9, y: 6 },
      { x: -1.25, y: -0.75 },
    ]
    for (const tileSize of [48, 52, 72, 96]) {
      for (const { x, y } of samples) {
        const vp = computeCameraViewport(x, y, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, tileSize)
        assert.ok(Number.isInteger(vp.px) && vp.px >= 0 && vp.px < tileSize)
        assert.ok(Number.isInteger(vp.py) && vp.py >= 0 && vp.py < tileSize)
        assert.equal(vp.ox, vp.px / tileSize)
        assert.equal(vp.oy, vp.py / tileSize)
        assert.equal(vp.x2 - vp.x1, VIEWPORT_WIDTH)
        assert.equal(vp.y2 - vp.y1, VIEWPORT_HEIGHT)
        assert.equal(
          tileSize - vp.px + (VIEWPORT_WIDTH - 1) * tileSize + vp.px,
          VIEWPORT_WIDTH * tileSize,
        )
        assert.equal(
          tileSize - vp.py + (VIEWPORT_HEIGHT - 1) * tileSize + vp.py,
          VIEWPORT_HEIGHT * tileSize,
        )
      }
    }
  })
})

describe('generateMapLayout', () => {
  it('builds all five regions with intact bridges, secret glade gating, and full reachability', () => {
    assert.ok(TOTAL_BERRY_BUSHES >= 5)
    assert.equal(Object.keys(REGIONS).length, 5)

    for (let seed = 1; seed <= 50; seed++) {
      const cells = generateMapLayout(mulberry32(seed))
      assert.equal(cells.length, AREA_WIDTH * AREA_HEIGHT)

      const cellAt = (x: number, y: number) => cells[y * AREA_WIDTH + x]

      // Spawn and starter tree invariants
      const spawnCell = cellAt(SPAWN.x, SPAWN.y)
      assert.equal(spawnCell.passable, true)
      assert.equal(spawnCell.prop, null)
      assert.equal(spawnCell.figureSpawn, null)
      assert.equal(spawnCell.cuttableTree, false)

      const firstTree = cellAt(SPAWN.x, SPAWN.y + 1)
      assert.equal(firstTree.cuttableTree, true)
      assert.equal(firstTree.passable, false)

      // Every bridge spans water cleanly and is passable; canopies never cover props/figures/rocks/water
      for (let y = 0; y < AREA_HEIGHT; y++) {
        for (let x = 0; x < AREA_WIDTH; x++) {
          const cell = cellAt(x, y)
          if (isBridge(x, y)) {
            assert.equal(isWater(x, y), true)
            assert.equal(cell.ground, 'bridge')
            assert.equal(cell.passable, true)
          }
          if (
            cell.prop !== null ||
            cell.figureSpawn !== null ||
            cell.cuttableTree ||
            cell.rock ||
            cell.ground === 'water' ||
            cell.ground === 'bridge'
          ) {
            assert.equal(cell.canopies.length, 0, `seed ${seed}: unexpected canopy at (${x},${y})`)
          }
        }
      }

      // Open-trail reachability (before cutting any sapling):
      // all 5 regions and all 5 Figure species are reachable, while the secret glade remains gated.
      const openVisited = bfsReachable(cells, false)
      assert.equal(
        openVisited.has(2 * AREA_WIDTH + 5),
        false,
        `seed ${seed}: secret glade should require cutting sapling at (7,5)`,
      )

      const reachedRegions = new Set<RegionId>()
      for (const index of openVisited) {
        const rx = index % AREA_WIDTH
        const ry = Math.floor(index / AREA_WIDTH)
        reachedRegions.add(getRegionAt(rx, ry))
      }
      assert.equal(reachedRegions.size, 5, `seed ${seed}: all 5 regions must be reachable`)

      for (const species of FIGURE_SPECIES_LIST) {
        const reachableSpecies = FIGURE_SPAWNS.some(
          (f) => f.species === species && isAdjacentToVisited(openVisited, f.x, f.y),
        )
        assert.ok(
          reachableSpecies,
          `seed ${seed}: at least one ${species} must be reachable without cutting`,
        )
      }

      // Full reachability (after cutting saplings):
      // every Figure spawn and every World Prop (including secret glade) must be reachable.
      const fullVisited = bfsReachable(cells, true)
      for (const figure of FIGURE_SPAWNS) {
        assert.ok(
          isAdjacentToVisited(fullVisited, figure.x, figure.y),
          `seed ${seed}: figure ${figure.id} at (${figure.x},${figure.y}) must be reachable`,
        )
      }
      for (const prop of WORLD_PROPS) {
        assert.ok(
          isAdjacentToVisited(fullVisited, prop.x, prop.y),
          `seed ${seed}: prop ${prop.kind} at (${prop.x},${prop.y}) must be reachable`,
        )
      }
    }
  })
})

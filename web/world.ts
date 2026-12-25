export const AREA_WIDTH = 21
export const AREA_HEIGHT = 14
export const SPAWN = { x: 5, y: 5 } as const

export interface EncounterSpec {
  sprite: string
  x: number
  y: number
  text: string
}

export const FIGURE_ENCOUNTERS: readonly EncounterSpec[] = [
  {
    sprite: 'budmole',
    x: 3,
    y: 6,
    text: 'A Budmole pokes its leaf-shaped ears out of the soil.',
  },
  {
    sprite: 'mothwisp',
    x: 8,
    y: 4,
    text: 'The Mothwisp rests with its wings folded. They twitch as you approach.',
  },
  {
    sprite: 'fernlet',
    x: 13,
    y: 4,
    text: 'A Fernlet unfurls its leaves in a sunny patch.',
  },
  {
    sprite: 'cinderkit',
    x: 17,
    y: 6,
    text: 'A Cinderkit is warming a patch of ground. It watches you without getting up.',
  },
  {
    sprite: 'rillfin',
    x: 10,
    y: 9,
    text: 'A Rillfin flicks its tail. Flecks of light catch on its scales.',
  },
]

export const HUT_ENCOUNTER: EncounterSpec = {
  sprite: 'hut',
  x: 11,
  y: 6,
  text: 'A trail hut. Its window is warm, but no one answers the door.',
}

export type GroundKind = 'clearing' | 'rough' | 'grass'
export type TreeKind = 'oak' | 'fen'

export interface CellLayout {
  ground: GroundKind
  encounter: EncounterSpec | null
  plant: boolean
  treeRoots: TreeKind | null
  canopies: TreeKind[]
  cuttableTree: boolean
  passable: boolean
}

export interface CameraViewport {
  x1: number
  x2: number
  y1: number
  y2: number
  px: number
  py: number
  ox: number
  oy: number
}

export function computeTileSize(devicePixelRatio: number): number {
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const clampedDpr = Math.min(Math.max(safeDpr, 1), 2)
  // Round to an even pixel count so the permanent 0.5-tile camera offset stays pixel-aligned.
  return Math.max(48, Math.round((48 * clampedDpr) / 2) * 2)
}

export function computeCameraViewport(
  cameraX: number,
  cameraY: number,
  cameraWidth: number,
  cameraHeight: number,
  tileSize: number,
): CameraViewport {
  const leftEdge = cameraX - cameraWidth / 2 + 0.5
  const topEdge = cameraY - cameraHeight / 2
  const leftPixels = Math.round(leftEdge * tileSize)
  const topPixels = Math.round(topEdge * tileSize)
  const x1 = Math.floor(leftPixels / tileSize)
  const y1 = Math.floor(topPixels / tileSize)
  const px = leftPixels - x1 * tileSize
  const py = topPixels - y1 * tileSize
  return {
    x1,
    x2: x1 + cameraWidth,
    y1,
    y2: y1 + cameraHeight,
    px,
    py,
    ox: px / tileSize,
    oy: py / tileSize,
  }
}

export function isOnTrail(x: number, y: number): boolean {
  return (
    (y === 5 && x >= 2 && x <= 18) ||
    (x === 6 && y >= 5 && y <= 10) ||
    (y === 10 && x >= 6 && x <= 12)
  )
}

export function generateMapLayout(rng: () => number = Math.random): CellLayout[] {
  const encounters = new Map<number, EncounterSpec>()
  for (const encounter of [...FIGURE_ENCOUNTERS, HUT_ENCOUNTER]) {
    encounters.set(encounter.y * AREA_WIDTH + encounter.x, encounter)
  }

  const cells: CellLayout[] = []
  for (let y = 0; y < AREA_HEIGHT; y++) {
    for (let x = 0; x < AREA_WIDTH; x++) {
      const terrain = rng()
      const encounter = encounters.get(y * AREA_WIDTH + x) ?? null
      const onTrail = isOnTrail(x, y)
      const firstTree = x === SPAWN.x && y === SPAWN.y + 1
      const ground: GroundKind = terrain < 0.4 ? 'clearing' : terrain < 0.46 ? 'rough' : 'grass'
      const cell: CellLayout = {
        ground,
        encounter,
        plant: false,
        treeRoots: null,
        canopies: [],
        cuttableTree: false,
        passable: true,
      }

      if (encounter) {
        cell.passable = false
      } else if (firstTree) {
        cell.cuttableTree = true
        cell.passable = false
      } else {
        if (!onTrail && terrain >= 0.46 && terrain < 0.514) {
          cell.plant = true
        }
        const north = y > 0 ? cells[(y - 1) * AREA_WIDTH + x] : null
        const northHasEntity = north !== null && (north.encounter !== null || north.cuttableTree)
        if (!onTrail && north && !northHasEntity && terrain >= 0.514 && terrain < 0.60634) {
          const tree: TreeKind = terrain < 0.5626 ? 'oak' : 'fen'
          north.canopies.push(tree)
          cell.treeRoots = tree
          cell.passable = false
        }
        if (!onTrail && cell.passable && rng() < 0.08) {
          cell.cuttableTree = true
          cell.passable = false
        }
      }

      cells.push(cell)
    }
  }

  return cells
}

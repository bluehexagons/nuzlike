export const AREA_WIDTH = 54
export const AREA_HEIGHT = 36
export const VIEWPORT_WIDTH = 21
export const VIEWPORT_HEIGHT = 14
export const SPAWN = { x: 9, y: 14 } as const

export type RegionId = 'clearing' | 'oak_woods' | 'fen' | 'ridge' | 'meadow'

export interface RegionInfo {
  id: RegionId
  name: string
  subtitle: string
}

export const REGIONS: Record<RegionId, RegionInfo> = {
  clearing: {
    id: 'clearing',
    name: "Rowan's Clearing",
    subtitle: 'Sunlit crossroads by the trail hut',
  },
  oak_woods: {
    id: 'oak_woods',
    name: 'Mossy Oak Woods',
    subtitle: 'Tall canopies and quiet glades',
  },
  fen: {
    id: 'fen',
    name: 'Whispering Fen',
    subtitle: 'Reedy banks along the shimmering pond',
  },
  ridge: {
    id: 'ridge',
    name: 'Sunstone Ridge',
    subtitle: 'Warm granite ledges above the brook',
  },
  meadow: {
    id: 'meadow',
    name: 'Ember Meadow',
    subtitle: 'Wildflower glades and the east camp',
  },
}

export type FigureSpecies = 'budmole' | 'mothwisp' | 'fernlet' | 'cinderkit' | 'rillfin'

export const FIGURE_SPECIES_NAMES: Record<FigureSpecies, string> = {
  budmole: 'Budmole',
  mothwisp: 'Mothwisp',
  fernlet: 'Fernlet',
  cinderkit: 'Cinderkit',
  rillfin: 'Rillfin',
}

export const FIGURE_SPECIES_LIST: readonly FigureSpecies[] = [
  'budmole',
  'mothwisp',
  'fernlet',
  'cinderkit',
  'rillfin',
]

export interface FigureSpawnSpec {
  id: string
  species: FigureSpecies
  x: number
  y: number
  text: string
  journalNote: string
  wanderRadius: number
}

export const FIGURE_SPAWNS: readonly FigureSpawnSpec[] = [
  {
    id: 'budmole-clearing',
    species: 'budmole',
    x: 6,
    y: 16,
    text: 'A Budmole pokes its leaf-shaped ears out of the soil.',
    journalNote:
      'Field note added: Budmole — burrows in loose clearing loam and listens with leafy ears.',
    wanderRadius: 1,
  },
  {
    id: 'budmole-glade',
    species: 'budmole',
    x: 5,
    y: 2,
    text: 'A shy Budmole is curled up in a hollow of soft loam, undisturbed by the trail.',
    journalNote:
      'Field note added: Budmole — seeks out quiet, sheltered hollows beyond the beaten path.',
    wanderRadius: 1,
  },
  {
    id: 'fernlet-clearing',
    species: 'fernlet',
    x: 19,
    y: 12,
    text: 'A Fernlet unfurls its leaves in a sunny patch.',
    journalNote:
      'Field note added: Fernlet — follows pockets of sunlight across open woodland trails.',
    wanderRadius: 2,
  },
  {
    id: 'fernlet-meadow',
    species: 'fernlet',
    x: 34,
    y: 20,
    text: 'A Fernlet sways happily in time with the meadow wildflowers.',
    journalNote:
      'Field note added: Fernlet — thrives in warm wildflower clearings east of the brook.',
    wanderRadius: 2,
  },
  {
    id: 'mothwisp-woods',
    species: 'mothwisp',
    x: 17,
    y: 4,
    text: 'The Mothwisp rests with its wings folded. They twitch as you approach.',
    journalNote:
      'Field note added: Mothwisp — perches beneath tall oak canopies and drifts between clearings.',
    wanderRadius: 2,
  },
  {
    id: 'mothwisp-ridge',
    species: 'mothwisp',
    x: 48,
    y: 10,
    text: 'A Mothwisp hovers in the warm updraft along the rocky rim.',
    journalNote: 'Field note added: Mothwisp — rides warm afternoon currents above the ridge.',
    wanderRadius: 1,
  },
  {
    id: 'rillfin-west',
    species: 'rillfin',
    x: 18,
    y: 23,
    text: 'A Rillfin flicks its tail beside the pond. Flecks of light catch on its scales.',
    journalNote: 'Field note added: Rillfin — gathers where cool brook currents slow into the fen.',
    wanderRadius: 1,
  },
  {
    id: 'rillfin-south',
    species: 'rillfin',
    x: 21,
    y: 27,
    text: 'A Rillfin skims along the damp reeds, sending pale ripples across the fen.',
    journalNote: 'Field note added: Rillfin — skips along shallow reed beds near the fen pond.',
    wanderRadius: 1,
  },
  {
    id: 'cinderkit-ridge',
    species: 'cinderkit',
    x: 36,
    y: 4,
    text: 'A Cinderkit is warming a patch of stone. It watches you without getting up.',
    journalNote: 'Field note added: Cinderkit — basks on sunlit granite ledges and never rushes.',
    wanderRadius: 2,
  },
  {
    id: 'cinderkit-camp',
    species: 'cinderkit',
    x: 41,
    y: 26,
    text: 'A Cinderkit naps happily beside the campfire, its tail twitching with the embers.',
    journalNote: 'Field note added: Cinderkit — drawn to warm hearths and glowing coals.',
    wanderRadius: 1,
  },
]

export type PropKind = 'hut' | 'signpost' | 'cairn' | 'campfire' | 'berry_bush'

export interface PropSpec {
  kind: PropKind
  x: number
  y: number
  text: string
}

export const WORLD_PROPS: readonly PropSpec[] = [
  // Rowan's Clearing
  {
    kind: 'signpost',
    x: 11,
    y: 13,
    text: "Rowan's Clearing.\nNorth: Mossy Oak Woods. South: Whispering Fen. East: Central Bridge to Ember Meadow.",
  },
  {
    kind: 'hut',
    x: 16,
    y: 13,
    text: 'A trail hut. Its window is warm, but no one answers the door.',
  },
  {
    kind: 'berry_bush',
    x: 14,
    y: 16,
    text: 'A wild sunberry bush heavy with ripe golden fruit.\nDo you want to pick a handful of berries?',
  },
  // Mossy Oak Woods
  {
    kind: 'signpost',
    x: 11,
    y: 7,
    text: 'Mossy Oak Woods.\nEast across the upper bridge lies Sunstone Ridge. A small sapling guards a quiet glade to the northwest.',
  },
  {
    kind: 'cairn',
    x: 3,
    y: 2,
    text: 'A mossy cairn of balanced river stones hidden in the secret glade. Someone left a folded leaf at its base.',
  },
  {
    kind: 'berry_bush',
    x: 21,
    y: 8,
    text: 'A shaded woodland berry bush tucked beneath the oaks.\nDo you want to pick a handful of berries?',
  },
  {
    kind: 'berry_bush',
    x: 7,
    y: 2,
    text: 'A sheltered berry bush thriving in the secret glade.\nDo you want to pick a handful of berries?',
  },
  // Whispering Fen
  {
    kind: 'signpost',
    x: 5,
    y: 24,
    text: 'Whispering Fen.\nEast to the pond shore. Follow the south path to reach the fen bridge.',
  },
  {
    kind: 'hut',
    x: 11,
    y: 27,
    text: "An angler's cabin overlooking the fen. Damp boots are set out to dry beside the step.",
  },
  {
    kind: 'berry_bush',
    x: 10,
    y: 31,
    text: 'A damp fen-berry bush glistening with cool dew.\nDo you want to pick a handful of berries?',
  },
  // Sunstone Ridge
  {
    kind: 'signpost',
    x: 30,
    y: 7,
    text: 'Sunstone Ridge.\nNorth to the summit cairn. Follow the ridge road south toward Ember Meadow.',
  },
  {
    kind: 'cairn',
    x: 39,
    y: 2,
    text: 'A weathered summit cairn. From this ridge you can trace the whole brook down into the fen.',
  },
  {
    kind: 'berry_bush',
    x: 47,
    y: 4,
    text: 'A sun-warmed bramble dotted with sweet amber berries.\nDo you want to pick a handful of berries?',
  },
  // Ember Meadow
  {
    kind: 'signpost',
    x: 37,
    y: 15,
    text: "Ember Meadow.\nSouth to the explorer camp and the fen footbridge. West across the bridge to Rowan's Clearing.",
  },
  {
    kind: 'hut',
    x: 44,
    y: 24,
    text: "An explorer's outpost. A kettle hums softly on the hearth inside.",
  },
  {
    kind: 'campfire',
    x: 42,
    y: 25,
    text: 'A ring of stones holds a lively campfire. Warm sparks drift lazily into the meadow breeze.',
  },
  {
    kind: 'berry_bush',
    x: 48,
    y: 29,
    text: 'A thriving meadow bush bursting with warm berries.\nDo you want to pick a handful of berries?',
  },
]

export const TOTAL_BERRY_BUSHES = WORLD_PROPS.filter((prop) => prop.kind === 'berry_bush').length

export type GroundKind = 'clearing' | 'rough' | 'grass' | 'forest' | 'trail' | 'water' | 'bridge'
export type TreeKind = 'oak' | 'fen'

export interface CellLayout {
  ground: GroundKind
  region: RegionId
  prop: PropSpec | null
  figureSpawn: FigureSpawnSpec | null
  plant: boolean
  wildflowers: boolean
  rock: boolean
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

export function clampCamera(
  targetX: number,
  targetY: number,
  cameraWidth: number,
  cameraHeight: number,
  areaWidth: number,
  areaHeight: number,
): { x: number; y: number } {
  // Allow at most one perimeter rock tile around the map edges when the area exceeds the viewport.
  const minX = cameraWidth / 2 - 1.5
  const maxX = areaWidth - cameraWidth / 2 + 0.5
  const minY = cameraHeight / 2 - 1
  const maxY = areaHeight - cameraHeight / 2 + 1
  const x = minX <= maxX ? Math.min(Math.max(targetX, minX), maxX) : (areaWidth - 1) / 2
  const y = minY <= maxY ? Math.min(Math.max(targetY, minY), maxY) : areaHeight / 2
  return { x, y }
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

export function getWaterSpan(y: number): [number, number] | null {
  if (y < 0 || y >= AREA_HEIGHT) return null
  if (y <= 4) return [27, 28]
  if (y <= 17) return [26, 27]
  if (y <= 19) return [25, 27]
  if (y === 20) return [23, 26]
  if (y === 21) return [20, 26]
  if (y <= 24) return [19, 25]
  if (y === 25) return [20, 25]
  if (y === 26) return [21, 25]
  if (y === 27) return [23, 25]
  if (y <= 30) return [24, 25]
  return [23, 24]
}

export function isWater(x: number, y: number): boolean {
  const span = getWaterSpan(y)
  return span !== null && x >= span[0] && x <= span[1]
}

export function isBridge(x: number, y: number): boolean {
  return (
    (y === 6 && x >= 26 && x <= 27) ||
    (y === 14 && x >= 26 && x <= 27) ||
    (y === 29 && x >= 24 && x <= 25)
  )
}

export function isOnTrail(x: number, y: number): boolean {
  if (isBridge(x, y)) return true
  if (isWater(x, y)) return false
  return (
    // Main West-East road through Rowan's Clearing and Ember Meadow
    (y === 14 && x >= 4 && x <= 46) ||
    // North road through Mossy Oak Woods into Sunstone Ridge
    (x === 12 && y >= 6 && y <= 14) ||
    (y === 6 && x >= 6 && x <= 45) ||
    // Secret glade entrance path (gated by cuttable sapling at 7, 5)
    (x === 7 && y >= 3 && y <= 6) ||
    // Sunstone Ridge summit spur and east descent
    (x === 39 && y >= 3 && y <= 6) ||
    (x === 45 && y >= 6 && y <= 14) ||
    // Whispering Fen western road, pond approach, and southern bridge road
    (x === 4 && y >= 14 && y <= 29) ||
    (y === 23 && x >= 4 && x <= 17) ||
    (y === 29 && x >= 4 && x <= 44) ||
    // Direct south shortcut from spawn (gated by firstTree at 9, 15)
    (x === 9 && y >= 15 && y <= 23) ||
    // Ember Meadow camp loop
    (x === 38 && y >= 14 && y <= 29) ||
    (x === 44 && y >= 25 && y <= 29)
  )
}

export function getRegionAt(x: number, y: number): RegionId {
  const span = getWaterSpan(y)
  const eastOfBrook = span !== null ? x > span[1] : x >= 27
  if (eastOfBrook) {
    return y <= 12 ? 'ridge' : 'meadow'
  }
  if (y <= 10) return 'oak_woods'
  if (y >= 20) return 'fen'
  return 'clearing'
}

function isFixedRock(x: number, y: number): boolean {
  // Natural rocky hollow enclosing the northwest secret glade (entrance at x=7, y=5)
  if (y === 0 && x >= 0 && x <= 9) return true
  if (x === 0 && y >= 0 && y <= 4) return true
  if (x === 1 && y >= 0 && y <= 5) return true
  if (x === 9 && y >= 0 && y <= 4) return true
  if (y === 1 && (x === 2 || x === 8)) return true
  if (y === 4 && (x === 2 || x === 3 || x === 8)) return true
  if (y === 5 && x >= 2 && x <= 8 && x !== 7) return true
  // Sunstone Ridge granite outcrops
  if (y === 1 && ((x >= 31 && x <= 37) || (x >= 41 && x <= 50))) return true
  if (y === 2 && ((x >= 31 && x <= 33) || (x >= 46 && x <= 50))) return true
  if ((x === 32 || x === 33) && y === 9) return true
  if (x === 33 && y === 10) return true
  if ((x === 49 || x === 50) && (y === 7 || y === 8)) return true
  if (x === 43 && y === 10) return true
  return false
}

function isFixedCuttableTree(x: number, y: number): boolean {
  return (
    // Iconic starter cuttable tree directly south of spawn
    (x === SPAWN.x && y === SPAWN.y + 1) ||
    // Sapling guarding the northwest secret glade
    (x === 7 && y === 5) ||
    // Sapling guarding the southern fen bridge shortcut
    (x === 23 && y === 29)
  )
}

function isReservedHabitatClearance(x: number, y: number): boolean {
  // Keep open space around spawn, secret glade interior, campfire, and Figure anchors
  if (Math.abs(x - SPAWN.x) <= 1 && Math.abs(y - SPAWN.y) <= 1) return true
  if (x >= 2 && x <= 8 && y >= 1 && y <= 4) return true
  if (Math.abs(x - 42) <= 2 && Math.abs(y - 25) <= 2) return true
  for (const figure of FIGURE_SPAWNS) {
    if (
      Math.abs(x - figure.x) <= figure.wanderRadius &&
      Math.abs(y - figure.y) <= figure.wanderRadius
    ) {
      return true
    }
  }
  for (const prop of WORLD_PROPS) {
    if (Math.abs(x - prop.x) <= 1 && Math.abs(y - prop.y) <= 1) {
      return true
    }
  }
  return false
}

function chooseGround(region: RegionId, terrain: number): GroundKind {
  switch (region) {
    case 'clearing':
      return terrain < 0.45 ? 'clearing' : terrain < 0.52 ? 'rough' : 'grass'
    case 'oak_woods':
      return terrain < 0.2
        ? 'clearing'
        : terrain < 0.48
          ? 'forest'
          : terrain < 0.56
            ? 'rough'
            : 'grass'
    case 'fen':
      return terrain < 0.48 ? 'forest' : terrain < 0.72 ? 'rough' : 'grass'
    case 'ridge':
      return terrain < 0.58 ? 'rough' : terrain < 0.8 ? 'clearing' : 'grass'
    case 'meadow':
      return terrain < 0.5 ? 'clearing' : terrain < 0.56 ? 'rough' : 'grass'
  }
}

export function generateMapLayout(rng: () => number = Math.random): CellLayout[] {
  const propsByIndex = new Map<number, PropSpec>()
  for (const prop of WORLD_PROPS) {
    propsByIndex.set(prop.y * AREA_WIDTH + prop.x, prop)
  }

  const figuresByIndex = new Map<number, FigureSpawnSpec>()
  for (const figure of FIGURE_SPAWNS) {
    figuresByIndex.set(figure.y * AREA_WIDTH + figure.x, figure)
  }

  const cells: CellLayout[] = []
  for (let y = 0; y < AREA_HEIGHT; y++) {
    for (let x = 0; x < AREA_WIDTH; x++) {
      const terrain = rng()
      const detail = rng()
      const index = y * AREA_WIDTH + x
      const region = getRegionAt(x, y)
      const prop = propsByIndex.get(index) ?? null
      const figureSpawn = figuresByIndex.get(index) ?? null
      const bridge = isBridge(x, y)
      const water = !bridge && isWater(x, y)
      const trail = !water && isOnTrail(x, y)
      const fixedCuttable = isFixedCuttableTree(x, y)
      const fixedRock = !trail && !water && !prop && !figureSpawn && isFixedRock(x, y)
      const clearance = isReservedHabitatClearance(x, y)

      const ground: GroundKind = bridge
        ? 'bridge'
        : water
          ? 'water'
          : trail
            ? 'trail'
            : chooseGround(region, terrain)

      const cell: CellLayout = {
        ground,
        region,
        prop,
        figureSpawn,
        plant: false,
        wildflowers: false,
        rock: false,
        treeRoots: null,
        canopies: [],
        cuttableTree: false,
        passable: !water,
      }

      if (water) {
        cell.passable = false
      } else if (prop) {
        cell.passable = false
      } else if (fixedCuttable) {
        cell.cuttableTree = true
        cell.passable = false
      } else if (fixedRock) {
        cell.rock = true
        cell.passable = false
      } else if (!trail && !figureSpawn) {
        // Decorative passable ground flora
        if (region === 'meadow' && detail < 0.22) {
          cell.wildflowers = true
        } else if ((region === 'clearing' || (x <= 8 && y <= 4)) && detail < 0.08) {
          cell.wildflowers = true
        } else if (!clearance && terrain >= 0.46 && terrain < 0.54) {
          cell.plant = true
        }

        // Impassable natural obstacles outside reserved clearances and trails
        if (!clearance) {
          const north = y > 0 ? cells[(y - 1) * AREA_WIDTH + x] : null
          const northBlockedForCanopy =
            north === null ||
            north.prop !== null ||
            north.figureSpawn !== null ||
            north.cuttableTree ||
            north.rock ||
            north.ground === 'water' ||
            north.ground === 'bridge'

          const treeChance =
            region === 'oak_woods'
              ? 0.22
              : region === 'fen'
                ? 0.16
                : region === 'ridge'
                  ? 0.05
                  : 0.11

          if (region === 'ridge' && detail > 0.86) {
            cell.rock = true
            cell.passable = false
          } else if (!northBlockedForCanopy && detail > 1 - treeChance) {
            const tree: TreeKind =
              region === 'fen'
                ? terrain < 0.82
                  ? 'fen'
                  : 'oak'
                : region === 'oak_woods'
                  ? terrain < 0.82
                    ? 'oak'
                    : 'fen'
                  : terrain < 0.6
                    ? 'oak'
                    : 'fen'
            north.canopies.push(tree)
            cell.treeRoots = tree
            cell.passable = false
          } else if (cell.passable && detail > 0.78 && detail <= 0.83) {
            cell.cuttableTree = true
            cell.passable = false
          }
        }
      }

      cells.push(cell)
    }
  }

  return cells
}

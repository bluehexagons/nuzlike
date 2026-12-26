import { isMuted, playSfx, setMuted, unlockAudio } from './audio.ts'
import { computeChoiceBoxLayout, computeDialogLayout, wrapDialogText } from './dialog.ts'
import {
  cloneSprite,
  isAnimated,
  mergeSpriteTimeline,
  soonestTick,
  Sprite,
  type Frame,
} from './sprite.ts'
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
  isOnTrail,
  REGIONS,
  SPAWN,
  TOTAL_BERRY_BUSHES,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
  type CellLayout,
  type FigureSpawnSpec,
  type FigureSpecies,
  type RegionId,
} from './world.ts'

const tileSize = computeTileSize(globalThis.devicePixelRatio ?? 1)
const tickTime = 1000 / 60

function map<T>(entries: Record<string, T>) {
  return new Map(Object.entries(entries))
}

function required<T>(value: T | null | undefined, description: string): T {
  if (value == null) {
    throw new Error(`Missing ${description}`)
  }
  return value
}

const artUrls = {
  grass: new URL('./art/grass.svg', import.meta.url),
  forest: new URL('./art/forest_floor.svg', import.meta.url),
  trail: new URL('./art/trail.svg', import.meta.url),
  water: new URL('./art/water_motion.svg', import.meta.url),
  bridge: new URL('./art/bridge.svg', import.meta.url),
  rock: new URL('./art/heights_rock.svg', import.meta.url),
  oak: new URL('./art/oak_tree.svg', import.meta.url),
  fen: new URL('./art/fen_tree.svg', import.meta.url),
  rowan: new URL('./art/rowan_motion.svg', import.meta.url),
  hut: new URL('./art/hut.svg', import.meta.url),
  signpost: new URL('./art/signpost.svg', import.meta.url),
  cairn: new URL('./art/cairn.svg', import.meta.url),
  berryBush: new URL('./art/berry_bush.svg', import.meta.url),
  wildflowers: new URL('./art/wildflowers.svg', import.meta.url),
  campfire: new URL('./art/campfire_motion.svg', import.meta.url),
}

const figureArtUrls: Record<FigureSpecies, URL> = {
  budmole: new URL('./art/forest_budmole_motion.svg', import.meta.url),
  mothwisp: new URL('./art/forest_mothwisp_motion.svg', import.meta.url),
  fernlet: new URL('./art/starter_fernlet_motion.svg', import.meta.url),
  cinderkit: new URL('./art/starter_cinderkit_motion.svg', import.meta.url),
  rillfin: new URL('./art/forest_rillfin_motion.svg', import.meta.url),
}

async function loadArt(url: URL) {
  const image = new Image()
  image.src = url.href
  try {
    await image.decode()
  } catch (cause) {
    throw new Error(`Could not load artwork from ${url.pathname}`, { cause })
  }
  if (image.naturalWidth <= 0 || image.naturalHeight <= 0) {
    throw new Error(`Artwork from ${url.pathname} has invalid dimensions`)
  }
  // Rasterize at the asset's pixel grid before scaling or cutting sheet frames.
  const source = document.createElement('canvas')
  source.width = image.naturalWidth
  source.height = image.naturalHeight
  required(source.getContext('2d'), 'artwork canvas context').drawImage(image, 0, 0)
  return source
}

const spriteTemplates = new Map<string, Sprite>()

function makeSprite(name: string, start: number): Sprite {
  const template = required(spriteTemplates.get(name), `sprite "${name}"`)
  return cloneSprite(template, start)
}

function drawArt(
  source: HTMLCanvasElement,
  {
    x = 0,
    y = 0,
    width = source.width,
    height = source.height,
    offsetY = 0,
    scale = 1,
    heightScale = 1,
    flip = false,
  } = {},
) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = tileSize
  const ctx = required(canvas.getContext('2d'), 'sprite canvas context')
  const pixelScale = (tileSize * scale) / Math.max(width, height)
  const drawWidth = Math.round(width * pixelScale)
  const drawHeight = Math.round(height * pixelScale * heightScale)
  ctx.imageSmoothingEnabled = false
  if (flip) {
    ctx.translate(tileSize, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(
    source,
    x,
    y,
    width,
    height,
    Math.floor((tileSize - drawWidth) / 2),
    Math.round((tileSize - drawHeight) / 2 + tileSize * offsetY),
    drawWidth,
    drawHeight,
  )
  return canvas
}

function registerSprite(name: string, image: HTMLCanvasElement, frames?: Frame[]) {
  const sprite = new Sprite(name)
  sprite.image = image
  if (frames) {
    sprite.frames = frames
    sprite.animated = true
    sprite.init()
  }
  spriteTemplates.set(name, sprite)
}

async function loadSprites() {
  const [
    grass,
    forest,
    trail,
    water,
    bridge,
    rock,
    oak,
    fen,
    rowan,
    hut,
    signpost,
    cairn,
    berryBush,
    wildflowers,
    campfire,
    figureSheets,
  ] = await Promise.all([
    loadArt(artUrls.grass),
    loadArt(artUrls.forest),
    loadArt(artUrls.trail),
    loadArt(artUrls.water),
    loadArt(artUrls.bridge),
    loadArt(artUrls.rock),
    loadArt(artUrls.oak),
    loadArt(artUrls.fen),
    loadArt(artUrls.rowan),
    loadArt(artUrls.hut),
    loadArt(artUrls.signpost),
    loadArt(artUrls.cairn),
    loadArt(artUrls.berryBush),
    loadArt(artUrls.wildflowers),
    loadArt(artUrls.campfire),
    Promise.all(FIGURE_SPECIES_LIST.map((species) => loadArt(figureArtUrls[species]))),
  ])

  const clearing = drawArt(grass, { width: 1, height: 1 })
  const rough = drawArt(forest)
  const roughContext = required(rough.getContext('2d'), 'rough ground canvas context')
  const roughPixels = roughContext.getImageData(0, 0, tileSize, tileSize)
  const forestBase = roughPixels.data.slice(0, 4)
  const clearingContext = required(clearing.getContext('2d'), 'clearing canvas context')
  const clearingBase = clearingContext.getImageData(0, 0, 1, 1).data
  // Keep the forest fleck pattern and let the clearing color continue beneath it.
  for (let offset = 0; offset < roughPixels.data.length; offset += 4) {
    const isBackground =
      roughPixels.data[offset] === forestBase[0] &&
      roughPixels.data[offset + 1] === forestBase[1] &&
      roughPixels.data[offset + 2] === forestBase[2] &&
      roughPixels.data[offset + 3] === forestBase[3]
    roughPixels.data.set(isBackground ? clearingBase : forestBase, offset)
  }
  roughContext.putImageData(roughPixels, 0, 0)

  registerSprite('clearing', clearing)
  registerSprite('rough', rough)
  registerSprite('grass', drawArt(grass))
  registerSprite('forest', drawArt(forest))
  registerSprite('trail', drawArt(trail))
  registerSprite('bridge', drawArt(bridge))

  const waterFrames = [0, 1].map((column) => ({
    image: drawArt(water, { x: column * 32, width: 32 }),
    duration: 550,
  }))
  registerSprite('water', waterFrames[0].image, waterFrames)

  const wildflowerFrames = [0, 1].map((column) => ({
    image: drawArt(wildflowers, { x: column * 32, width: 32 }),
    duration: 780,
  }))
  registerSprite('wildflowers', wildflowerFrames[0].image, wildflowerFrames)

  const campfireFrames = [0, 1].map((column) => ({
    image: drawArt(campfire, { x: column * 32, width: 32, scale: 0.9, offsetY: 0.06 }),
    duration: 220,
  }))
  registerSprite('campfire', campfireFrames[0].image, campfireFrames)

  registerSprite('plant', drawArt(oak, { height: 32, scale: 0.34, offsetY: 0.22 }))
  registerSprite('rock', drawArt(rock, { scale: 0.95 }))
  registerSprite('tree', drawArt(oak, { scale: 0.67, offsetY: 0.12 }))
  registerSprite('hut', drawArt(hut))
  registerSprite('signpost', drawArt(signpost, { scale: 0.88, offsetY: 0.06 }))
  registerSprite('cairn', drawArt(cairn, { scale: 0.88, offsetY: 0.06 }))
  registerSprite('berry_bush', drawArt(berryBush, { x: 0, width: 32, scale: 0.88, offsetY: 0.06 }))
  registerSprite(
    'berry_bush_picked',
    drawArt(berryBush, { x: 32, width: 32, scale: 0.88, offsetY: 0.06 }),
  )

  for (const [name, source] of [
    ['oak', oak],
    ['fen', fen],
  ] as const) {
    // Place the crown above the blocking roots so the player can walk behind it.
    registerSprite(
      `${name}_canopy`,
      drawArt(source, { height: 32, heightScale: 1.5, offsetY: 0.125 }),
    )
    registerSprite(
      `${name}_roots`,
      drawArt(source, { y: 32, height: 32, heightScale: 1.5, offsetY: -0.125 }),
    )
  }

  const directions = [
    { name: 'down', row: 0, flip: false },
    { name: 'right', row: 1, flip: false },
    { name: 'left', row: 1, flip: true },
    { name: 'up', row: 2, flip: false },
  ]
  for (const { name, row, flip } of directions) {
    const poses = [0, 1, 2].map((column) =>
      drawArt(rowan, { x: column * 24, y: row * 32, width: 24, height: 32, flip }),
    )
    const walk = [
      { image: poses[0], duration: 60 },
      { image: poses[1], duration: 165 },
      { image: poses[0], duration: 60 },
      { image: poses[2], duration: 165 },
    ]
    const jog = [
      { image: poses[0], duration: 40 },
      { image: poses[1], duration: 105 },
      { image: poses[0], duration: 40 },
      { image: poses[2], duration: 105 },
    ]
    registerSprite(`rowan_${name}`, poses[0])
    registerSprite(`rowan_w_${name}`, poses[0], walk)
    registerSprite(`rowan_r_${name}`, poses[0], jog)
  }

  for (const [index, species] of FIGURE_SPECIES_LIST.entries()) {
    const sheet = figureSheets[index]
    for (const flip of [false, true]) {
      const suffix = flip ? '_flip' : ''
      const poses = [0, 1, 2, 3].map((column) =>
        drawArt(sheet, { x: column * 32, width: 32, scale: 0.84, offsetY: 0.08, flip }),
      )
      const idleFrames = [
        { image: poses[0], duration: 760 + index * 120 },
        { image: poses[1], duration: 220 },
      ]
      const walkFrames = [
        { image: poses[0], duration: 75 },
        { image: poses[2], duration: 185 },
        { image: poses[0], duration: 75 },
        { image: poses[3], duration: 185 },
      ]
      registerSprite(`${species}_idle${suffix}`, poses[0], idleFrames)
      registerSprite(`${species}_walk${suffix}`, poses[0], walkFrames)
    }
  }
}

function drawSprite(t: number, ctx: CanvasRenderingContext2D, sprites: readonly Sprite[]) {
  for (const sprite of sprites) {
    if (sprite.animated) {
      sprite.animate(t)
    }
    ctx.drawImage(sprite.image, 0, 0, 1, 1)
  }
}

const bgSyncTime = 0
const bgCache = new Map<string, HTMLCanvasElement>()
function getBG(bg: readonly Sprite[]): HTMLCanvasElement {
  const name = bg.map((o) => o.name).join(':')
  const cached = bgCache.get(name)
  if (cached) {
    return cached
  }
  const canvas = document.createElement('canvas')
  canvas.width = tileSize
  canvas.height = tileSize
  const ctx = required(canvas.getContext('2d'), '2D canvas context')
  ctx.imageSmoothingEnabled = false
  ctx.scale(tileSize, tileSize)
  drawSprite(bgSyncTime, ctx, bg)
  bgCache.set(name, canvas)
  return canvas
}

const mergeCache = new Map<string, Sprite>()
function mergeSprites(sprites: readonly Sprite[]): Sprite {
  const name = sprites.map((o) => o.name).join(':')
  const cached = mergeCache.get(name)
  if (cached) {
    return cached
  }
  const merged = mergeSpriteTimeline(sprites, bgSyncTime, (images) => {
    const canvas = document.createElement('canvas')
    canvas.width = tileSize
    canvas.height = tileSize
    const ctx = required(canvas.getContext('2d'), '2D canvas context')
    ctx.imageSmoothingEnabled = false
    for (const image of images) {
      ctx.drawImage(image, 0, 0, tileSize, tileSize)
    }
    return canvas
  })
  mergeCache.set(name, merged)
  return merged
}

let now = bgSyncTime

class Cell {
  bgAnim: Sprite | null = null
  bgSprites: Sprite[] // considered safe to cache
  fgSprites: Sprite[] // not safe to cache
  olSprites: Sprite[] = [] // overlay sprites drawn above foreground and moving entities
  updated = true
  dirty = true
  bg!: HTMLCanvasElement
  img!: HTMLCanvasElement
  ctx: CanvasRenderingContext2D | null = null
  animated = false
  nextTick = Infinity
  passable = true
  entity: Entity | null = null
  layout: CellLayout

  constructor(bg: Sprite[], fg: Sprite[], layout: CellLayout) {
    this.bgSprites = bg
    this.fgSprites = fg
    this.layout = layout
  }

  refresh() {
    if (this.bgAnim !== null) {
      this.nextTick = Math.min(this.bgAnim.next, soonestTick(this.fgSprites))
    } else {
      this.nextTick = soonestTick(this.fgSprites)
    }
    this.updated = true
    this.animated = (this.bgAnim !== null && this.bgAnim.animated) || isAnimated(this.fgSprites)
  }

  update(t: number) {
    if (this.bgAnim !== null) {
      if (this.bgAnim.next <= t) {
        this.bgAnim.animate(t)
      }
      this.bg = this.bgAnim.image
    }
    if (this.fgSprites.length === 0 && this.olSprites.length === 0) {
      this.ctx = null
      this.img = this.bg
    } else {
      if (this.ctx === null) {
        this.img = document.createElement('canvas')
        this.img.width = tileSize
        this.img.height = tileSize
        this.ctx = required(this.img.getContext('2d'), '2D canvas context')
        this.ctx.imageSmoothingEnabled = false
        this.ctx.scale(tileSize, tileSize)
      }
      this.ctx.clearRect(0, 0, 1, 1)
      this.ctx.drawImage(this.bg, 0, 0, 1, 1)
      drawSprite(t, this.ctx, this.fgSprites)
      drawSprite(t, this.ctx, this.olSprites)
    }
    this.refresh()
    this.updated = false
  }

  init() {
    if (isAnimated(this.bgSprites)) {
      this.bgAnim = mergeSprites(this.bgSprites)
      this.bg = this.bgAnim.image
    } else {
      this.bg = getBG(this.bgSprites)
    }
    this.update(now)
  }
}

interface Entity {
  sprites: Sprite[]
  paint: boolean
  x: number
  y: number
  w: number
  h: number
  tick?: (t: number) => void
  draw?: (t: number) => void
  interact?: () => void
}

const dMap = {
  up: [0, -1],
  left: [-1, 0],
  down: [0, 1],
  right: [1, 0],
} as const
type Direction = keyof typeof dMap
const directionList: readonly Direction[] = ['up', 'left', 'down', 'right']

function isDirection(action: string | undefined): action is Direction {
  return action !== undefined && Object.hasOwn(dMap, action)
}

const playerActions = map<(p: Player, t: number) => void>({
  'up:down': (p: Player, t: number) => {
    p.movePress('up', t)
  },
  up: (p: Player, t: number) => {
    p.move('up', t)
  },
  'left:down': (p: Player, t: number) => {
    p.movePress('left', t)
  },
  left: (p: Player, t: number) => {
    p.move('left', t)
  },
  'down:down': (p: Player, t: number) => {
    p.movePress('down', t)
  },
  down: (p: Player, t: number) => {
    p.move('down', t)
  },
  'right:down': (p: Player, t: number) => {
    p.movePress('right', t)
  },
  right: (p: Player, t: number) => {
    p.move('right', t)
  },
  'interact:down': (p: Player) => {
    if (p.moving) {
      return
    }
    const cell = area.cellAt(p.x + dMap[p.facing][0], p.y + dMap[p.facing][1])
    cell?.entity?.interact?.()
  },
})

const discoveredSpecies = new Set<FigureSpecies>()
let berriesPicked = 0
let currentRegion: RegionId = getRegionAt(SPAWN.x, SPAWN.y)
let regionBannerTimer = 0
let regionBannerName = REGIONS[currentRegion].name
let regionBannerSubtitle = REGIONS[currentRegion].subtitle

function updateHud() {
  const regionEl = document.querySelector<HTMLElement>('#hud-region')
  const figuresEl = document.querySelector<HTMLElement>('#hud-figures')
  const berriesEl = document.querySelector<HTMLElement>('#hud-berries')
  const mapBtn = document.querySelector<HTMLButtonElement>('#hud-map')
  const muteBtn = document.querySelector<HTMLButtonElement>('#hud-mute')
  if (regionEl) regionEl.textContent = REGIONS[currentRegion].name
  if (figuresEl)
    figuresEl.textContent = `Figures ${discoveredSpecies.size}/${FIGURE_SPECIES_LIST.length}`
  if (berriesEl) berriesEl.textContent = `Berries ${berriesPicked}/${TOTAL_BERRY_BUSHES}`
  if (mapBtn) {
    mapBtn.setAttribute('aria-pressed', String(mapOpen))
    mapBtn.disabled = dialogOpen
  }
  if (muteBtn) muteBtn.setAttribute('aria-pressed', String(isMuted()))
}

class Player implements Entity {
  sprites: Sprite[] = []
  paint = false
  x: number
  y: number
  cx: number
  cy: number
  dx: number
  dy: number
  w = 1
  h = 1
  sprite = 'rowan'
  facing: Direction = 'down'
  turned = false
  moving = false
  cell: Cell | null = null
  cutoff = 0
  lastSprite = ''
  queueTurn: Direction | null = null
  queuedTouchStep: Direction | null = null
  step = false

  constructor(x: number, y: number) {
    this.x = this.cx = this.dx = x
    this.y = this.cy = this.dy = y
  }

  private settleInCell() {
    if (!this.paint) {
      return
    }
    const previous = area.cellAt(this.cx, this.cy)
    if (previous) previous.dirty = true
    const cell = required(area.cellAt(this.x, this.y), 'player cell')
    this.cell = cell
    this.cutoff = cell.fgSprites.length
    this.paint = false
    cell.fgSprites.push(...this.sprites)
    cell.refresh()
    cell.dirty = true
  }

  setSprite(s: string, t = now) {
    if (s === this.lastSprite) {
      return
    }
    this.lastSprite = s
    this.sprites[0] = makeSprite(s, t)
    if (!this.paint) {
      const cell = required(this.cell, 'player cell')
      cell.fgSprites.length = this.cutoff
      cell.fgSprites.push(...this.sprites)
      cell.refresh()
    }
  }

  movePress(direction: Direction, t: number) {
    if (this.moving) {
      return
    }
    this.turned = this.facing !== direction
    this.facing = direction
    this.setSprite(`${this.sprite}_${this.facing}`, t)
  }

  move(direction: Direction, t: number, immediate = false) {
    if (this.moving) {
      if (immediate) {
        this.queuedTouchStep = direction
      } else {
        this.queueTurn = direction
      }
      return
    }
    if (!immediate && this.turned && t - (held.get(direction) ?? t) < 100) {
      return
    }
    this.turned = false
    this.dx = this.x + dMap[direction][0]
    this.dy = this.y + dMap[direction][1]
    const dest = area.cellAt(this.dx, this.dy)
    this.facing = direction
    if (dest === null || !dest.passable) {
      this.settleInCell()
      this.setSprite(`${this.sprite}_${this.facing}`, t)
      return
    }
    if (!this.paint) {
      this.paint = true
      const cell = required(this.cell, 'player cell')
      cell.fgSprites.length = this.cutoff
      cell.refresh()
      cell.dirty = true
      this.cell = null
    }
    const mode = sprinting ? 'r' : 'w'
    this.setSprite(`${this.sprite}_${mode}_${this.facing}`, t)
    this.step = this.sprites[0].progress(t) >= 0.5
    this.sprites[0].loop = false
    this.moving = true
  }

  tick = (t: number) => {
    this.queueTurn = null
    for (const action of actions) {
      if (action.endsWith(':step')) {
        const direction = action.slice(0, -5)
        if (isDirection(direction)) this.move(direction, t, true)
      } else {
        playerActions.get(action)?.(this, t)
      }
      if (dialogOpen) return
    }
    if (this.moving && this.sprites[0].progress(t) >= (this.step ? 1 : 0.5)) {
      const prevCell = area.cellAt(this.cx, this.cy)
      if (prevCell) prevCell.dirty = true
      this.x = this.cx = this.dx
      this.y = this.cy = this.dy
      this.moving = false

      playSfx('step')
      checkRegionChange(this.x, this.y)
      const nextDirection = this.queuedTouchStep ?? this.queueTurn
      const immediate = this.queuedTouchStep !== null
      this.queuedTouchStep = null
      if (this.sprites[0].progress(t) >= 1) {
        this.sprites[0].reset(t)
      }
      if (nextDirection) {
        this.move(nextDirection, t, immediate)
        return
      }
      this.settleInCell()
      this.setSprite(`${this.sprite}_${this.facing}`, t)
    }
  }

  draw = (t: number) => {
    if (this.moving) {
      let progress = this.sprites[0].progress(t)
      if (this.step) {
        progress = (progress - 0.5) * 2
      } else {
        progress *= 2
      }
      progress = Math.max(0, Math.min(progress, 1))
      this.x = this.cx + (this.dx - this.cx) * progress
      this.y = this.cy + (this.dy - this.cy) * progress
    }
  }

  init() {
    const cell = required(area.cellAt(this.x, this.y), 'player cell')
    this.cell = cell
    this.cutoff = cell.fgSprites.length
    this.setSprite(`${this.sprite}_${this.facing}`, now)
  }
}

class WanderingFigure implements Entity {
  readonly spec: FigureSpawnSpec
  sprites: Sprite[] = []
  paint = false
  x: number
  y: number
  cx: number
  cy: number
  dx: number
  dy: number
  w = 1
  h = 1
  facingLeft = false
  moving = false
  cell: Cell | null = null
  prevCell: Cell | null = null
  nextWanderAt: number

  constructor(spec: FigureSpawnSpec, initialDelay: number) {
    this.spec = spec
    this.x = this.cx = this.dx = spec.x
    this.y = this.cy = this.dy = spec.y
    this.nextWanderAt = initialDelay
  }

  private idleSpriteName() {
    return `${this.spec.species}_idle${this.facingLeft ? '_flip' : ''}`
  }

  private walkSpriteName() {
    return `${this.spec.species}_walk${this.facingLeft ? '_flip' : ''}`
  }

  init() {
    const cell = required(area.cellAt(this.x, this.y), 'figure cell')
    this.cell = cell
    cell.passable = false
    cell.entity = this
    this.sprites[0] = makeSprite(this.idleSpriteName(), now)
    cell.fgSprites.push(this.sprites[0])
    cell.refresh()
  }

  interact() {
    if (!discoveredSpecies.has(this.spec.species)) {
      discoveredSpecies.add(this.spec.species)
      updateHud()
      const suffix =
        discoveredSpecies.size === FIGURE_SPECIES_LIST.length
          ? '\nYou have logged all 5 Figures in your field notes!'
          : ''
      dialog(`${this.spec.text}\n${this.spec.journalNote}${suffix}`)
      return
    }
    dialog(this.spec.text)
  }

  tick = (t: number) => {
    if (this.moving) {
      if (this.sprites[0].progress(t) >= 0.5) {
        if (this.prevCell) {
          this.prevCell.passable = true
          this.prevCell.entity = null
          this.prevCell.dirty = true
          this.prevCell = null
        }
        this.x = this.cx = this.dx
        this.y = this.cy = this.dy
        this.moving = false
        this.paint = false
        const dest = required(area.cellAt(this.x, this.y), 'figure destination cell')
        this.cell = dest
        this.sprites[0] = makeSprite(this.idleSpriteName(), t)
        dest.fgSprites.push(this.sprites[0])
        dest.refresh()
        dest.dirty = true
        this.nextWanderAt = t + 2200 + Math.random() * 2600
      }
      return
    }

    if (this.spec.wanderRadius <= 0 || t < this.nextWanderAt) {
      return
    }

    const player = camera.follow
    if (player) {
      const dist = Math.abs(player.x - this.x) + Math.abs(player.y - this.y)
      if (dist <= 2.2) {
        this.nextWanderAt = t + 1100
        return
      }
    }

    const candidates: Array<{ dir: Direction; nx: number; ny: number; cell: Cell }> = []
    for (const dir of directionList) {
      const [ox, oy] = dMap[dir]
      const nx = this.x + ox
      const ny = this.y + oy
      if (Math.abs(nx - this.spec.x) + Math.abs(ny - this.spec.y) > this.spec.wanderRadius) {
        continue
      }
      if (isOnTrail(nx, ny) || isBridge(nx, ny)) continue
      if (
        player &&
        ((Math.round(player.x) === nx && Math.round(player.y) === ny) ||
          (player.dx === nx && player.dy === ny))
      ) {
        continue
      }
      const dest = area.cellAt(nx, ny)
      if (dest && dest.passable && dest.entity === null && dest.fgSprites.length === 0) {
        candidates.push({ dir, nx, ny, cell: dest })
      }
    }

    if (candidates.length === 0) {
      this.nextWanderAt = t + 1800 + Math.random() * 1400
      return
    }

    const chosen = candidates[Math.floor(Math.random() * candidates.length)]
    if (chosen.nx < this.x) this.facingLeft = true
    else if (chosen.nx > this.x) this.facingLeft = false

    const currentCell = required(this.cell, 'figure current cell')
    const spriteIndex = currentCell.fgSprites.indexOf(this.sprites[0])
    if (spriteIndex !== -1) {
      currentCell.fgSprites.splice(spriteIndex, 1)
    }
    currentCell.refresh()
    currentCell.dirty = true

    this.prevCell = currentCell
    this.cell = null
    chosen.cell.passable = false
    chosen.cell.entity = this

    this.cx = this.x
    this.cy = this.y
    this.dx = chosen.nx
    this.dy = chosen.ny
    this.sprites[0] = makeSprite(this.walkSpriteName(), t)
    this.sprites[0].loop = false
    this.paint = true
    this.moving = true
  }

  draw = (t: number) => {
    if (this.moving) {
      const progress = Math.max(0, Math.min(this.sprites[0].progress(t) * 2, 1))
      this.x = this.cx + (this.dx - this.cx) * progress
      this.y = this.cy + (this.dy - this.cy) * progress
    }
  }
}

abstract class Interactable implements Entity {
  sprites: Sprite[] = []
  paint = false
  x = 0
  y = 0
  w = 0
  h = 0
  abstract interact(): void
}

class Billboard extends Interactable {
  readonly text: string

  constructor(text: string) {
    super()
    this.text = text
  }

  interact() {
    dialog(this.text)
  }
}

class BerryBush extends Interactable {
  readonly cell: Cell
  readonly text: string
  picked = false

  constructor(cell: Cell, text: string) {
    super()
    this.cell = cell
    this.text = text
    cell.fgSprites.push(makeSprite('berry_bush', now))
    cell.passable = false
  }

  interact() {
    if (this.picked) {
      dialog('The berry bush has already been picked clean.')
      return
    }
    dialog(this.text, {
      choice: ['YES', 'NO'],
      callback: (selected) => {
        if (selected === 0) {
          this.picked = true
          berriesPicked++
          updateHud()
          this.cell.fgSprites.length = 0
          this.cell.fgSprites.push(makeSprite('berry_bush_picked', now))
          this.cell.update(now)
          this.cell.dirty = true
        }
      },
    })
  }
}

class CuttableTree extends Interactable {
  readonly cell: Cell

  constructor(cell: Cell) {
    super()
    this.cell = cell
    cell.fgSprites.push(makeSprite('tree', now))
    cell.passable = false
  }

  interact() {
    dialog(
      'This is a small tree that looks like it can be cut.\nDo you want to cut down this tree?',
      {
        choice: ['YES', 'NO'],
        callback: (selected) => {
          if (selected === 0) {
            this.cell.fgSprites.length = 0
            this.cell.passable = true
            this.cell.entity = null
            this.cell.update(now)
            this.cell.dirty = true
          }
        },
      },
    )
  }
}

class Area {
  readonly bgSprites: Sprite[]
  readonly edgeSprites: Sprite[]
  cells: Cell[] = []
  width = 0
  height = 0
  bg!: HTMLCanvasElement
  edge!: HTMLCanvasElement
  entities: Entity[] = []
  figures: WanderingFigure[] = []

  constructor(bgSprites: Sprite[], edgeSprites: Sprite[]) {
    this.bgSprites = bgSprites
    this.edgeSprites = edgeSprites
  }

  cellAt(x: number, y: number): Cell | null {
    if (x >= this.width || x < 0 || y >= this.height || y < 0) {
      return null
    }
    return this.cells[y * this.width + x] ?? null
  }

  init() {
    this.bg = getBG(this.bgSprites)
    this.edge = getBG(this.edgeSprites)
    for (const [index, spec] of FIGURE_SPAWNS.entries()) {
      const figure = new WanderingFigure(spec, 1600 + index * 470)
      figure.init()
      this.entities.push(figure)
      this.figures.push(figure)
    }
    const player = new Player(SPAWN.x, SPAWN.y)
    player.init()
    camera.follow = player
    const clamped = clampCamera(
      player.x,
      player.y + 0.5,
      camera.width,
      camera.height,
      this.width,
      this.height,
    )
    camera.x = clamped.x
    camera.y = clamped.y
    this.entities.push(player)
  }
}

let area: Area

const camera = {
  x: SPAWN.x as number,
  y: (SPAWN.y + 0.5) as number,
  width: VIEWPORT_WIDTH,
  height: VIEWPORT_HEIGHT,
  follow: null as Player | null,
}

const actions: string[] = []
const held = new Map<Direction, number>()
const pressedDirections = new Map<string, { direction: Direction; pressedAt: number }>()
const bindings = map<string>({
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowDown: 'down',
  ArrowRight: 'right',
  e: 'interact',
  Enter: 'interact',
  Backspace: 'back',
  Escape: 'back',
  m: 'map',
})

let dirty = true
let tickNow = 0
let dialogOpen = false
let mapOpen = false
let sprinting = false

interface DialogOptions {
  choice?: string[]
  callback?: (selected: number) => void
}
let dialog: (text: string, options?: DialogOptions) => void
let toggleWorldMap: () => void = () => {}

function announceStatus(
  message: string,
  target: 'dialog-status' | 'choice-status' = 'dialog-status',
) {
  const region = document.getElementById(target)
  if (!region || region.textContent === message) return
  region.textContent = message
}

function checkRegionChange(x: number, y: number) {
  const next = getRegionAt(Math.round(x), Math.round(y))
  if (next === currentRegion) return
  currentRegion = next
  const info = REGIONS[next]
  regionBannerName = info.name
  regionBannerSubtitle = info.subtitle
  regionBannerTimer = 2600
  updateHud()
  if (!dialogOpen && !mapOpen) {
    announceStatus(`Entered ${info.name}: ${info.subtitle}`)
  }
}

function markEntityBoundsDirty(entity: Entity) {
  const x1 = Math.floor(entity.x)
  const x2 = Math.ceil(entity.x)
  const y1 = Math.floor(entity.y)
  const y2 = Math.ceil(entity.y)
  for (let x = x1; x <= x2; x++) {
    for (let y = y1; y <= y2; y++) {
      const cell = area.cellAt(x, y)
      if (cell) cell.dirty = true
    }
  }
}

function startRenderer(canvas: HTMLCanvasElement) {
  canvas.width = camera.width * tileSize
  canvas.height = camera.height * tileSize
  const ctx = required(canvas.getContext('2d'), '2D canvas context')
  ctx.imageSmoothingEnabled = false
  ctx.scale(tileSize, tileSize)

  const dialogLayout = computeDialogLayout(camera.width, camera.height, tileSize)
  const pageLines = 3
  const textDelay = 7
  const blabDelay = 100
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  let render: (elapsed: number) => void = mapScene
  let lines: string[] = []
  let choice: string[] | null = null
  let maxChoiceLabelWidth = 0
  let dialogCallback: DialogOptions['callback']
  let selected = 0
  let line = 0
  let pageOffset = 0
  let writtenIndex = 0
  let textElapsed = 0
  let blabElapsed = blabDelay
  let animating = true
  let mapOverlayElapsed = 0
  let mapMarkerBright = true
  let bannerDirty = false

  function withPixelSpace(draw: () => void) {
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    try {
      draw()
    } finally {
      ctx.restore()
    }
  }

  function paintDialogBox(includeText: boolean) {
    withPixelSpace(() => {
      ctx.strokeStyle = 'rgb(55, 55, 55)'
      ctx.lineWidth = dialogLayout.borderWidth
      ctx.strokeRect(
        dialogLayout.boxX,
        dialogLayout.boxY,
        dialogLayout.boxWidth,
        dialogLayout.boxHeight,
      )
      ctx.fillStyle = 'rgb(230, 230, 230)'
      ctx.fillRect(
        dialogLayout.boxX,
        dialogLayout.boxY,
        dialogLayout.boxWidth,
        dialogLayout.boxHeight,
      )
      if (!includeText) return

      ctx.font = `${dialogLayout.fontSize}px sans-serif`
      ctx.textBaseline = 'top'
      ctx.fillStyle = 'rgb(28, 28, 28)'
      const pageEnd = Math.min(pageOffset + pageLines, lines.length)
      for (let i = pageOffset; i < pageEnd; i++) {
        let text: string
        if (i < line) {
          text = lines[i]
        } else if (i === line && writtenIndex > 0) {
          text = lines[i].slice(0, writtenIndex)
        } else {
          break
        }
        if (text.length > 0) {
          ctx.fillText(
            text,
            dialogLayout.textX,
            dialogLayout.textY + dialogLayout.lineSize * (i - pageOffset),
          )
        }
      }
    })
  }

  function paintChoiceBox() {
    const currentChoice = required(choice, 'dialog choices')
    const layout = computeChoiceBoxLayout(
      camera.width,
      camera.height,
      tileSize,
      maxChoiceLabelWidth,
      currentChoice.length,
    )
    withPixelSpace(() => {
      ctx.strokeStyle = 'rgb(55, 55, 55)'
      ctx.lineWidth = layout.borderWidth
      ctx.strokeRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight)
      ctx.fillStyle = 'rgb(230, 230, 230)'
      ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight)

      ctx.font = `${layout.fontSize}px sans-serif`
      ctx.textBaseline = 'top'
      ctx.fillStyle = 'rgb(28, 28, 28)'
      const textOffsetY = Math.round((layout.rowHeight - layout.fontSize) / 2)
      for (let i = 0; i < currentChoice.length; i++) {
        ctx.fillText(
          currentChoice[i],
          layout.textX,
          layout.boxY + layout.paddingY + i * layout.rowHeight + textOffsetY,
        )
      }

      const arrowCenterY =
        layout.boxY + layout.paddingY + selected * layout.rowHeight + layout.rowHeight / 2
      ctx.fillStyle = 'rgb(33, 33, 33)'
      ctx.beginPath()
      ctx.moveTo(layout.arrowX, arrowCenterY - layout.arrowHeight / 2)
      ctx.lineTo(layout.arrowX, arrowCenterY + layout.arrowHeight / 2)
      ctx.lineTo(layout.arrowX + layout.arrowWidth, arrowCenterY)
      ctx.closePath()
      ctx.fill()
    })
  }

  function paintMore() {
    if (line < lines.length) {
      withPixelSpace(() => {
        ctx.fillStyle = 'rgb(28, 28, 28)'
        ctx.fillRect(
          dialogLayout.moreX,
          dialogLayout.moreY,
          dialogLayout.moreSize,
          dialogLayout.moreSize,
        )
      })
    } else if (choice !== null) {
      selected = 0
      paintChoiceBox()
      announceStatus(
        `Choices: ${choice.join(', ')}. Selected option: ${choice[selected]}.`,
        'choice-status',
      )
    }
  }

  function paintRegionBanner() {
    if (regionBannerTimer <= 0) return
    const alpha = regionBannerTimer < 450 ? regionBannerTimer / 450 : 1
    withPixelSpace(() => {
      const padX = Math.round(tileSize * 0.35)
      const padY = Math.round(tileSize * 0.22)
      const titleFont = Math.round(tileSize * 0.44)
      const subFont = Math.round(tileSize * 0.28)
      const gap = Math.round(tileSize * 0.1)
      ctx.font = `600 ${titleFont}px system-ui, sans-serif`
      const titleW = ctx.measureText(regionBannerName).width
      ctx.font = `${subFont}px system-ui, sans-serif`
      const subW = ctx.measureText(regionBannerSubtitle).width
      const boxW = Math.ceil(Math.max(titleW, subW) + padX * 2)
      const boxH = padY * 2 + titleFont + gap + subFont
      const x = Math.round(tileSize * 0.3)
      const y = Math.round(tileSize * 0.3)

      ctx.globalAlpha = alpha
      ctx.fillStyle = 'rgba(21, 25, 19, 0.88)'
      ctx.fillRect(x, y, boxW, boxH)
      ctx.strokeStyle = '#788469'
      ctx.lineWidth = Math.max(2, Math.round(tileSize * 0.05))
      ctx.strokeRect(x, y, boxW, boxH)

      ctx.textBaseline = 'top'
      ctx.fillStyle = '#ecdcb4'
      ctx.font = `600 ${titleFont}px system-ui, sans-serif`
      ctx.fillText(regionBannerName, x + padX, y + padY)
      ctx.fillStyle = '#ced6a0'
      ctx.font = `${subFont}px system-ui, sans-serif`
      ctx.fillText(regionBannerSubtitle, x + padX, y + padY + titleFont + gap)
    })
  }

  function paintWorldMap() {
    withPixelSpace(() => {
      const w = canvas.width
      const h = canvas.height
      ctx.fillStyle = '#151913'
      ctx.fillRect(0, 0, w, h)

      const cellPx = Math.floor(Math.min((w * 0.82) / area.width, (h * 0.72) / area.height))
      const mapW = cellPx * area.width
      const mapH = cellPx * area.height
      const originX = Math.floor((w - mapW) / 2)
      const originY = Math.floor((h - mapH) / 2) + Math.round(tileSize * 0.15)
      const framePad = Math.round(tileSize * 0.25)

      ctx.fillStyle = '#1d241b'
      ctx.fillRect(originX - framePad, originY - framePad, mapW + framePad * 2, mapH + framePad * 2)
      ctx.strokeStyle = '#788469'
      ctx.lineWidth = Math.max(2, Math.round(tileSize * 0.06))
      ctx.strokeRect(
        originX - framePad,
        originY - framePad,
        mapW + framePad * 2,
        mapH + framePad * 2,
      )

      const titleFont = Math.round(tileSize * 0.48)
      const metaFont = Math.round(tileSize * 0.3)
      ctx.textBaseline = 'bottom'
      ctx.font = `600 ${titleFont}px system-ui, sans-serif`
      ctx.fillStyle = '#ecdcb4'
      ctx.fillText(
        `World Map — ${REGIONS[currentRegion].name}`,
        originX - framePad,
        originY - framePad - Math.round(tileSize * 0.15),
      )

      ctx.font = `${metaFont}px system-ui, sans-serif`
      ctx.fillStyle = '#ced6a0'
      const summary = `Figures ${discoveredSpecies.size}/${FIGURE_SPECIES_LIST.length}  ·  Berries ${berriesPicked}/${TOTAL_BERRY_BUSHES}`
      const summaryW = ctx.measureText(summary).width
      ctx.fillText(
        summary,
        originX + mapW + framePad - summaryW,
        originY - framePad - Math.round(tileSize * 0.18),
      )

      for (let y = 0; y < area.height; y++) {
        for (let x = 0; x < area.width; x++) {
          const cell = area.cells[y * area.width + x]
          const spec = cell.layout
          let color = '#365340'
          if (spec.ground === 'water') color = '#6c9c9c'
          else if (spec.ground === 'bridge') color = '#c4a36c'
          else if (spec.ground === 'trail') color = '#a17d50'
          else if (spec.ground === 'forest') color = '#263f36'
          else if (spec.ground === 'rough') color = '#4a5149'
          else if (spec.ground === 'clearing') color = '#56774f'
          if (spec.rock) color = '#a2afa0'
          else if (spec.treeRoots) color = '#20352f'
          else if (cell.entity instanceof CuttableTree) color = '#829766'
          ctx.fillStyle = color
          ctx.fillRect(originX + x * cellPx, originY + y * cellPx, cellPx, cellPx)

          if (cell.entity instanceof BerryBush && !cell.entity.picked) {
            ctx.fillStyle = '#e39550'
            ctx.fillRect(
              originX + x * cellPx + Math.floor(cellPx * 0.2),
              originY + y * cellPx + Math.floor(cellPx * 0.2),
              Math.max(2, Math.ceil(cellPx * 0.6)),
              Math.max(2, Math.ceil(cellPx * 0.6)),
            )
          } else if (spec.prop?.kind === 'hut' || spec.prop?.kind === 'campfire') {
            ctx.fillStyle = '#f1d398'
            ctx.fillRect(originX + x * cellPx, originY + y * cellPx, cellPx, cellPx)
          } else if (spec.prop?.kind === 'signpost' || spec.prop?.kind === 'cairn') {
            ctx.fillStyle = '#ced6a0'
            ctx.fillRect(
              originX + x * cellPx + Math.floor(cellPx * 0.25),
              originY + y * cellPx + Math.floor(cellPx * 0.25),
              Math.max(2, Math.ceil(cellPx * 0.5)),
              Math.max(2, Math.ceil(cellPx * 0.5)),
            )
          }
        }
      }

      // Live Figures
      ctx.fillStyle = '#bedacc'
      for (const figure of area.figures) {
        const fx = originX + Math.round(figure.x * cellPx)
        const fy = originY + Math.round(figure.y * cellPx)
        ctx.fillRect(fx, fy, cellPx, cellPx)
      }

      // Region labels
      const labelFont = Math.max(10, Math.round(tileSize * 0.27))
      ctx.font = `600 ${labelFont}px system-ui, sans-serif`
      ctx.textBaseline = 'middle'
      const labels: Array<{ text: string; tx: number; ty: number }> = [
        { text: 'Mossy Oak Woods', tx: 14, ty: 3 },
        { text: "Rowan's Clearing", tx: 12, ty: 17.5 },
        { text: 'Whispering Fen', tx: 12, ty: 32.5 },
        { text: 'Sunstone Ridge', tx: 40, ty: 4 },
        { text: 'Ember Meadow', tx: 41, ty: 20 },
      ]
      for (const { text, tx, ty } of labels) {
        const lx = originX + tx * cellPx
        const ly = originY + ty * cellPx
        const lw = ctx.measureText(text).width
        ctx.fillStyle = 'rgba(21, 25, 19, 0.75)'
        ctx.fillRect(lx - lw / 2 - 4, ly - labelFont * 0.65, lw + 8, labelFont * 1.3)
        ctx.fillStyle = '#f2f4ef'
        ctx.fillText(text, lx - lw / 2, ly)
      }

      // Pulsing player marker
      const player = camera.follow
      if (player) {
        const px = originX + Math.round(player.x * cellPx)
        const py = originY + Math.round(player.y * cellPx)
        ctx.fillStyle = '#20352f'
        ctx.fillRect(px - 2, py - 2, cellPx + 4, cellPx + 4)
        ctx.fillStyle = mapMarkerBright ? '#ffffff' : '#f1d398'
        ctx.fillRect(px, py, cellPx, cellPx)
      }

      // Compact legend + hint
      const legendY = originY + mapH + framePad + Math.round(tileSize * 0.25)
      ctx.font = `${metaFont}px system-ui, sans-serif`
      ctx.textBaseline = 'top'
      const legendItems: Array<{ color: string; label: string }> = [
        { color: '#ffffff', label: 'You' },
        { color: '#bedacc', label: 'Figures' },
        { color: '#e39550', label: 'Berries' },
        { color: '#f1d398', label: 'Camp / Hut' },
        { color: '#829766', label: 'Sapling' },
      ]
      let cursorX = originX - framePad
      const swatch = Math.max(8, Math.round(metaFont * 0.72))
      for (const item of legendItems) {
        ctx.fillStyle = item.color
        ctx.fillRect(cursorX, legendY + Math.round((metaFont - swatch) / 2), swatch, swatch)
        ctx.fillStyle = '#f2f4ef'
        ctx.fillText(item.label, cursorX + swatch + 6, legendY)
        cursorX += swatch + 6 + ctx.measureText(item.label).width + Math.round(tileSize * 0.4)
      }
      const closeHint = 'M or Esc to close'
      ctx.fillStyle = '#a2afa0'
      ctx.fillText(closeHint, originX + mapW + framePad - ctx.measureText(closeHint).width, legendY)
    })
  }

  function mapOverlayScene(elapsed: number) {
    for (const action of actions) {
      if (action === 'map:down' || action === 'back:down' || action === 'interact:down') {
        closeWorldMap()
        return
      }
    }
    actions.length = 0

    // The world is paused while the map is open. Only the marker changes.
    mapOverlayElapsed += elapsed
    const markerBright = reducedMotion.matches || Math.sin(mapOverlayElapsed / 220) > -0.2
    if (markerBright !== mapMarkerBright) {
      mapMarkerBright = markerBright
      paintWorldMap()
    }
  }

  function openWorldMap() {
    if (dialogOpen || mapOpen) return
    mapOpen = true
    mapOverlayElapsed = 0
    mapMarkerBright = true
    clearMovementInput()
    actions.length = 0
    render = mapOverlayScene
    updateHud()
    playSfx('move')
    announceStatus(
      `World map opened. Currently in ${REGIONS[currentRegion].name}. ${discoveredSpecies.size} of ${FIGURE_SPECIES_LIST.length} Figures discovered.`,
    )
    paintWorldMap()
  }

  function closeWorldMap() {
    if (!mapOpen) return
    mapOpen = false
    dirty = true
    actions.length = 0
    render = mapScene
    updateHud()
    playSfx('back')
    announceStatus('')
  }

  toggleWorldMap = () => {
    if (dialogOpen) return
    if (mapOpen) closeWorldMap()
    else openWorldMap()
  }

  function textScene(elapsed: number) {
    for (let i = 0; i < actions.length; i++) {
      if (actions[i] === 'back:down') {
        closeDialog(-1)
        return
      }
      if (actions[i] === 'interact:down') {
        if (animating) {
          line = Math.min(pageOffset + pageLines, lines.length)
          writtenIndex = 0
          animating = false
          paintDialogBox(true)
          paintMore()
        } else if (line < lines.length) {
          animating = true
          pageOffset += pageLines
          writtenIndex = 0
          textElapsed = 0
          blabElapsed = blabDelay
          paintDialogBox(false)
        } else {
          closeDialog(choice ? selected : -1)
          return
        }
        playSfx('move')
        actions.splice(0, i + 1)
        return
      } else if (!animating && choice !== null) {
        if (actions[i] === 'up:down' || actions[i] === 'up:step') {
          selected = (selected + choice.length - 1) % choice.length
          paintChoiceBox()
          announceStatus(`Selected option: ${choice[selected]}.`, 'choice-status')
          playSfx('move')
        } else if (actions[i] === 'down:down' || actions[i] === 'down:step') {
          selected = (selected + 1) % choice.length
          paintChoiceBox()
          announceStatus(`Selected option: ${choice[selected]}.`, 'choice-status')
          playSfx('move')
        }
      }
    }
    actions.length = 0

    if (!animating) {
      return
    }
    textElapsed += elapsed
    blabElapsed += elapsed
    let charsToReveal = Math.floor(textElapsed / textDelay)
    if (charsToReveal <= 0) {
      return
    }
    textElapsed -= charsToReveal * textDelay

    const pageEnd = Math.min(pageOffset + pageLines, lines.length)
    let advanced = false
    while (charsToReveal > 0 && line < pageEnd) {
      const remaining = lines[line].length - writtenIndex
      if (remaining <= 0) {
        line++
        writtenIndex = 0
        advanced = true
        continue
      }
      const step = Math.min(charsToReveal, remaining)
      writtenIndex += step
      charsToReveal -= step
      advanced = true
      if (writtenIndex >= lines[line].length) {
        line++
        writtenIndex = 0
      }
    }
    if (line >= pageEnd) {
      animating = false
    }
    if (advanced) {
      paintDialogBox(true)
      if (!animating) {
        paintMore()
      }
      if (blabElapsed >= blabDelay) {
        playSfx('blab')
        blabElapsed = 0
      }
    }
  }

  function closeDialog(selection: number) {
    dialogOpen = false
    render = mapScene
    dirty = true
    actions.length = 0
    announceStatus('')
    announceStatus('', 'choice-status')
    updateHud()
    dialogCallback?.(selection)
    playSfx(selection < 0 ? 'back' : 'pick')
  }

  function dialogSetup() {
    dirty = true
    paintMap()
    writtenIndex = 0
    animating = true
    pageOffset = 0
    line = 0
    textElapsed = 0
    blabElapsed = blabDelay
    paintDialogBox(false)
    render = textScene
  }

  dialog = (allText, options) => {
    if (mapOpen) {
      mapOpen = false
    }
    dialogOpen = true
    updateHud()
    clearMovementInput()
    choice = options?.choice ?? null
    dialogCallback = options?.callback

    withPixelSpace(() => {
      ctx.font = `${dialogLayout.fontSize}px sans-serif`
      lines = wrapDialogText(
        allText,
        dialogLayout.maxTextWidth,
        (text) => ctx.measureText(text).width,
      )
      maxChoiceLabelWidth = 0
      if (choice !== null) {
        for (const label of choice) {
          const width = ctx.measureText(label).width
          if (width > maxChoiceLabelWidth) {
            maxChoiceLabelWidth = width
          }
        }
      }
    })

    announceStatus(allText.replace(/\n+/g, ' '))
    render = dialogSetup
  }

  function paintMap() {
    const { x1, x2, y1, y2, px, py, ox, oy } = computeCameraViewport(
      camera.x,
      camera.y,
      camera.width,
      camera.height,
      tileSize,
    )
    ctx.save()
    ctx.translate(-x1 - ox, -y1 - oy)
    try {
      for (let x = x1; x <= x2; x++) {
        for (let y = y1; y <= y2; y++) {
          let img = area.bg
          if (x >= 0 && x < area.width && y >= 0 && y < area.height) {
            const cell = area.cells[y * area.width + x]
            if (cell.animated && cell.nextTick <= now) {
              cell.updated = true
              cell.dirty = true
            }
            if (cell.updated) {
              cell.update(now)
              cell.dirty = true
              cell.updated = false
            }
            if (!dirty && !cell.dirty) {
              continue
            }
            cell.dirty = false
            img = cell.img
          } else {
            if (!dirty) continue
            const bordersMap = x >= -1 && x <= area.width && y >= -1 && y <= area.height
            if (bordersMap) img = area.edge
          }
          let ix = 0
          let iy = 0
          let iw = tileSize
          let ih = tileSize
          let cx = x
          let cy = y
          let cw = 1
          let ch = 1
          if (y === y1) {
            iy = py
            ih = tileSize - py
            cy += oy
            ch = 1 - oy
          } else if (y === y2) {
            ih = py
            ch = oy
          }
          if (x === x1) {
            ix = px
            iw = tileSize - px
            cx += ox
            cw = 1 - ox
          } else if (x === x2) {
            iw = px
            cw = ox
          }
          if (iw > 0 && ih > 0) {
            ctx.clearRect(cx, cy, cw, ch)
            ctx.drawImage(img, ix, iy, iw, ih, cx, cy, cw, ch)
          }
        }
      }
      for (const entity of area.entities) {
        if (entity.paint) {
          for (const sprite of entity.sprites) {
            sprite.animate(now)
            ctx.drawImage(sprite.image, entity.x, entity.y, entity.w, entity.h)
          }
          for (let x = Math.floor(entity.x); x <= Math.ceil(entity.x); x++) {
            for (let y = Math.floor(entity.y); y <= Math.ceil(entity.y); y++) {
              const cell = area.cellAt(x, y)
              if (cell === null) continue
              for (const overlay of cell.olSprites) {
                ctx.drawImage(overlay.image, x, y, 1, 1)
              }
            }
          }
        }
      }

      dirty = false
    } finally {
      ctx.restore()
    }
  }

  function mapScene(elapsed: number) {
    for (const action of actions) {
      if (action === 'map:down') {
        openWorldMap()
        return
      }
    }

    now += elapsed
    while (tickNow + tickTime <= now) {
      tickNow += tickTime
      let direction: Direction | undefined
      for (const name of held.keys()) {
        direction = name
      }
      if (direction) actions.push(direction)
      for (const entity of area.entities) {
        entity.tick?.(tickNow)
      }
      actions.length = 0
      if (render !== mapScene) break
    }

    for (const entity of area.entities) {
      if (entity.paint) {
        markEntityBoundsDirty(entity)
        entity.draw?.(now)
        markEntityBoundsDirty(entity)
      }
    }
    if (camera.follow !== null) {
      const clamped = clampCamera(
        camera.follow.x,
        camera.follow.y + 0.5,
        camera.width,
        camera.height,
        area.width,
        area.height,
      )
      if (camera.x !== clamped.x || camera.y !== clamped.y) {
        camera.x = clamped.x
        camera.y = clamped.y
        dirty = true
      }
    }

    if (regionBannerTimer > 0) {
      regionBannerTimer = Math.max(0, regionBannerTimer - elapsed)
      bannerDirty = true
      dirty = true
    } else if (bannerDirty) {
      bannerDirty = false
      dirty = true
    }

    paintMap()
    if (regionBannerTimer > 0) {
      paintRegionBanner()
    }
  }

  let previousFrame: number | undefined
  function frame(timestamp: number) {
    const elapsed = Math.max(0, Math.min(timestamp - (previousFrame ?? timestamp), 100))
    previousFrame = timestamp
    render(elapsed)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function initHud(canvas: HTMLCanvasElement) {
  const hud = required(document.querySelector<HTMLElement>('#hud'), 'HUD bar')
  const mapBtn = required(document.querySelector<HTMLButtonElement>('#hud-map'), 'map button')
  const muteBtn = required(document.querySelector<HTMLButtonElement>('#hud-mute'), 'mute button')
  mapBtn.addEventListener('click', (event) => {
    if (event.detail > 0) canvas.focus({ preventScroll: true })
    unlockAudio()
    toggleWorldMap()
  })
  muteBtn.addEventListener('click', (event) => {
    if (event.detail > 0) canvas.focus({ preventScroll: true })
    const nextMuted = !isMuted()
    setMuted(nextMuted)
    if (!nextMuted) {
      unlockAudio()
      playSfx('move')
    }
    updateHud()
  })
  updateHud()
  hud.hidden = false
}

function init() {
  const canvas = required(document.querySelector('canvas'), 'game canvas')
  const groundSprites = {
    grass: makeSprite('grass', now),
    clearing: makeSprite('clearing', now),
    rough: makeSprite('rough', now),
    forest: makeSprite('forest', now),
    trail: makeSprite('trail', now),
    bridge: makeSprite('bridge', now),
  }
  area = new Area([makeSprite('forest', now)], [groundSprites.rough, makeSprite('rock', now)])
  area.width = AREA_WIDTH
  area.height = AREA_HEIGHT

  for (const spec of generateMapLayout()) {
    const baseGround =
      spec.ground === 'water' ? makeSprite('water', now) : groundSprites[spec.ground]
    const cell = new Cell([baseGround], [], spec)
    for (const canopy of spec.canopies) {
      cell.olSprites.push(makeSprite(`${canopy}_canopy`, now))
    }
    if (spec.ground === 'water') {
      cell.passable = false
    } else if (spec.prop) {
      if (spec.prop.kind === 'berry_bush') {
        cell.entity = new BerryBush(cell, spec.prop.text)
      } else {
        cell.bgSprites.push(makeSprite(spec.prop.kind, now))
        cell.passable = false
        cell.entity = new Billboard(spec.prop.text)
      }
    } else if (spec.cuttableTree) {
      cell.entity = new CuttableTree(cell)
    } else if (spec.rock) {
      cell.bgSprites.push(makeSprite('rock', now))
      cell.passable = false
    } else {
      if (spec.wildflowers) {
        cell.bgSprites.push(makeSprite('wildflowers', now))
      } else if (spec.plant) {
        cell.bgSprites.push(makeSprite('plant', now))
      }
      if (spec.treeRoots) {
        cell.bgSprites.push(makeSprite(`${spec.treeRoots}_roots`, now))
        cell.passable = false
      }
    }
    area.cells.push(cell)
  }

  area.cells.forEach((cell) => cell.init())
  area.init()
  startRenderer(canvas)
  initHud(canvas)
  initTouchControls(canvas)
  addEventListener('keydown', keyDown)
  addEventListener('keyup', keyUp)
  addEventListener('blur', clearInput)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInput()
  })
}

function keyDown(e: KeyboardEvent) {
  if (e.key === 'Shift') {
    sprinting = true
    return
  }
  if (e.ctrlKey || e.altKey || e.metaKey) return
  if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return
  sprinting = e.shiftKey
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
  const name = bindings.get(k)
  if (name) {
    e.preventDefault()
    if (e.repeat) return
    unlockAudio()
    if (isDirection(name) && !dialogOpen && !mapOpen) holdDirection(k, name)
    actions.push(`${name}:down`)
  }
}

function keyUp(e: KeyboardEvent) {
  if (e.key === 'Shift') {
    sprinting = false
    return
  }
  sprinting = e.shiftKey
  releaseDirection(e.key.length === 1 ? e.key.toLowerCase() : e.key)
}

function holdDirection(key: string, direction: Direction) {
  pressedDirections.delete(key)
  pressedDirections.set(key, { direction, pressedAt: now })
  // Map order gives the most recently pressed direction priority.
  held.delete(direction)
  held.set(direction, now)
}

function releaseDirection(key: string) {
  if (!pressedDirections.delete(key)) return
  // Releasing a second binding can expose an older press of the same direction.
  held.clear()
  for (const { direction, pressedAt } of pressedDirections.values()) {
    held.delete(direction)
    held.set(direction, pressedAt)
  }
}

function initTouchControls(canvas: HTMLCanvasElement) {
  const controls = required(
    document.querySelector<HTMLElement>('#touch-controls'),
    'touch controls',
  )
  controls.addEventListener('contextmenu', (event) => {
    event.preventDefault()
  })
  controls.addEventListener('click', (event) => {
    if (event.detail > 0 && event.target instanceof HTMLButtonElement) {
      canvas.focus({ preventScroll: true })
    }
  })
  for (const button of controls.querySelectorAll<HTMLButtonElement>('button')) {
    const direction = button.dataset.direction
    if (isDirection(direction)) {
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return
        unlockAudio()
        try {
          button.setPointerCapture(event.pointerId)
        } catch {
          // Synthetic or unsupported pointer events may reject capture.
        }
        if (!dialogOpen && !mapOpen) {
          holdDirection(`pointer-${event.pointerId}`, direction)
        }
        actions.push(`${direction}:step`)
      })
      for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
        button.addEventListener(eventName, (event) => {
          releaseDirection(`pointer-${event.pointerId}`)
        })
      }
      button.addEventListener('click', (event) => {
        // Native keyboard and assistive activation has no pointer press.
        if (event.detail === 0) {
          unlockAudio()
          actions.push(`${direction}:step`)
        }
      })
    } else {
      button.addEventListener('click', () => {
        const action = button.dataset.action
        if (!action) return
        unlockAudio()
        actions.push(`${action}:down`)
      })
    }
  }
  controls.hidden = false
}

function clearMovementInput() {
  pressedDirections.clear()
  held.clear()
  sprinting = false
  if (camera.follow) camera.follow.queuedTouchStep = null
}

function clearInput() {
  clearMovementInput()
  actions.length = 0
}

loadSprites()
  .then(init)
  .catch((error: unknown) => {
    console.error('Nuzlike could not start', error)
    const message = document.querySelector<HTMLElement>('#load-error')
    if (message) message.hidden = false
  })

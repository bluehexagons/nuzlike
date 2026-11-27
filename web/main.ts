const tileSize = Math.round(48 * devicePixelRatio)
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

const sounds = new Map<string, HTMLAudioElement>(
  (
    [
      ['step', new URL('../dist/sfx/step.ogg', import.meta.url), 0.3],
      ['back', new URL('../dist/sfx/back.wav', import.meta.url), 0.7],
      ['move', new URL('../dist/sfx/move.wav', import.meta.url), 0.7],
      ['pick', new URL('../dist/sfx/pick.wav', import.meta.url), 0.7],
      ['blab', new URL('../dist/sfx/blab.wav', import.meta.url), 0.7],
    ] as const
  ).map(([name, url, volume]) => {
    const audio = new Audio(url.href)
    audio.volume = volume
    return [name, audio]
  }),
)

function playSfx(name: string) {
  const audio = sounds.get(name)
  if (audio) {
    audio.currentTime = 0
    // Media support and autoplay policies vary. Sound is optional.
    void audio.play().catch(() => {})
  }
}

const imageUrls = {
  sheet: new URL('../dist/img/medstrat.png', import.meta.url),
  tiles: new URL('../dist/img/hyptosis_tiles.png', import.meta.url),
  gal: new URL('../dist/img/gal.png', import.meta.url),
  guy: new URL('../dist/img/guy.png', import.meta.url),
}
const images = new Map<string, HTMLImageElement>()

async function loadImages() {
  await Promise.all(
    Object.entries(imageUrls).map(async ([name, url]) => {
      const image = new Image()
      image.src = url.href
      await image.decode()
      images.set(name, image)
    }),
  )
}

interface Frame {
  image: HTMLCanvasElement
  duration: number
}

const spriteTemplates = new Map<string, Sprite>()
class Sprite {
  name: string
  image!: HTMLCanvasElement
  animated = false
  animating = false
  frame = 0
  start = 0
  elapsed = 0
  next = 0
  frames: Frame[] | null = null
  duration = 0
  loop = true
  constructor(name: string) {
    this.name = name
  }
  init() {
    if (this.frames !== null) {
      let d = 0
      for (let i = 0; i < this.frames.length; i++) {
        d += this.frames[i].duration
      }
      this.duration = d
    }
  }
  progress(t: number) {
    return Math.min((t - this.start + this.elapsed) / this.duration, 1)
  }
  reset(t: number) {
    this.animated = true
    this.frame = 0
    this.elapsed = 0
    this.start = t
  }
  animate(t: number) {
    if (!this.animated || this.frames === null) {
      return
    }
    if (!this.animating) {
      this.start = t
      this.animating = true
    }
    let f = this.frames[this.frame]
    while (t >= this.start + f.duration) {
      this.start += f.duration
      this.elapsed += f.duration
      this.frame++
      if (this.frame === this.frames.length) {
        if (!this.loop) {
          this.animated = false
          this.frame--
          break
        } else {
          this.elapsed = 0
          this.frame = 0
        }
      }
      f = this.frames[this.frame]
    }
    this.next = this.start + f.duration
    this.image = this.frames[this.frame].image
  }
}
function makeSprite(name: string, start: number): Sprite {
  const template = required(spriteTemplates.get(name), `sprite "${name}"`)
  if (!template.animated) {
    return template
  }
  const sprite = new Sprite(name)
  sprite.image = template.image
  sprite.frames = template.frames
  sprite.animated = true
  sprite.loop = template.loop
  sprite.duration = template.duration
  sprite.start = start
  return sprite
}

class Sheet {
  constructor(
    readonly cellSize: number,
    readonly width: number,
    readonly name: string,
    readonly sprites: string[],
  ) {}

  init() {
    const source = required(images.get(this.name), `image "${this.name}"`)
    let offset = 0
    for (const [index, definition] of this.sprites.entries()) {
      const [spec, timing] = definition.split(',')
      const [name, ...args] = spec.split(' ')
      const durations = timing?.split(' ').map(Number)
      const position =
        args.length >= 2 ? Number(args[1]) * this.width + Number(args[0]) : index + offset
      const frameCount = args.length === 1 ? Number(args[0]) : Number(args[2] ?? 0)
      if (args.length === 1) {
        offset += frameCount - 1
      }
      const sprite = new Sprite(name)
      if (frameCount > 0) {
        sprite.animated = true
        sprite.frames = Array.from({ length: frameCount }, (_, frame) => ({
          image: this.drawFrame(source, position + frame),
          duration: durations?.[frame] ?? 333,
        }))
      }
      sprite.image = sprite.frames?.[0].image ?? this.drawFrame(source, position)
      sprite.init()
      spriteTemplates.set(name, sprite)
    }
  }

  private drawFrame(source: HTMLImageElement, position: number) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = tileSize
    const ctx = required(canvas.getContext('2d'), '2D canvas context')
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(
      source,
      (position % this.width) * this.cellSize,
      Math.floor(position / this.width) * this.cellSize,
      this.cellSize,
      this.cellSize,
      0,
      0,
      tileSize,
      tileSize,
    )
    return canvas
  }
}

// sprite list can have one of two formats:
// 'name animationFrames?' or 'name x y animationFrames?'
let sheets = map<Sheet>({
  sheet: new Sheet(16, 7, 'sheet', [
    'trees 4 0',
    'water 0 24',
    'water2 0 24 4',
    'windmill 3 23 4,500 500 500 500',
    'treetest 4 0 3',
    'crate 6 5',
    'rubble 6 30',
    'fire 0 33 2',
  ]),
  tiles: new Sheet(32, 24, 'tiles', [
    'grass',
    'blank 2 1',
    'rough 5 1',
    'tree 8 0',
    'rock 10 6',
    'tallshrub_top 11 8',
    'tallshrub_bottom 11 9',
    'smallplant 14 9',
    'palm_top 15 8',
    'palm_bottom 15 9',
  ]),
  guy: new Sheet(64, 4, 'guy', [
    'guy_w_down 4,50 150 100 150',
    'guy_w_left 4,50 150 100 150',
    'guy_w_right 4,50 150 100 150',
    'guy_w_up 4,50 150 100 150',
    'guy_down 0 0,150 150 150 150',
    'guy_left 0 1,150 150 150 150',
    'guy_right 0 2,150 150 150 150',
    'guy_up 0 3,150 150 150 150',
  ]),
  gal: new Sheet(64, 4, 'gal', [
    'gal_w_down 4,50 150 100 150',
    'gal_w_left 4,50 150 100 150',
    'gal_w_right 4,50 150 100 150',
    'gal_w_up 4,50 150 100 150',
    'gal_down 0 0,150 150 150 150',
    'gal_left 0 1,150 150 150 150',
    'gal_right 0 2,150 150 150 150',
    'gal_up 0 3,150 150 150 150',
  ]),
})

let drawSprite = (t: number, ctx: CanvasRenderingContext2D, sprite: Sprite[]) => {
  for (let i = 0; i < sprite.length; i++) {
    let s = sprite[i]
    if (s.animated) {
      s.animate(t)
    }
    ctx.drawImage(s.image, 0, 0, 1, 1)
  }
}

const bgSyncTime = 0
let bgCache = new Map<string, HTMLCanvasElement>()
let getBG = (bg: Sprite[]): HTMLCanvasElement => {
  let name = bg.map((o) => o['name']).join(':')
  const cached = bgCache.get(name)
  if (cached) {
    return cached
  }
  let canvas = document.createElement('canvas')
  canvas.width = tileSize
  canvas.height = tileSize
  let ctx = required(canvas.getContext('2d'), '2D canvas context')
  ctx.imageSmoothingEnabled = false
  ctx.scale(tileSize, tileSize)
  drawSprite(bgSyncTime, ctx, bg)
  bgCache.set(name, canvas)
  return canvas
}
let mergeCache = new Map<string, Sprite>()
let mergeSprites = (sprites: Sprite[]): Sprite => {
  let name = sprites.map((o) => o['name']).join(':')
  const cached = mergeCache.get(name)
  if (cached) {
    return cached
  }
  let sprite = new Sprite(name)
  let synced = false
  let t = bgSyncTime
  sprite.reset(t)
  let frames: Frame[] = []
  let tries = 0
  while (tries < 16) {
    let canvas = document.createElement('canvas')
    canvas.width = tileSize
    canvas.height = tileSize
    let ctx = required(canvas.getContext('2d'), '2D canvas context')
    ctx.imageSmoothingEnabled = false
    ctx.scale(tileSize, tileSize)
    drawSprite(t, ctx, sprites)
    let next = Infinity
    synced = true
    for (let i = 0; i < sprites.length; i++) {
      let s = sprites[i]
      if (s.animated) {
        if (s.next < next) {
          next = s.next
        }
        if (s.frame !== 0) {
          synced = false
        }
      }
    }
    if (tries > 0 && synced) {
      break
    }
    for (let i = 0; i < sprites.length; i++) {
      let s = sprites[i]
      if (s.animated) {
        s.animate(t)
      }
    }

    frames.push({
      image: canvas,
      duration: next - t,
    })
    t = next
    tries++
  }
  sprite.frames = frames
  sprite.init()
  sprite.image = frames[0].image
  sprite.next = bgSyncTime + frames[0].duration
  mergeCache.set(name, sprite)
  return sprite
}

let isAnimated = (sprites: Sprite[]): boolean => {
  for (let i = 0; i < sprites.length; i++) {
    if (sprites[i].animated) {
      return true
    }
  }
  return false
}
let soonestTick = (sprites: Sprite[]): number => {
  if (sprites.length === 0) {
    return Infinity
  }
  let soonest = Infinity
  for (let i = 0; i < sprites.length; i++) {
    if (sprites[i].animated && sprites[i].next < soonest) {
      soonest = sprites[i].next
    }
  }
  return soonest
}
let now = bgSyncTime
class Cell {
  bgAnim: Sprite | null = null
  bgSprites: Sprite[] // considered safe to cache
  fgSprites: Sprite[] // not safe to cache
  olSprites: Sprite[] = [] // overlay sprites.. they should point to bg if animated, only drawn if fg or sprite over
  updated = true
  dirty = true
  bg!: HTMLCanvasElement
  img!: HTMLCanvasElement
  ctx: CanvasRenderingContext2D | null = null
  animated = false
  nextTick = Infinity
  nextKind = false
  passable = true
  entity: Entity | null = null
  refresh() {
    if (this.bgAnim !== null) {
      let bg = this.bgAnim.next
      let fg = soonestTick(this.fgSprites)
      this.nextKind = bg <= fg
      this.nextTick = Math.min(bg, fg)
    } else {
      this.nextKind = false
      this.nextTick = soonestTick(this.fgSprites)
    }
    this.updated = true
    this.animated = isAnimated(this.bgSprites) || isAnimated(this.fgSprites)
  }
  update(t: number) {
    if (this.bgAnim !== null && this.nextKind) {
      this.bgAnim.animate(t)
      this.bg = this.bgAnim.image
    }
    if (this.ctx === null && this.fgSprites.length > 0) {
      this.img = document.createElement('canvas')
      this.img.width = tileSize
      this.img.height = tileSize
      this.ctx = required(this.img.getContext('2d'), '2D canvas context')
      this.ctx.imageSmoothingEnabled = false
      this.ctx.scale(tileSize, tileSize)
    }
    if (this.ctx !== null) {
      this.ctx.clearRect(0, 0, 1, 1)
      this.ctx.drawImage(this.bg, 0, 0, 1, 1)
      drawSprite(t, this.ctx, this.fgSprites)
      drawSprite(t, this.ctx, this.olSprites)
    } else if (this.bgAnim !== null) {
      this.img = this.bg
    }
    this.refresh()
    this.updated = false
  }
  constructor(bg: Sprite[], fg: Sprite[]) {
    this.bgSprites = bg
    this.fgSprites = fg || []
  }
  init() {
    if (isAnimated(this.bgSprites)) {
      this.bgAnim = mergeSprites(this.bgSprites)
      this.bg = this.bgAnim.image
    } else {
      this.bg = getBG(this.bgSprites)
    }

    this.refresh()

    if (this.fgSprites.length === 0) {
      this.img = this.bg
      return
    }
    this.img = document.createElement('canvas')
    this.img.width = tileSize
    this.img.height = tileSize
    let ctx = required(this.img.getContext('2d'), '2D canvas context')
    this.ctx = ctx
    ctx.imageSmoothingEnabled = false
    ctx.scale(tileSize, tileSize)
    ctx.drawImage(this.bg, 0, 0, 1, 1)
    drawSprite(now, ctx, this.fgSprites)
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

let player_actions = map<(p: Player, t: number) => void>({
  'up:down': (p: Player) => {
    p.movePress('up')
  },
  up: (p: Player, t: number) => {
    p.move('up', t)
  },
  'left:down': (p: Player) => {
    p.movePress('left')
  },
  left: (p: Player, t: number) => {
    p.move('left', t)
  },
  'down:down': (p: Player) => {
    p.movePress('down')
  },
  down: (p: Player, t: number) => {
    p.move('down', t)
  },
  'right:down': (p: Player) => {
    p.movePress('right')
  },
  right: (p: Player, t: number) => {
    p.move('right', t)
  },
  'interact:down': (p: Player) => {
    if (p.moving) {
      return
    }
    let cell = area.cellAt(p.x + dMap[p.facing][0], p.y + dMap[p.facing][1])
    cell?.entity?.interact?.()
  },
})
let dMap: { [prop: string]: [number, number] } = {
  up: [0, -1],
  left: [-1, 0],
  down: [0, 1],
  right: [1, 0],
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
  w: number = 1
  h: number = 1
  sprite = 'gal'
  facing = 'down'
  turned = false
  moving = false
  cell: Cell | null = null
  cutoff = 0
  lastSprite = ''
  queueTurn = ''
  step = false
  constructor(x: number, y: number) {
    this.x = this.cx = this.dx = x
    this.y = this.cy = this.dy = y
  }
  setSprite(s: string) {
    if (s === this.lastSprite) {
      return
    }
    this.lastSprite = s
    this.sprites[0] = makeSprite(s, now)
    if (!this.paint) {
      const cell = required(this.cell, 'player cell')
      cell.fgSprites.length = this.cutoff
      cell.fgSprites.push(...this.sprites)
      cell.refresh()
    }
  }
  movePress(direction: string) {
    if (this.moving) {
      return
    }
    this.turned = this.facing !== direction
    this.facing = direction
    this.setSprite(this.sprite + '_' + this.facing)
  }
  move(direction: string, t: number) {
    if (this.moving) {
      this.queueTurn = direction
      return
    }
    if (this.turned) {
      if (t - (held.get(direction) || t) < 100) {
        return
      }
      this.turned = false
    }
    this.dx = this.x + dMap[direction][0]
    this.dy = this.y + dMap[direction][1]
    let dest = area.cellAt(this.dx, this.dy)
    this.facing = direction
    if (dest === null || !dest.passable) {
      if (this.paint) {
        const cell = required(area.cellAt(this.x, this.y), 'player cell')
        this.cell = cell
        this.cutoff = this.cell.fgSprites.length
        this.paint = false
        cell.fgSprites.push(...this.sprites)
      }
      this.setSprite(this.sprite + '_' + this.facing)
      return
    }
    if (!this.paint) {
      this.paint = true
      const cell = required(this.cell, 'player cell')
      cell.fgSprites.length = this.cutoff
      cell.refresh()
      this.cell = null
    }
    this.setSprite(this.sprite + '_w_' + this.facing)
    this.step = this.sprites[0].progress(t) >= 0.5
    this.sprites[0].loop = false
    this.moving = true
  }
  tick = (t: number) => {
    this.queueTurn = ''
    for (let i = 0; i < actions.length; i++) {
      player_actions.get(actions[i])?.(this, t)
    }
    if (this.moving && this.sprites[0].progress(t) >= (this.step ? 1 : 0.5)) {
      this.x = this.cx = this.dx
      this.y = this.cy = this.dy
      this.moving = false

      playSfx('step')
      if (this.queueTurn) {
        if (this.sprites[0].progress(t) === 1) {
          this.sprites[0].reset(t)
        }
        this.move(this.queueTurn, t)
        return
      } else {
        if (this.sprites[0].progress(t) === 1) {
          this.sprites[0].reset(t)
        }
      }
      if (this.paint) {
        const cell = required(area.cellAt(this.x, this.y), 'player cell')
        this.cell = cell
        this.cutoff = this.cell.fgSprites.length
        this.paint = false
        cell.fgSprites.push(...this.sprites)
      }
      this.setSprite(this.sprite + '_' + this.facing)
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
    this.cutoff = this.cell.fgSprites.length
    this.sprites = [makeSprite(this.sprite + '_' + this.facing, now)]
    cell.fgSprites.push(...this.sprites)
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
  constructor(readonly text: string) {
    super()
  }

  interact() {
    dialog(this.text)
  }
}

class CuttableTree extends Interactable {
  constructor(readonly cell: Cell) {
    super()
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

const spawn = { x: 5, y: 5 }

class Area {
  cells: Cell[] = []
  width = 0
  height = 0
  bgSprites: Sprite[]
  bg!: HTMLCanvasElement
  entities: Entity[] = []
  cellAt(x: number, y: number): Cell | null {
    if (x >= this.width || x < 0 || y >= this.height || y < 0) {
      return null
    }
    return this.cells[y * this.width + x] ?? null
  }
  constructor(bg: Sprite[]) {
    this.bgSprites = bg
  }
  init() {
    this.bg = getBG(this.bgSprites)
    let player = new Player(spawn.x, spawn.y)
    player.init()
    camera.follow = player
    this.entities.push(player)
  }
}

let area: Area

let camera = {
  x: 9,
  y: 9,
  width: 21,
  height: 14,
  follow: null as Entity | null,
}

let actions: string[] = []
let held = new Map<string, number>()
let bindings = map<string>({
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  e: 'interact',
  Enter: 'interact',
  Backspace: 'back',
  Escape: 'back',
  t: 'test',
})

let dirty = true
let tickNow = 0
interface DialogOptions {
  choice?: string[]
  callback?: (selected: number) => void
}
let dialog: (text: string, options?: DialogOptions) => void
function startRenderer() {
  const canvas = required(document.querySelector('canvas'), 'game canvas')
  canvas.width = camera.width * tileSize
  canvas.height = camera.height * tileSize
  const ctx = required(canvas.getContext('2d'), '2D canvas context')
  ctx.imageSmoothingEnabled = false
  ctx.scale(tileSize, tileSize)

  let render: (elapsed: number) => void = mapScene
  let lines: string[] = []
  let choice: string[] | null = null
  let choiceWidth = 0
  let dialogCallback: DialogOptions['callback']
  let selected = 0
  let line = 0
  let pageOffset = 0
  let pageLines = 3
  let writtenIndex = 0
  let writtenWidth = 0
  let textDelay = 7
  let lastWrote = 0
  let fontSize = (tileSize * 0.7) | 0
  let lineSize = (tileSize * 0.75) | 0
  let animating = true
  let paintMore = () => {
    if (line < lines.length) {
      ctx.fillStyle = 'rgb(28, 28, 28)'
      ctx.fillRect(camera.width - 0.5, camera.height - 0.5, 0.2, 0.2)
    } else if (choice !== null) {
      // choice at the end of the dialog
      selected = 0
      ctx.strokeStyle = 'rgb(55, 55, 55)'
      ctx.lineWidth = 0.1
      ctx.fillStyle = 'rgb(230, 230, 230)'
      ctx.save()
      ctx.scale(1 / tileSize, 1 / tileSize)
      ctx.strokeRect(
        camera.width * tileSize - choiceWidth - 2.5,
        (camera.height - 5.6) * tileSize,
        choiceWidth,
        choice.length * fontSize + 0.4,
      )
      ctx.fillRect(
        camera.width * tileSize - choiceWidth - 2.5,
        (camera.height - 5.6) * tileSize,
        choiceWidth,
        choice.length * fontSize + 0.4,
      )
      ctx.font = fontSize + 'px sans-serif'
      ctx.textBaseline = 'top'
      ctx.fillStyle = 'rgb(28, 28, 28)'
      for (let i = 0; i < choice.length; i++) {
        ctx.fillText(
          choice[i],
          camera.width * tileSize - choiceWidth + 7.5,
          i * fontSize + (camera.height - 5.5) * tileSize - 5,
        )
      }
      ctx.restore()
      paintSelect()
    }
  }
  let paintSelect = () => {
    ctx.save()
    ctx.scale(1 / tileSize, 1 / tileSize)
    const currentChoice = required(choice, 'dialog choices')
    let bx = camera.width * tileSize - choiceWidth
    let by = selected * fontSize + (camera.height - 5.5) * tileSize + fontSize * 0.5 - 5
    ctx.fillStyle = 'rgb(230, 230, 230)'
    ctx.fillRect(
      bx - 1,
      (camera.height - 5.6) * tileSize,
      10,
      currentChoice.length * fontSize + 0.4,
    )
    ctx.fillStyle = 'rgb(33, 33, 33)'
    ctx.beginPath()
    ctx.moveTo(bx, by - 5)
    ctx.lineTo(bx, by + 5)
    ctx.lineTo(bx + 7.5, by)
    ctx.fill()
    ctx.restore()
  }
  let nextBlab = 0
  let blabDelay = 100
  function textScene() {
    const textNow = performance.now()
    for (let i = 0; i < actions.length; i++) {
      if (actions[i] === 'back:down') {
        closeDialog(-1)
        return
      }
      if (actions[i] === 'interact:down') {
        if (animating) {
          ctx.save()
          ctx.scale(1 / tileSize, 1 / tileSize)
          ctx.font = fontSize + 'px sans-serif'
          ctx.textBaseline = 'top'
          ctx.fillStyle = 'rgb(28, 28, 28)'
          ctx.fillText(
            lines[line].substr(writtenIndex),
            1 * tileSize + writtenWidth,
            (camera.height - 2.5) * tileSize + lineSize * (line - pageOffset),
          )
          line++
          while (line < lines.length && line - pageOffset < pageLines) {
            ctx.fillText(
              lines[line],
              1 * tileSize,
              (camera.height - 2.5) * tileSize + lineSize * (line - pageOffset),
            )
            line++
          }
          animating = false
          ctx.restore()
          paintMore()
        } else if (line < lines.length) {
          animating = true
          pageOffset += pageLines
          writtenWidth = 0
          writtenIndex = 0
          lastWrote = textNow
          nextBlab = textNow + blabDelay
          ctx.fillStyle = 'rgb(230, 230, 230)'
          ctx.fillRect(0.1, camera.height - 2.6, camera.width - 0.2, 2.5)
        } else {
          closeDialog(choice ? selected : -1)
          return
        }
        playSfx('move')
        actions.splice(0, i + 1)
        return
      } else if (!animating && choice !== null) {
        if (actions[i] === 'up:down') {
          selected--
          if (selected < 0) {
            selected = choice.length + selected
          }
          paintSelect()
          playSfx('move')
        } else if (actions[i] === 'down:down') {
          selected = (selected + 1) % choice.length
          paintSelect()
          playSfx('move')
        }
      }
    }
    actions.length = 0
    if (animating) {
      let n = Math.floor((textNow - lastWrote) / textDelay)
      if (n <= 0) {
        return
      }
      lastWrote += n * textDelay
      if (writtenIndex < lines[line].length) {
        let s = lines[line].substr(writtenIndex, n)
        ctx.save()
        ctx.scale(1 / tileSize, 1 / tileSize)
        ctx.font = fontSize + 'px sans-serif'
        ctx.textBaseline = 'top'
        ctx.fillStyle = 'rgb(28, 28, 28)'
        ctx.fillText(
          s,
          1 * tileSize + writtenWidth,
          (camera.height - 2.5) * tileSize + lineSize * (line - pageOffset),
        )
        writtenWidth += ctx.measureText(s).width
        writtenIndex += n
        ctx.restore()
      } else {
        writtenIndex = 0
        writtenWidth = 0
        line++
      }
      if (line >= lines.length || line - pageOffset >= pageLines) {
        animating = false
        paintMore()
      }
      if (textNow > nextBlab) {
        playSfx('blab')
        nextBlab = textNow + blabDelay
      }
    }
  }
  let wordsre = /[^ -]+[ -]*/g
  function closeDialog(selection: number) {
    render = mapScene
    dirty = true
    actions.length = 0
    dialogCallback?.(selection)
    playSfx(selection < 0 ? 'back' : 'pick')
  }
  function dialogSetup() {
    const textNow = performance.now()
    paintMap()
    ctx.strokeStyle = 'rgb(55, 55, 55)'
    ctx.lineWidth = 0.1
    ctx.strokeRect(0.1, camera.height - 2.6, camera.width - 0.2, 2.5)
    ctx.fillStyle = 'rgb(230, 230, 230)'
    ctx.fillRect(0.1, camera.height - 2.6, camera.width - 0.2, 2.5)
    writtenIndex = 0
    writtenWidth = 0
    animating = true
    pageOffset = 0

    line = 0
    lastWrote = textNow

    render = textScene
    nextBlab = textNow
  }
  dialog = (allText, options) => {
    choice = options?.choice ?? null
    dialogCallback = options?.callback

    ctx.save()
    // scaling to measure text
    ctx.scale(1 / tileSize, 1 / tileSize)
    ctx.font = fontSize + 'px sans-serif'
    ctx.textBaseline = 'top'
    ctx.fillStyle = 'rgb(28, 28, 28)'

    let splitText = allText.split('\n')
    lines.length = 0
    for (let i = 0; i < splitText.length; i++) {
      let text = splitText[i]
      let aword = wordsre.exec(text)
      let lineStart = 0
      let lineWidth = 0
      let chars = 0
      let wrapAt = (camera.width - 2) * tileSize

      // word wrap for the dialog
      while (aword !== null) {
        let [word] = aword
        let w = ctx.measureText(word).width
        if (lineWidth + w > wrapAt) {
          if (word.endsWith(' ')) {
            // if it ends in whitespace, see if it can fit at the end of current line without whitespace included
            let tw = ctx.measureText(word.trim()).width
            if (lineWidth + tw <= wrapAt) {
              chars += word.length
              lines.push(text.substring(lineStart, chars).trim())
              lineWidth = 0
              lineStart = chars
              aword = wordsre.exec(text)
              continue
            }
          }
          lines.push(text.substring(lineStart, chars).trim())
          lineStart = chars
          lineWidth = 0
        }
        chars += word.length
        lineWidth += w
        aword = wordsre.exec(text)
      }
      if (lineStart !== text.length) {
        lines.push(text.substring(lineStart, chars).trim())
      }
    }

    if (lines.length === 0) lines.push('')

    // measure widest choice
    if (choice !== null) {
      choiceWidth = 0
      for (let i = 0; i < choice.length; i++) {
        let l = ctx.measureText(choice[i]).width
        if (l > choiceWidth) {
          choiceWidth = l
        }
      }
    }
    choiceWidth += 15

    ctx.restore()
    render = dialogSetup
  }

  let paintMap = () => {
    let x1 = Math.floor(camera.x - camera.width / 2 + 0.5)
    let x2 = Math.floor(camera.x + camera.width / 2 + 0.5)
    let y1 = Math.floor(camera.y - camera.height / 2)
    let y2 = Math.floor(camera.y + camera.height / 2)
    let ox = camera.x - Math.floor(camera.x)
    let px = Math.floor(ox * tileSize)
    let oy = camera.y - Math.floor(camera.y)
    let py = Math.floor(oy * tileSize)
    ctx.translate(-x1 - ox, -y1 - oy)

    for (let x = x1; x <= x2; x++) {
      for (let y = y1; y <= y2; y++) {
        let i = y * area.width + x
        let img = area.bg
        if (x >= 0 && x < area.width && y >= 0 && y < area.height) {
          let cell = area.cells[i]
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
        } else if (!dirty) {
          continue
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
    for (let i = 0; i < area.entities.length; i++) {
      let e = area.entities[i]
      if (e.paint) {
        for (let j = 0; j < e.sprites.length; j++) {
          e.sprites[j].animate(now)
          ctx.drawImage(e.sprites[j].image, e.x, e.y, e.w, e.h)
        }
        for (let x = Math.floor(e.x); x <= Math.ceil(e.x); x++) {
          for (let y = Math.floor(e.y); y <= Math.ceil(e.y); y++) {
            let cell = area.cellAt(x, y)
            if (cell === null) {
              continue
            }
            for (let j = 0; j < cell.olSprites.length; j++) {
              ctx.drawImage(cell.olSprites[j].image, x, y, 1, 1)
            }
          }
        }
      }
    }

    dirty = false
    ctx.translate(x1 + ox, y1 + oy)
  }

  function mapScene(elapsed: number) {
    now += elapsed
    while (tickNow + tickTime <= now) {
      tickNow += tickTime
      let direction: string | undefined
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

    for (let i = 0; i < area.entities.length; i++) {
      let e = area.entities[i]
      if (e.paint) {
        let x1 = Math.floor(e.x)
        let x2 = Math.ceil(e.x)
        let y1 = Math.floor(e.y)
        let y2 = Math.ceil(e.y)
        for (let x = x1; x <= x2; x++) {
          for (let y = y1; y <= y2; y++) {
            const cell = area.cellAt(x, y)
            if (cell) cell.dirty = true
          }
        }
        e.draw?.(now)
      }
    }
    if (camera.follow !== null) {
      if (camera.x !== camera.follow.x || camera.y !== camera.follow.y + 0.5) {
        camera.x = camera.follow.x
        camera.y = camera.follow.y + 0.5
        dirty = true
      }
    }
    paintMap()
  }
  let previousFrame: number | undefined
  function frame(timestamp: number) {
    const elapsed = Math.min(timestamp - (previousFrame ?? timestamp), 100)
    previousFrame = timestamp
    render(elapsed)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

let init = () => {
  for (const s of sheets.values()) {
    s.init()
  }
  area = new Area([makeSprite('grass', now), makeSprite('rock', now)])
  area.width = 21
  area.height = 14
  const spawnIndex = spawn.y * area.width + spawn.x
  for (let i = 0; i < area.width * area.height; i++) {
    let bg = [] as Sprite[]
    let fg = [] as Sprite[]
    let cell = new Cell(bg, fg)
    // Keep the starting tile and at least one way out clear.
    const canBlock = i !== spawnIndex && i !== spawnIndex + 1
    const terrain = Math.random()
    if (terrain < 0.4) {
      bg.push(makeSprite('blank', now))
    } else if (terrain < 0.46) {
      bg.push(makeSprite('rough', now))
    } else if (terrain < 0.514) {
      bg.push(makeSprite('smallplant', now))
    } else if (canBlock && i >= area.width && terrain < 0.5626) {
      let s = makeSprite('tallshrub_top', now)
      area.cells[i - area.width].olSprites.push(s)
      area.cells[i - area.width].bgSprites.push(s)
      bg.push(makeSprite('tallshrub_bottom', now))
      cell.passable = false
    } else if (canBlock && i >= area.width && terrain < 0.60634) {
      let s = makeSprite('palm_top', now)
      area.cells[i - area.width].bgSprites.push(s)
      area.cells[i - area.width].olSprites.push(s)

      bg.push(makeSprite('palm_bottom', now))
      cell.passable = false
    } else {
      bg.push(makeSprite('grass', now))
    }
    if (canBlock && cell.passable) {
      if (Math.random() < 0.08) {
        cell.entity = new CuttableTree(cell)
      } else if (Math.random() < 0.01) {
        bg.push(makeSprite('windmill', now))
        cell.passable = false
        cell.entity = new Billboard('This is a... windmill?')
      }
    }
    area.cells.push(cell)
  }
  area.cells.forEach((c) => c.init()) // doing this here in case I clean up the test area a bit after first generation
  area.init()
  startRenderer()
  addEventListener('keydown', keyDown)
  addEventListener('keyup', keyUp)
  addEventListener('blur', clearInput)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInput()
  })
}
;(window as Window & { pan?: (x: number, y: number) => void }).pan = function (
  x: number,
  y: number,
) {
  camera.x += x
  camera.y += y
  dirty = true
}
let kz: { [p: string]: [number, number] } = {
  i: [0, -0.1],
  j: [-0.1, 0],
  k: [0, 0.1],
  l: [0.1, 0],
}
let handlers = map<() => void>({
  test: () => {
    dialog(
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
    )
  },
})
function keyDown(e: KeyboardEvent) {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
  const name = bindings.get(k)
  if (name) {
    e.preventDefault()
    if (e.repeat) return
    if (Object.hasOwn(dMap, name)) held.set(name, now)
    actions.push(name + ':down')
    handlers.get(name)?.()
  }
  if (Object.hasOwn(kz, k)) {
    camera.x += kz[k][0]
    camera.y += kz[k][1]
    dirty = true
  }
}
function keyUp(e: KeyboardEvent) {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
  const name = bindings.get(key)
  if (name) held.delete(name)
}
function clearInput() {
  held.clear()
  actions.length = 0
}
loadImages()
  .then(init)
  .catch((error: unknown) => {
    console.error('Nuzlike could not start', error)
    const message = document.querySelector<HTMLElement>('#load-error')
    if (message) message.hidden = false
  })

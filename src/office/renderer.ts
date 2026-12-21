import { OFFICE_CATALOG } from './catalog'
import { footprint, iso, roomOrigin, roomPolygons, sortForDraw } from './geometry'
import type { OfficeLayout, LayoutObject, LayoutWorker } from './layout'

const PAL = { outline: '#2B1813', woodLight: '#BB894D', wood: '#97623B', woodDark: '#683828', woodDeep: '#3C221A', floorA: '#E8C48A', floorB: '#C38F57', wall: '#2F2A4A', wallShade: '#241F3A', glass: '#FAECA9', glassBottom: '#E2B670', frame: '#BC8148', equipment: '#D2AE77', equipmentShade: '#B48C5E', screen: '#2E4A3A', screenText: '#8FE3A0', lamp: '#F6DD5B', lampShade: '#DA9242', leaf: '#6E7B3A', leafDark: '#4F5A2A', pot: '#A4552B', chair: '#30211B', chairLight: '#453429' }
const LOGICAL_WIDTH = 1024
const LOGICAL_HEIGHT = 720

type Point = { x: number; y: number }
type CanvasObject = LayoutObject & { layer?: number }

const polygon = (ctx: CanvasRenderingContext2D, points: Point[], fill: string, stroke?: string, width = 1) => { ctx.beginPath(); points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke() } }
const line = (ctx: CanvasRenderingContext2D, points: Point[], color: string, width = 1) => { ctx.beginPath(); points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke() }
const rect = (ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, fill: string, stroke?: string, lineWidth = 1) => { ctx.fillStyle = fill; ctx.fillRect(x, y, width, height); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.strokeRect(x, y, width, height) } }
const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number, fill: string, stroke?: string) => { ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke() } }
const shadow = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) => { ctx.save(); ctx.globalAlpha = .3; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore() }

function drawFloor(ctx: CanvasRenderingContext2D, layout: OfficeLayout, origin: Point) {
  const { floor } = roomPolygons(layout.grid.w, layout.grid.h, origin)
  polygon(ctx, floor, PAL.woodDark)
  for (let gy = 0; gy < layout.grid.h; gy += 1) for (let gx = 0; gx < layout.grid.w; gx += 1) {
    const tile = [iso(gx, gy, 0, origin), iso(gx + 1, gy, 0, origin), iso(gx + 1, gy + 1, 0, origin), iso(gx, gy + 1, 0, origin)]
    polygon(ctx, tile, (gx + gy) % 2 ? PAL.floorB : PAL.floorA, '#A87340', 1)
  }
  line(ctx, [...floor, floor[0]], PAL.woodDark, 8)
}

function drawWallSegment(ctx: CanvasRenderingContext2D, side: 'ne' | 'nw', index: number, kind: string, origin: Point) {
  const p0 = side === 'ne' ? iso(index, 0, 0, origin) : iso(0, index, 0, origin)
  const p1 = side === 'ne' ? iso(index + 1, 0, 0, origin) : iso(0, index + 1, 0, origin)
  const p1Top = side === 'ne' ? iso(index + 1, 0, 128, origin) : iso(0, index + 1, 128, origin)
  const p0Top = side === 'ne' ? iso(index, 0, 128, origin) : iso(0, index, 128, origin)
  polygon(ctx, [p0, p1, p1Top, p0Top], side === 'ne' ? PAL.wall : PAL.wallShade, PAL.outline, 1)
  line(ctx, [p0, p1], PAL.woodDark, 8); line(ctx, [p0Top, p1Top], PAL.wood, 4)
  if (kind === 'window') drawWindow(ctx, side, index, origin)
  if (kind === 'door') drawDoor(ctx, side, index, origin)
}

function drawWindow(ctx: CanvasRenderingContext2D, side: 'ne' | 'nw', index: number, origin: Point) {
  const a = side === 'ne' ? iso(index + .18, 0, 35, origin) : iso(0, index + .18, 35, origin)
  const b = side === 'ne' ? iso(index + .82, 0, 35, origin) : iso(0, index + .82, 35, origin)
  const c = side === 'ne' ? iso(index + .82, 0, 106, origin) : iso(0, index + .82, 106, origin)
  const d = side === 'ne' ? iso(index + .18, 0, 106, origin) : iso(0, index + .18, 106, origin)
  polygon(ctx, [a, b, c, d], PAL.glass, PAL.frame, 3)
  const mid = side === 'ne' ? iso(index + .5, 0, 35, origin) : iso(0, index + .5, 35, origin)
  const midTop = side === 'ne' ? iso(index + .5, 0, 106, origin) : iso(0, index + .5, 106, origin)
  line(ctx, [mid, midTop], PAL.frame, 3)
  line(ctx, [d, c], '#E2B670', 2)
  for (let i = 0; i < 6; i += 1) { const t = side === 'ne' ? iso(index + .2 + i * .1, 0, 95, origin) : iso(0, index + .2 + i * .1, 95, origin); line(ctx, [t, { x: t.x, y: t.y + 8 }], PAL.frame, 2) }
}

function drawDoor(ctx: CanvasRenderingContext2D, side: 'ne' | 'nw', index: number, origin: Point) {
  const a = side === 'ne' ? iso(index + .15, 0, 0, origin) : iso(0, index + .15, 0, origin)
  const b = side === 'ne' ? iso(index + .85, 0, 0, origin) : iso(0, index + .85, 0, origin)
  const c = side === 'ne' ? iso(index + .85, 0, 112, origin) : iso(0, index + .85, 112, origin)
  const d = side === 'ne' ? iso(index + .15, 0, 112, origin) : iso(0, index + .15, 112, origin)
  polygon(ctx, [a, b, c, d], PAL.woodDeep, PAL.frame, 3)
  const handle = side === 'ne' ? iso(index + .72, 0, 52, origin) : iso(0, index + .72, 52, origin)
  ctx.fillStyle = PAL.lamp; ctx.fillRect(handle.x - 2, handle.y - 2, 4, 4)
}

function drawWallShelf(ctx: CanvasRenderingContext2D, gx: number, origin: Point) {
  const p = iso(gx + .08, 0, 0, origin); const x = p.x - 21; const y = p.y - 114
  rect(ctx, x + 5, y + 5, 42, 112, PAL.woodDeep, PAL.outline, 3); rect(ctx, x, y, 42, 8, PAL.wood, PAL.outline, 2)
  for (let row = 0; row < 4; row += 1) { const top = y + 16 + row * 24; rect(ctx, x + 5, top, 32, 18, PAL.woodDeep); const colors = ['#4F6B4A', '#4A5E73', '#8A3A2A', '#B08A4A']; for (let book = 0; book < 4; book += 1) rect(ctx, x + 8 + book * 7, top + 2, 4, 13, colors[(row + book) % colors.length]) }
}

function drawCompanySign(ctx: CanvasRenderingContext2D, gx: number, origin: Point) {
  const p = iso(gx, 0, 92, origin); const x = p.x - 118; const y = p.y - 38
  roundRect(ctx, x, y, 218, 68, 3, '#141628', PAL.frame); ctx.fillStyle = '#A9A7B3'; ctx.font = '8px monospace'; ctx.fillText('PRIVATE TRADING OFFICE', x + 10, y + 15); ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif'; ctx.fillText('JESÚS ANGUITA', x + 10, y + 39); ctx.fillStyle = '#F0BE3C'; ctx.font = 'bold 19px sans-serif'; ctx.fillText('CAPITAL', x + 10, y + 60)
}

function drawDesk(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) {
  const a = iso(item.gx, item.gy, 25, origin); const b = iso(item.gx + 2, item.gy, 25, origin); const c = iso(item.gx + 2, item.gy + 1, 25, origin); const d = iso(item.gx, item.gy + 1, 25, origin)
  const bottomC = iso(item.gx + 2, item.gy + 1, 0, origin); const bottomD = iso(item.gx, item.gy + 1, 0, origin)
  const wood = item.color ?? PAL.woodLight
  polygon(ctx, [a, b, c, d], wood, PAL.outline, 2); polygon(ctx, [d, c, bottomC, bottomD], PAL.wood, PAL.outline, 2); polygon(ctx, [b, c, bottomC, iso(item.gx + 2, item.gy, 0, origin)], PAL.woodDark, PAL.outline, 2)
  const front = iso(item.gx + .5, item.gy + .98, 12, origin); rect(ctx, front.x - 17, front.y - 3, 25, 16, PAL.woodDark, PAL.outline, 1); rect(ctx, front.x - 9, front.y + 4, 5, 2, '#E0B56B')
}

function drawChair(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) {
  const p = iso(item.gx + .5, item.gy + .5, 0, origin); const chair = item.color ?? PAL.chair
  shadow(ctx, p.x, p.y + 4, 20, 6); rect(ctx, p.x - 12, p.y - 35, 24, 21, chair, PAL.outline, 2); rect(ctx, p.x - 15, p.y - 16, 30, 11, PAL.chairLight, PAL.outline, 2); line(ctx, [{ x: p.x, y: p.y - 5 }, { x: p.x, y: p.y + 9 }], chair, 3); line(ctx, [{ x: p.x - 14, y: p.y + 10 }, { x: p.x + 14, y: p.y + 10 }], chair, 2)
}

function drawMonitor(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) {
  const p = iso(item.gx + .5, item.gy + .5, 58, origin); rect(ctx, p.x - 14, p.y - 13, 28, 22, PAL.equipment, PAL.outline, 2); rect(ctx, p.x - 10, p.y - 9, 20, 14, PAL.screen, '#432C22', 1); ctx.strokeStyle = PAL.screenText; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x - 8, p.y + 1); ctx.lineTo(p.x - 3, p.y - 3); ctx.lineTo(p.x + 1, p.y - 1); ctx.lineTo(p.x + 7, p.y - 7); ctx.stroke(); rect(ctx, p.x - 3, p.y + 9, 6, 5, PAL.equipmentShade); rect(ctx, p.x - 9, p.y + 14, 18, 3, PAL.equipmentShade)
}

function drawKeyboard(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) { const p = iso(item.gx + .5, item.gy + .5, 33, origin); polygon(ctx, [{ x: p.x - 11, y: p.y }, { x: p.x + 10, y: p.y }, { x: p.x + 7, y: p.y + 5 }, { x: p.x - 9, y: p.y + 5 }], PAL.equipment, PAL.outline, 1); for (let i = 0; i < 4; i += 1) rect(ctx, p.x - 7 + i * 4, p.y + 1, 2, 1, '#EBD3A2') }
function drawLamp(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) { const p = iso(item.gx + .5, item.gy + .5, 38, origin); const lamp = item.color ?? PAL.lamp; ctx.fillStyle = 'rgba(255,233,160,.25)'; ctx.beginPath(); ctx.arc(p.x, p.y + 7, 24, 0, Math.PI * 2); ctx.fill(); polygon(ctx, [{ x: p.x - 8, y: p.y - 8 }, { x: p.x + 8, y: p.y - 8 }, { x: p.x + 5, y: p.y + 2 }, { x: p.x - 5, y: p.y + 2 }], lamp, PAL.lampShade, 1); line(ctx, [{ x: p.x, y: p.y + 2 }, { x: p.x, y: p.y + 11 }], PAL.lampShade, 2); line(ctx, [{ x: p.x - 5, y: p.y + 11 }, { x: p.x + 5, y: p.y + 11 }], PAL.lampShade, 2) }
function drawPlant(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) { const p = iso(item.gx + .5, item.gy + .5, 0, origin); shadow(ctx, p.x, p.y + 5, 17, 5); polygon(ctx, [{ x: p.x - 10, y: p.y - 2 }, { x: p.x + 10, y: p.y - 2 }, { x: p.x + 7, y: p.y + 14 }, { x: p.x - 7, y: p.y + 14 }], PAL.pot, PAL.woodDark, 1); line(ctx, [{ x: p.x, y: p.y }, { x: p.x, y: p.y - 28 }], PAL.woodDark, 2); for (const [dx, dy, color] of [[-8, -25, PAL.leafDark], [8, -26, PAL.leaf], [-2, -36, PAL.leaf], [14, -15, PAL.leafDark] ] as Array<[number, number, string]>) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(p.x + dx, p.y + dy, 9, 5, dx < 0 ? -.4 : .4, 0, Math.PI * 2); ctx.fill() } }
function drawSofa(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) { const p = iso(item.gx + 1.5, item.gy + .5, 0, origin); const sofa = item.color ?? '#405875'; shadow(ctx, p.x, p.y + 5, 37, 7); rect(ctx, p.x - 32, p.y - 20, 64, 19, sofa, PAL.outline, 2); rect(ctx, p.x - 29, p.y - 35, 18, 19, '#536A87', PAL.outline, 2); rect(ctx, p.x + 11, p.y - 35, 18, 19, '#536A87', PAL.outline, 2); line(ctx, [{ x: p.x - 23, y: p.y }, { x: p.x - 23, y: p.y + 11 }], PAL.outline, 3); line(ctx, [{ x: p.x + 23, y: p.y }, { x: p.x + 23, y: p.y + 11 }], PAL.outline, 3) }
function drawCoffeeTable(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) { const p = iso(item.gx + 1, item.gy + .5, 0, origin); polygon(ctx, [{ x: p.x - 26, y: p.y - 5 }, { x: p.x, y: p.y - 16 }, { x: p.x + 26, y: p.y - 5 }, { x: p.x, y: p.y + 7 }], PAL.woodLight, PAL.outline, 2); line(ctx, [{ x: p.x, y: p.y + 7 }, { x: p.x, y: p.y + 17 }], PAL.woodDark, 2) }
function drawRug(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) { const points = [iso(item.gx, item.gy, 2, origin), iso(item.gx + 4, item.gy, 2, origin), iso(item.gx + 4, item.gy + 3, 2, origin), iso(item.gx, item.gy + 3, 2, origin)]; polygon(ctx, points, '#7A4A3A', '#4D2B26', 2); line(ctx, [points[0], points[2]], '#A86C4A', 1); line(ctx, [points[1], points[3]], '#A86C4A', 1) }
function drawCooler(ctx: CanvasRenderingContext2D, item: LayoutObject, origin: Point) { const p = iso(item.gx + .5, item.gy + .5, 0, origin); rect(ctx, p.x - 10, p.y - 27, 20, 28, '#D7E4DE', PAL.outline, 2); ctx.fillStyle = '#5CA4C4'; ctx.beginPath(); ctx.arc(p.x, p.y - 35, 10, Math.PI, 0); ctx.fill(); rect(ctx, p.x - 4, p.y - 5, 8, 3, '#6F9DB2') }

const SPRITE_SCALE = .86

function drawWorker(ctx: CanvasRenderingContext2D, worker: LayoutWorker, origin: Point, frame: number) {
  const p = iso(worker.gx + .5, worker.gy + .55, 0, origin)
  const moving = worker.activity === 'walk'
  const step = moving && frame % 2 ? 3 : 0
  shadow(ctx, p.x, p.y + 2, 16, 4)
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(SPRITE_SCALE, SPRITE_SCALE)
  const x = -15; const y = -66
  rect(ctx, x + 5, y, 20, 20, worker.skin, PAL.outline, 2)
  rect(ctx, x + 2, y - 2, 26, 9, worker.hair, PAL.outline, 2)
  rect(ctx, x + 8, y + 10, 2, 2, '#211A1B'); rect(ctx, x + 18, y + 10, 2, 2, '#211A1B')
  if (worker.face === 'glasses') { line(ctx, [{ x: x + 6, y: y + 12 }, { x: x + 13, y: y + 12 }], '#24364A', 1); line(ctx, [{ x: x + 15, y: y + 12 }, { x: x + 22, y: y + 12 }], '#24364A', 1); line(ctx, [{ x: x + 13, y: y + 12 }, { x: x + 15, y: y + 12 }], '#24364A', 1) }
  if (worker.face === 'beard') rect(ctx, x + 10, y + 15, 8, 4, worker.hair, undefined, 0)
  if (worker.face === 'smile') line(ctx, [{ x: x + 11, y: y + 17 }, { x: x + 17, y: y + 17 }], '#B45E51', 1)
  const shirt = worker.shirt
  rect(ctx, x + 3, y + 22, 24, 23, shirt, PAL.outline, 2)
  if (worker.outfit === 'jacket') { line(ctx, [{ x: x + 15, y: y + 23 }, { x: x + 15, y: y + 45 }], '#E7C47E', 1); rect(ctx, x + 10, y + 27, 3, 3, '#E7C47E') }
  if (worker.outfit === 'hoodie') { line(ctx, [{ x: x + 7, y: y + 24 }, { x: x + 15, y: y + 30 }, { x: x + 23, y: y + 24 }], worker.accent, 2); line(ctx, [{ x: x + 12, y: y + 35 }, { x: x + 18, y: y + 35 }], worker.accent, 1) }
  rect(ctx, x + 9, y + 25, 7, 3, worker.accent)
  rect(ctx, x + 1, y + 26, 7, 16, worker.skin, PAL.outline, 2); rect(ctx, x + 25, y + 26, 7, 16, worker.skin, PAL.outline, 2)
  rect(ctx, x + 7, y + 44 + step, 8, 16, '#29364E', PAL.outline, 2); rect(ctx, x + 18, y + 44 - step, 8, 16, '#29364E', PAL.outline, 2)
  ctx.restore()
}

function drawPlayer(ctx: CanvasRenderingContext2D, layout: OfficeLayout, origin: Point, frame: number, moving: boolean) {
  const [gx, gy] = layout.player.spawn; const p = iso(gx + .5, gy + .5, 0, origin); const step = moving && frame % 2 ? 2 : 0
  shadow(ctx, p.x, p.y + 3, 18, 5)
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(SPRITE_SCALE, SPRITE_SCALE)
  const x = -15; const y = -92
  rect(ctx, x + 5, y, 20, 21, '#E2A883', PAL.outline, 2); rect(ctx, x + 2, y - 2, 26, 9, '#1D273B', PAL.outline, 2)
  rect(ctx, x + 8, y + 11, 2, 2, '#211A1B'); rect(ctx, x + 18, y + 11, 2, 2, '#211A1B')
  rect(ctx, x + 3, y + 23, 24, 29, '#54D1B3', PAL.outline, 2); line(ctx, [{ x: x + 15, y: y + 25 }, { x: x + 15, y: y + 50 }], '#B9F2DF', 1)
  rect(ctx, x + 1, y + 27, 7, 18, '#E2A883', PAL.outline, 2); rect(ctx, x + 25, y + 27, 7, 18, '#E2A883', PAL.outline, 2)
  rect(ctx, x + 7, y + 51 + step, 8, 25, '#29364E', PAL.outline, 2); rect(ctx, x + 18, y + 51 - step, 8, 25, '#29364E', PAL.outline, 2)
  ctx.restore()
}

function drawObject(ctx: CanvasRenderingContext2D, object: CanvasObject, origin: Point) {
  switch (object.type) { case 'desk': drawDesk(ctx, object, origin); break; case 'chair': drawChair(ctx, object, origin); break; case 'monitor': case 'screen': drawMonitor(ctx, object, origin); break; case 'keyboard': drawKeyboard(ctx, object, origin); break; case 'lamp': drawLamp(ctx, object, origin); break; case 'plant': drawPlant(ctx, object, origin); break; case 'sofa': drawSofa(ctx, object, origin); break; case 'coffee_table': drawCoffeeTable(ctx, object, origin); break; case 'rug': drawRug(ctx, object, origin); break; case 'water_cooler': drawCooler(ctx, object, origin); break; }
}

function drawLabels(ctx: CanvasRenderingContext2D, layout: OfficeLayout, origin: Point) {
  ctx.font = 'bold 12px sans-serif'
  const occupied: Array<{ x: number; y: number; w: number; h: number }> = []
  for (const worker of layout.workers) {
    const p = iso(worker.gx + .5, worker.gy + .5, 75, origin); const width = Math.max(92, ctx.measureText(worker.label).width + 16); let x = p.x - width / 2; let y = p.y - 28
    while (occupied.some((box) => x < box.x + box.w && x + width > box.x && y < box.y + box.h && y + 23 > box.y)) y -= 25
    occupied.push({ x, y, w: width, h: 23 }); roundRect(ctx, x, y, width, 18, 4, '#141628', worker.accent || '#3B3B50'); ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(worker.label, x + width / 2, y + 13); polygon(ctx, [{ x: p.x - 5, y: y + 18 }, { x: p.x + 5, y: y + 18 }, { x: p.x, y: y + 24 }], '#141628'); ctx.textAlign = 'left'
  }
  const player = iso(layout.player.spawn[0] + .5, layout.player.spawn[1] + .5, 98, origin); roundRect(ctx, player.x - 30, player.y - 30, 60, 19, 4, '#141628', '#3B3B50'); ctx.fillStyle = '#F0BE3C'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('JESÚS', player.x, player.y - 17); ctx.textAlign = 'left'
}

export interface RenderOptions { editing: boolean; selectedId: string | null; selectedWorkerId: string | null; previewCell: { gx: number; gy: number } | null; frame: number; playerMoving: boolean }

export function drawScene(ctx: CanvasRenderingContext2D, layout: OfficeLayout, options: RenderOptions) {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT); ctx.fillStyle = '#0D0E18'; ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT)
  const origin = roomOrigin(layout.grid.w, layout.grid.h, LOGICAL_WIDTH, LOGICAL_HEIGHT)
  drawFloor(ctx, layout, origin)
  layout.walls.nw.forEach((wall, index) => drawWallSegment(ctx, 'nw', wall.gy ?? index, wall.kind, origin)); layout.walls.ne.forEach((wall, index) => drawWallSegment(ctx, 'ne', wall.gx ?? index, wall.kind, origin))
  layout.objects.filter((object) => object.type === 'bookshelf').forEach((object) => drawWallShelf(ctx, object.gx, origin))
  layout.objects.filter((object) => object.type === 'sign_logo').forEach((object) => drawCompanySign(ctx, object.gx, origin))
  const sceneItems: Array<{ item: CanvasObject; w: number; h: number }> = layout.objects.filter((object) => !['bookshelf', 'sign_logo', 'whiteboard'].includes(object.type)).map((object) => { const size = footprint(object.type, object.rotation, OFFICE_CATALOG); return { item: object, w: Math.max(1, size.w), h: Math.max(1, size.h) } })
  layout.workers.forEach((worker) => sceneItems.push({ item: { id: worker.id, type: 'worker', gx: worker.gx, gy: worker.gy, rotation: 0, layer: 1 }, w: 1, h: 1 }))
  sceneItems.push({ item: { id: 'player', type: 'player', gx: layout.player.spawn[0], gy: layout.player.spawn[1], rotation: 0, layer: 2 }, w: 1, h: 1 })
  for (const entry of sortForDraw(sceneItems)) { if (entry.item.type === 'worker') drawWorker(ctx, layout.workers.find((worker) => worker.id === entry.item.id)!, origin, options.frame); else if (entry.item.type === 'player') drawPlayer(ctx, layout, origin, options.frame, options.playerMoving); else drawObject(ctx, entry.item, origin) }
  drawLabels(ctx, layout, origin)
  if (options.editing) { for (let gy = 0; gy < layout.grid.h; gy += 1) for (let gx = 0; gx < layout.grid.w; gx += 1) { const a = iso(gx, gy, 2, origin); const b = iso(gx + 1, gy, 2, origin); const c = iso(gx + 1, gy + 1, 2, origin); const d = iso(gx, gy + 1, 2, origin); line(ctx, [a, b, c, d, a], 'rgba(255,255,255,.18)', 1) } }
  if (options.previewCell) { const p = iso(options.previewCell.gx, options.previewCell.gy, 4, origin); polygon(ctx, [p, iso(options.previewCell.gx + 1, options.previewCell.gy, 4, origin), iso(options.previewCell.gx + 1, options.previewCell.gy + 1, 4, origin), iso(options.previewCell.gx, options.previewCell.gy + 1, 4, origin)], 'rgba(110,225,164,.35)', '#7BE4B5', 2) }
  if (options.selectedId) { const selected = layout.objects.find((object) => object.id === options.selectedId); if (selected) { const p = iso(selected.gx, selected.gy, 4, origin); const size = footprint(selected.type, selected.rotation, OFFICE_CATALOG); line(ctx, [p, iso(selected.gx + Math.max(1, size.w), selected.gy, 4, origin), iso(selected.gx + Math.max(1, size.w), selected.gy + Math.max(1, size.h), 4, origin), iso(selected.gx, selected.gy + Math.max(1, size.h), 4, origin), p], '#F0BE3C', 3) } }
  if (options.selectedWorkerId) { const worker = layout.workers.find((item) => item.id === options.selectedWorkerId); if (worker) { const p = iso(worker.gx, worker.gy, 3, origin); line(ctx, [p, iso(worker.gx + 1, worker.gy, 3, origin), iso(worker.gx + 1, worker.gy + 1, 3, origin), iso(worker.gx, worker.gy + 1, 3, origin), p], '#72E1BB', 3) } }
}

export { LOGICAL_HEIGHT, LOGICAL_WIDTH }

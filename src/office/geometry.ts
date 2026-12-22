export const TILE_W = 64
export const TILE_H = 32
export const WALL_H = 128

export interface GridPoint { gx: number; gy: number }
export interface ScreenPoint { x: number; y: number }
export interface Footprint { w: number; h: number }

export function iso(gx: number, gy: number, z = 0, origin: ScreenPoint = { x: 0, y: 0 }): ScreenPoint {
  return { x: origin.x + (gx - gy) * TILE_W / 2, y: origin.y + (gx + gy) * TILE_H / 2 - z }
}

export function screenToGrid(sx: number, sy: number, origin: ScreenPoint = { x: 0, y: 0 }): GridPoint {
  const a = (sx - origin.x) / (TILE_W / 2)
  const b = (sy - origin.y) / (TILE_H / 2)
  return { gx: (a + b) / 2, gy: (b - a) / 2 }
}

export function roomOrigin(width: number, height: number, canvasWidth: number, canvasHeight: number): ScreenPoint {
  const roomWidth = (width + height) * TILE_W / 2
  const roomHeight = (width + height) * TILE_H / 2 + WALL_H
  return { x: (canvasWidth - roomWidth) / 2 + height * TILE_W / 2, y: (canvasHeight - roomHeight) / 2 + WALL_H }
}

export function footprint(type: string, rotation: number, catalog: Record<string, { w: number; h: number }>): Footprint {
  const item = catalog[type] ?? { w: 1, h: 1 }
  return (rotation / 90) % 2 ? { w: item.h, h: item.w } : { w: item.w, h: item.h }
}

export function roomPolygons(width: number, height: number, origin: ScreenPoint) {
  const point = (gx: number, gy: number, z = 0) => iso(gx, gy, z, origin)
  return {
    floor: [point(0, 0), point(width, 0), point(width, height), point(0, height)],
    wallNE: [point(0, 0), point(width, 0), point(width, 0, WALL_H), point(0, 0, WALL_H)],
    wallNW: [point(0, 0), point(0, height), point(0, height, WALL_H), point(0, 0, WALL_H)],
  }
}

export function depthKey(item: { gx: number; gy: number }, width: number, height: number, layer = 0): [number, number, number] {
  return [(item.gx + width - 1) + (item.gy + height - 1), item.gx, layer]
}

export function sortForDraw<T extends { gx: number; gy: number; layer?: number }>(items: Array<{ item: T; w: number; h: number }>) {
  return items.slice().sort((a, b) => {
    const left = depthKey(a.item, a.w, a.h, a.item.layer ?? 0)
    const right = depthKey(b.item, b.w, b.h, b.item.layer ?? 0)
    return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
  })
}

export function canPlace(layout: { grid: { w: number; h: number }; objects: Array<{ id: string; type: string; gx: number; gy: number; rotation?: number }> }, catalog: Record<string, { w: number; h: number; mounted?: boolean; decal?: boolean; walkable?: boolean }>, object: { id: string; type: string; gx: number; gy: number; rotation?: number }, ignoreId: string | null = null) {
  const selected = catalog[object.type] ?? { w: 1, h: 1 }
  const size = footprint(object.type, object.rotation ?? 0, catalog)
  if (object.gx < 0 || object.gy < 0 || object.gx + size.w > layout.grid.w || object.gy + size.h > layout.grid.h) return false
  if (selected.mounted || selected.decal) return true
  return !layout.objects.some((placed) => {
    if (placed.id === ignoreId) return false
    const placedCatalog = catalog[placed.type] ?? { w: 1, h: 1 }
    if (placedCatalog.mounted || placedCatalog.decal || placedCatalog.walkable) return false
    const placedSize = footprint(placed.type, placed.rotation ?? 0, catalog)
    return object.gx < placed.gx + placedSize.w && object.gx + size.w > placed.gx && object.gy < placed.gy + placedSize.h && object.gy + size.h > placed.gy
  })
}

export function buildWalkGrid(layout: { grid: { w: number; h: number }; objects: Array<{ type: string; gx: number; gy: number; rotation?: number }>; zones?: Array<{ gx: number; gy: number; w?: number; h?: number; rotation?: number; doorSide?: 'front' | 'back' | 'left' | 'right'; doorPosition?: number }> }, catalog: Record<string, { w: number; h: number; mounted?: boolean; decal?: boolean; walkable?: boolean }>) {
  const grid = Array.from({ length: layout.grid.h }, () => Array(layout.grid.w).fill(true))
  for (const object of layout.objects) {
    const definition = catalog[object.type]
    if (!definition || definition.mounted || definition.decal || definition.walkable) continue
    const size = footprint(object.type, object.rotation ?? 0, catalog)
    for (let gy = object.gy; gy < object.gy + size.h; gy += 1) for (let gx = object.gx; gx < object.gx + size.w; gx += 1) if (grid[gy]?.[gx] !== undefined) grid[gy][gx] = false
  }
  const zones = Array.isArray(layout.zones) ? layout.zones : []
  for (const zone of zones) {
    const width = Math.max(3, Math.round(Number(zone.w) || 4))
    const height = Math.max(3, Math.round(Number(zone.h) || 3))
    const rotation = [0, 90, 180, 270].includes(Number(zone.rotation)) ? Number(zone.rotation) : 0
    const footprintW = rotation % 180 ? height : width
    const footprintH = rotation % 180 ? width : height
    const centerX = zone.gx + footprintW / 2
    const centerY = zone.gy + footprintH / 2
    const doorSide = zone.doorSide ?? 'front'
    const doorPosition = Math.max(0, Math.min(100, Number.isFinite(Number(zone.doorPosition)) ? Number(zone.doorPosition) : 50)) / 100
    const doorWidth = 1.05
    const localX = doorSide === 'left' ? -width / 2 : doorSide === 'right' ? width / 2 : -width / 2 + doorWidth / 2 + (width - doorWidth) * doorPosition
    const localY = doorSide === 'back' ? -height / 2 : doorSide === 'front' ? height / 2 : -height / 2 + doorWidth / 2 + (height - doorWidth) * doorPosition
    const radians = rotation * Math.PI / 180
    const doorX = Math.round(centerX + Math.cos(radians) * localX + Math.sin(radians) * localY)
    const doorY = Math.round(centerY - Math.sin(radians) * localX + Math.cos(radians) * localY)
    for (let gy = zone.gy; gy < zone.gy + footprintH; gy += 1) for (let gx = zone.gx; gx < zone.gx + footprintW; gx += 1) {
      const boundary = gx === zone.gx || gx === zone.gx + footprintW - 1 || gy === zone.gy || gy === zone.gy + footprintH - 1
      if (boundary && !(gx === doorX && gy === doorY) && grid[gy]?.[gx] !== undefined) grid[gy][gx] = false
    }
    if (grid[doorY]?.[doorX] !== undefined) grid[doorY][doorX] = true
  }
  return grid
}

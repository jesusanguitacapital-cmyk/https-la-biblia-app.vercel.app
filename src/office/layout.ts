export interface LayoutObject {
  id: string
  type: string
  gx: number
  gy: number
  rotation: number
  mount?: string | null
  label?: string
  color?: string
}

export interface WallSegment {
  id?: string
  gx?: number
  gy?: number
  kind: 'plain' | 'window' | 'door'
  color?: string
}
export interface OfficeZone {
  id: string
  label: string
  gx: number
  gy: number
  w?: number
  h?: number
  color?: string
  wallColor?: string
  wallOpacity?: number
  rotation?: number
  doorSide?: 'front' | 'back' | 'left' | 'right'
  doorPosition?: number
  showWindows?: boolean
  subtitle?: string
}
export interface LayoutWorker {
  id: string
  label: string
  description: string
  gx: number
  gy: number
  chairId: string
  skin: string
  hair: string
  shirt: string
  accent: string
  activity: 'idle_sit' | 'typing' | 'walk' | 'idle_stand'
  face?: 'classic' | 'glasses' | 'beard' | 'smile'
  outfit?: 'shirt' | 'jacket' | 'hoodie'
  moduleId?: 'strategies' | 'accounts' | 'algorithms'
  specialty?: string
  aiInstructions?: string
}
export interface OfficeLayout {
  version: number
  grid: { w: number; h: number; tile: [number, number]; wallHeight: number }
  player: { name: string; role: string; spawn: [number, number] }
  walls: { ne: WallSegment[]; nw: WallSegment[] }
  zones: OfficeZone[]
  objects: LayoutObject[]
  workers: LayoutWorker[]
}

export const cloneLayout = (layout: OfficeLayout): OfficeLayout => JSON.parse(JSON.stringify(layout)) as OfficeLayout

export function sanitizeLayout(layout: OfficeLayout): OfficeLayout {
  const width = Math.max(10, Math.min(30, Math.round(Number(layout.grid?.w) || 18)))
  const height = Math.max(10, Math.min(30, Math.round(Number(layout.grid?.h) || 14)))
  const objects = Array.isArray(layout.objects) ? layout.objects.filter((object) => object && Number.isFinite(object.gx) && Number.isFinite(object.gy)).map((object) => ({ ...object, gx: Math.max(0, Math.min(width - 1, Math.round(object.gx))), gy: Math.max(0, Math.min(height - 1, Math.round(object.gy))), rotation: [0, 90, 180, 270].includes(object.rotation) ? object.rotation : 0 })) : []
  const sanitizeWall = (segments: WallSegment[] | undefined, side: 'ne' | 'nw', length: number) => (
    Array.isArray(segments) ? segments.filter(Boolean).map((segment, index) => {
      const kind = ['plain', 'window', 'door'].includes(segment.kind) ? segment.kind : 'plain'
      const rawOffset = side === 'ne' ? Number(segment.gx) : Number(segment.gy)
      const offset = side === 'ne'
        ? Math.max(0, Math.min(width - 1, Math.round(Number.isFinite(rawOffset) ? rawOffset : index)))
        : Math.max(0, Math.min(height - 1, Math.round(Number.isFinite(rawOffset) ? rawOffset : index)))
      return {
        ...segment,
        id: String(segment.id || `${side}-${index}`),
        kind,
        ...(side === 'ne' ? { gx: offset, gy: undefined } : { gx: undefined, gy: offset }),
        color: typeof segment.color === 'string' && segment.color ? segment.color : undefined,
      }
    }) : Array.from({ length }, (_, index) => ({
      id: `${side}-${index}`,
      kind: 'plain' as const,
      ...(side === 'ne' ? { gx: index } : { gy: index }),
    }))
  )
  const walls = {
    ne: sanitizeWall(layout.walls?.ne, 'ne', width),
    nw: sanitizeWall(layout.walls?.nw, 'nw', height),
  }
  const defaultZoneSizes = [[4, 3], [4, 3], [4, 3]]
  const zones = Array.isArray(layout.zones) ? layout.zones.filter(Boolean).map((zone, index) => {
    const [fallbackW, fallbackH] = defaultZoneSizes[index] ?? [4, 3]
    const zoneW = Math.max(3, Math.min(width, Math.round(Number(zone.w) || fallbackW)))
    const zoneH = Math.max(3, Math.min(height, Math.round(Number(zone.h) || fallbackH)))
    const rotation = [0, 90, 180, 270].includes(Number(zone.rotation)) ? Number(zone.rotation) : 0
    const footprintW = rotation % 180 ? zoneH : zoneW
    const footprintH = rotation % 180 ? zoneW : zoneH
    const doorSide = ['front', 'back', 'left', 'right'].includes(String(zone.doorSide)) ? zone.doorSide : 'front'
    const doorPosition = Math.max(0, Math.min(100, Number.isFinite(Number(zone.doorPosition)) ? Number(zone.doorPosition) : 50))
    const wallColor = typeof zone.wallColor === 'string' && zone.wallColor ? zone.wallColor : (typeof zone.color === 'string' && zone.color ? zone.color : ['#d6a64f', '#62b8c5', '#ae75cc'][index % 3])
    const wallOpacity = Math.max(.18, Math.min(1, Number.isFinite(Number(zone.wallOpacity)) ? Number(zone.wallOpacity) : .84))
    return {
      ...zone,
      id: String(zone.id || `zone-${index + 1}`),
      label: String(zone.label || `Oficina ${index + 1}`),
      gx: Math.max(0, Math.min(width - footprintW, Math.round(Number(zone.gx) || 0))),
      gy: Math.max(0, Math.min(height - footprintH, Math.round(Number(zone.gy) || 0))),
      w: zoneW,
      h: zoneH,
      color: typeof zone.color === 'string' && zone.color ? zone.color : ['#d6a64f', '#62b8c5', '#ae75cc'][index % 3],
      wallColor,
      wallOpacity,
      rotation,
      doorSide,
      doorPosition,
      showWindows: zone.showWindows === true,
      subtitle: typeof zone.subtitle === 'string' ? zone.subtitle : 'Oficina especializada',
    }
  }) : []
  const workers = Array.isArray(layout.workers) ? layout.workers.filter(Boolean).map((worker) => ({
    ...worker,
    gx: Math.max(0, Math.min(width - 1, Math.round(Number(worker.gx) || 0))),
    gy: Math.max(0, Math.min(height - 1, Math.round(Number(worker.gy) || 0))),
    face: ['classic', 'glasses', 'beard', 'smile'].includes(worker.face ?? '') ? worker.face : 'classic',
    outfit: ['shirt', 'jacket', 'hoodie'].includes(worker.outfit ?? '') ? worker.outfit : 'shirt',
    moduleId: ['strategies', 'accounts', 'algorithms'].includes(worker.moduleId ?? '') ? worker.moduleId : 'strategies',
    specialty: typeof worker.specialty === 'string' && worker.specialty.trim() ? worker.specialty.trim() : 'Asistente de oficina',
    aiInstructions: typeof worker.aiInstructions === 'string' ? worker.aiInstructions.trim() : '',
  })) : []
  return { ...layout, version: 1, grid: { ...layout.grid, w: width, h: height, tile: [64, 32], wallHeight: 128 }, walls, objects, zones, workers }
}

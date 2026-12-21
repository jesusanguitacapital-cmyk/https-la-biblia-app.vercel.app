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

export interface WallSegment { gx?: number; gy?: number; kind: 'plain' | 'window' | 'door' }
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
}
export interface OfficeLayout {
  version: number
  grid: { w: number; h: number; tile: [number, number]; wallHeight: number }
  player: { name: string; role: string; spawn: [number, number] }
  walls: { ne: WallSegment[]; nw: WallSegment[] }
  zones: Array<{ id: string; label: string; gx: number; gy: number }>
  objects: LayoutObject[]
  workers: LayoutWorker[]
}

export const cloneLayout = (layout: OfficeLayout): OfficeLayout => JSON.parse(JSON.stringify(layout)) as OfficeLayout

export function sanitizeLayout(layout: OfficeLayout): OfficeLayout {
  const width = Math.max(10, Math.min(30, Math.round(Number(layout.grid?.w) || 18)))
  const height = Math.max(10, Math.min(30, Math.round(Number(layout.grid?.h) || 14)))
  const objects = Array.isArray(layout.objects) ? layout.objects.filter((object) => object && Number.isFinite(object.gx) && Number.isFinite(object.gy)).map((object) => ({ ...object, gx: Math.max(0, Math.min(width - 1, Math.round(object.gx))), gy: Math.max(0, Math.min(height - 1, Math.round(object.gy))), rotation: [0, 90, 180, 270].includes(object.rotation) ? object.rotation : 0 })) : []
  const workers = Array.isArray(layout.workers) ? layout.workers.filter(Boolean).map((worker) => ({
    ...worker,
    gx: Math.max(0, Math.min(width - 1, Math.round(Number(worker.gx) || 0))),
    gy: Math.max(0, Math.min(height - 1, Math.round(Number(worker.gy) || 0))),
    face: ['classic', 'glasses', 'beard', 'smile'].includes(worker.face ?? '') ? worker.face : 'classic',
    outfit: ['shirt', 'jacket', 'hoodie'].includes(worker.outfit ?? '') ? worker.outfit : 'shirt',
    moduleId: ['strategies', 'accounts', 'algorithms'].includes(worker.moduleId ?? '') ? worker.moduleId : 'strategies',
  })) : []
  return { ...layout, version: 1, grid: { ...layout.grid, w: width, h: height, tile: [64, 32], wallHeight: 128 }, objects, workers }
}

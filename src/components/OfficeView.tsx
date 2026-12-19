import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import './Office.css'

type Activity = 'desk' | 'walk' | 'screen' | 'idle'
type FurnitureKind = 'reception' | 'desk' | 'chair' | 'boardroom' | 'lounge' | 'plant' | 'screen' | 'server' | 'lamp'
type Cell = { col: number; row: number }

interface Worker {
  id: string
  name: string
  description: string
  cell: Cell
  skin: string
  hair: string
  outfit: string
  accent: string
  accessory: 'none' | 'headset' | 'cap' | 'glasses'
  activity: Activity
}

interface Furniture {
  id: string
  kind: FurnitureKind
  label: string
  cell: Cell
  w: number
  h: number
  rotation: number
  color: string
}

interface OfficeConfig {
  player: Cell
  workers: Worker[]
  furniture: Furniture[]
  roomCols: number
  roomRows: number
  floorStyle: 'blue' | 'wood' | 'mint'
  wallStyle: 'brick' | 'blue' | 'plum'
  ambientSound: boolean
}

interface OfficeViewProps { onOpenJournal: () => void }
type DragState = { type: 'worker' | 'furniture'; id: string; offsetCol: number; offsetRow: number }

const OFFICE_STORAGE_KEY = 'jesus-anguita-capital-office-v3'
const LEGACY_OFFICE_STORAGE_KEY = 'jesus-anguita-capital-office-v2'
const OLDEST_OFFICE_STORAGE_KEY = 'jesus-anguita-capital-office-v1'
const MAX_COLS = 18
const MAX_ROWS = 14
const DEFAULT_COLS = 15
const DEFAULT_ROWS = 11
const TILE_X = 3.2
const TILE_Y = 2.15
const TILE_TOP = 18
const SKINS = ['#f4c7a1', '#d89572', '#8f553c', '#f0b18a', '#b86f4b']
const HAIR = ['#17233b', '#4b2d23', '#8b5a2b', '#c47a3c', '#d9d9df']
const OUTFITS = ['#2459d6', '#1d8f78', '#b34775', '#6b45bf', '#c16c2b', '#293349']
const ACTIVITIES: Activity[] = ['desk', 'screen', 'idle', 'walk']
const ACTIVITY_LABELS: Record<Activity, string> = { desk: 'Trabajando', walk: 'Caminando', screen: 'En una pantalla', idle: 'En reposo' }
const ACTIVITY_ICONS: Record<Activity, string> = { desk: '⌨', walk: '↔', screen: '▣', idle: '·' }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const id = (prefix: string) => `${prefix}-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}`
const keyOf = (cell: Cell) => `${cell.col},${cell.row}`
const sameCell = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row
const distance = (a: Cell, b: Cell) => Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row))

const defaultWorkers = (): Worker[] => {
  const cells = [{ col: 3, row: 3 }, { col: 7, row: 2 }, { col: 9, row: 3 }, { col: 12, row: 3 }, { col: 6, row: 5 }, { col: 9, row: 5 }, { col: 3, row: 8 }, { col: 6, row: 8 }, { col: 9, row: 8 }, { col: 12, row: 7 }]
  return cells.map((cell, index) => ({
    id: `worker-${String(index + 1).padStart(2, '0')}`,
    name: `Trabajador ${String(index + 1).padStart(2, '0')}`,
    description: 'Perfil pendiente de personalizar. Este personaje es un NPC visual sin responsabilidades asignadas.',
    cell, skin: SKINS[index % SKINS.length], hair: HAIR[index % HAIR.length], outfit: OUTFITS[index % OUTFITS.length],
    accent: ['#60a5fa', '#f59e0b', '#34d399', '#f472b6', '#a78bfa'][index % 5],
    accessory: (['none', 'headset', 'cap', 'glasses', 'none'] as const)[index % 5], activity: ACTIVITIES[index % ACTIVITIES.length],
  }))
}

const defaultFurniture = (): Furniture[] => [
  { id: 'reception', kind: 'reception', label: 'Recepción JAC', cell: { col: 1, row: 5 }, w: 3, h: 1, rotation: 0, color: '#bd7b39' },
  { id: 'director-desk', kind: 'desk', label: 'Despacho del director', cell: { col: 3, row: 2 }, w: 2, h: 1, rotation: 0, color: '#a66a35' },
  ...[{ col: 5, row: 4 }, { col: 8, row: 4 }, { col: 11, row: 4 }, { col: 4, row: 7 }, { col: 8, row: 7 }, { col: 11, row: 7 }].map((cell, index) => ({ id: `desk-${index}`, kind: 'desk' as const, label: 'Puesto de trabajo', cell, w: 2, h: 1, rotation: 0, color: '#b87332' })),
  { id: 'meeting', kind: 'boardroom', label: 'Mesa de reuniones', cell: { col: 7, row: 1 }, w: 5, h: 1, rotation: 0, color: '#b97937' },
  { id: 'sofa', kind: 'lounge', label: 'Sala de descanso', cell: { col: 1, row: 8 }, w: 3, h: 1, rotation: 0, color: '#536a87' },
  { id: 'screen', kind: 'screen', label: 'Pantalla financiera', cell: { col: 0, row: 2 }, w: 2, h: 1, rotation: 0, color: '#236fa9' },
  { id: 'screen-right', kind: 'screen', label: 'Mercados globales', cell: { col: 13, row: 2 }, w: 2, h: 1, rotation: 0, color: '#236fa9' },
  { id: 'plant-1', kind: 'plant', label: 'Planta', cell: { col: 0, row: 7 }, w: 1, h: 1, rotation: 0, color: '#3fc27f' },
  { id: 'plant-2', kind: 'plant', label: 'Planta', cell: { col: 14, row: 5 }, w: 1, h: 1, rotation: 0, color: '#67ce8d' },
  { id: 'plant-3', kind: 'plant', label: 'Planta', cell: { col: 13, row: 8 }, w: 1, h: 1, rotation: 0, color: '#67ce8d' },
  { id: 'server', kind: 'server', label: 'Servidores', cell: { col: 7, row: 9 }, w: 1, h: 2, rotation: 0, color: '#34445f' },
]

const defaultConfig = (): OfficeConfig => ({ player: { col: 7, row: 6 }, workers: defaultWorkers(), furniture: defaultFurniture(), roomCols: DEFAULT_COLS, roomRows: DEFAULT_ROWS, floorStyle: 'wood', wallStyle: 'blue', ambientSound: false })

const toCell = (value: unknown, max: number, percent = false) => {
  const number = Number(value)
  if (!Number.isFinite(number)) return 1
  return clamp(Math.round(percent || number > max ? (number / 100) * (max - 1) : number), 0, max - 1)
}

const migrateWorker = (raw: Partial<Worker> & { x?: number; y?: number }, fallback: Worker): Worker => ({
  ...fallback, ...raw,
  cell: raw.cell ? { col: toCell(raw.cell.col, MAX_COLS), row: toCell(raw.cell.row, MAX_ROWS) } : { col: toCell(raw.x, MAX_COLS, true), row: toCell(raw.y, MAX_ROWS, true) },
})

const migrateFurniture = (raw: Partial<Furniture> & { x?: number; y?: number }, fallback: Furniture): Furniture => ({
  ...fallback, ...raw,
  cell: raw.cell ? { col: toCell(raw.cell.col, MAX_COLS), row: toCell(raw.cell.row, MAX_ROWS) } : { col: toCell(raw.x, MAX_COLS, true), row: toCell(raw.y, MAX_ROWS, true) },
  w: raw.cell ? clamp(Number(raw.w) || fallback.w, 1, 6) : clamp(Math.round((Number(raw.w) || 10) / 100 * DEFAULT_COLS), 1, 6),
  h: raw.cell ? clamp(Number(raw.h) || fallback.h, 1, 4) : clamp(Math.round((Number(raw.h) || 5) / 100 * DEFAULT_ROWS), 1, 4),
})

const readConfig = (): OfficeConfig => {
  const fallback = defaultConfig()
  try {
    const hasCurrentLayout = Boolean(window.localStorage.getItem(OFFICE_STORAGE_KEY))
    const raw = window.localStorage.getItem(OFFICE_STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_OFFICE_STORAGE_KEY) ?? window.localStorage.getItem(OLDEST_OFFICE_STORAGE_KEY)
    if (!raw) return fallback
    const saved = JSON.parse(raw) as Partial<OfficeConfig> & { workers?: Array<Partial<Worker> & { x?: number; y?: number }>; furniture?: Array<Partial<Furniture> & { x?: number; y?: number }> }
    const oldWorkers = Array.isArray(saved.workers) ? saved.workers : []
    const oldFurniture = Array.isArray(saved.furniture) ? saved.furniture : []
    const workers = fallback.workers.map((worker) => { const found = oldWorkers.find((item) => item.id === worker.id); return found ? (hasCurrentLayout ? migrateWorker(found, worker) : { ...worker, name: found.name ?? worker.name, description: found.description ?? worker.description, skin: found.skin ?? worker.skin, hair: found.hair ?? worker.hair, outfit: found.outfit ?? worker.outfit, accent: found.accent ?? worker.accent, accessory: found.accessory ?? worker.accessory, activity: found.activity ?? worker.activity }) : worker })
    const furniture = fallback.furniture.map((item) => { const found = oldFurniture.find((candidate) => candidate.id === item.id); return found ? (hasCurrentLayout ? migrateFurniture(found, item) : { ...item, label: found.label ?? item.label, color: found.color ?? item.color, rotation: found.rotation ?? item.rotation }) : item })
    if (!hasCurrentLayout) return { ...fallback, floorStyle: saved.floorStyle ?? fallback.floorStyle, wallStyle: saved.wallStyle ?? fallback.wallStyle, ambientSound: Boolean(saved.ambientSound), workers, furniture }
    const extraWorkers = oldWorkers.filter((item) => !fallback.workers.some((worker) => worker.id === item.id)).map((item, index) => migrateWorker(item, { ...fallback.workers[index % fallback.workers.length], id: item.id ?? id('worker'), name: item.name ?? `Trabajador ${index + 11}` }))
    const extraFurniture = oldFurniture.filter((item) => !fallback.furniture.some((furnitureItem) => furnitureItem.id === item.id)).map((item) => migrateFurniture(item, { id: item.id ?? id('furniture'), kind: item.kind ?? 'desk', label: item.label ?? 'Mueble', cell: { col: 7, row: 5 }, w: 2, h: 1, rotation: 0, color: '#55708f' }))
    return { ...fallback, ...saved, player: saved.player ? { col: toCell(saved.player.col, MAX_COLS), row: toCell(saved.player.row, MAX_ROWS) } : fallback.player, workers: [...workers, ...extraWorkers], furniture: [...furniture, ...extraFurniture], roomCols: clamp(Number(saved.roomCols) || DEFAULT_COLS, 10, MAX_COLS), roomRows: clamp(Number(saved.roomRows) || DEFAULT_ROWS, 8, MAX_ROWS) }
  } catch { return fallback }
}

const furnitureCells = (item: Furniture) => Array.from({ length: item.w * item.h }, (_, index) => ({ col: item.cell.col + index % item.w, row: item.cell.row + Math.floor(index / item.w) }))
const occupiedCells = (config: OfficeConfig, ignoreId?: string) => {
  const cells = new Set<string>()
  config.furniture.forEach((item) => { if (item.id !== ignoreId && item.kind !== 'plant') furnitureCells(item).forEach((cell) => cells.add(keyOf(cell))) })
  config.workers.forEach((worker) => cells.add(keyOf(worker.cell)))
  return cells
}
const walkable = (cell: Cell, config: OfficeConfig, allowWorkerId?: string) => {
  if (cell.col < 0 || cell.row < 0 || cell.col >= config.roomCols || cell.row >= config.roomRows) return false
  const blocked = occupiedCells(config)
  if (allowWorkerId) { const worker = config.workers.find((item) => item.id === allowWorkerId); if (worker) blocked.delete(keyOf(worker.cell)) }
  return !blocked.has(keyOf(cell))
}

const findPath = (start: Cell, goal: Cell, config: OfficeConfig, allowWorkerId?: string) => {
  if (sameCell(start, goal)) return []
  const directions = [{ col: 1, row: 0 }, { col: -1, row: 0 }, { col: 0, row: 1 }, { col: 0, row: -1 }, { col: 1, row: 1 }, { col: -1, row: -1 }, { col: 1, row: -1 }, { col: -1, row: 1 }]
  const heuristic = (cell: Cell) => Math.max(Math.abs(cell.col - goal.col), Math.abs(cell.row - goal.row))
  const open = [start]
  const came = new Map<string, Cell | null>([[keyOf(start), null]])
  const score = new Map<string, number>([[keyOf(start), 0]])
  while (open.length) {
    open.sort((a, b) => ((score.get(keyOf(a)) ?? Infinity) + heuristic(a)) - ((score.get(keyOf(b)) ?? Infinity) + heuristic(b)))
    const current = open.shift()!
    if (sameCell(current, goal)) { const result: Cell[] = []; let cursor: Cell | null = current; while (cursor && !sameCell(cursor, start)) { result.unshift(cursor); cursor = came.get(keyOf(cursor)) ?? null } return result }
    for (const direction of directions) {
      const next = { col: current.col + direction.col, row: current.row + direction.row }
      if (!walkable(next, config, allowWorkerId)) continue
      if (direction.col && direction.row && (!walkable({ col: current.col + direction.col, row: current.row }, config, allowWorkerId) || !walkable({ col: current.col, row: current.row + direction.row }, config, allowWorkerId))) continue
      const nextKey = keyOf(next)
      const nextScore = (score.get(keyOf(current)) ?? Infinity) + (direction.col && direction.row ? 1.4 : 1)
      if (nextScore >= (score.get(nextKey) ?? Infinity)) continue
      came.set(nextKey, current); score.set(nextKey, nextScore)
      if (!open.some((cell) => sameCell(cell, next))) open.push(next)
    }
  }
  return []
}

const symbol = (kind: FurnitureKind) => ({ reception: '▰', desk: '▰', chair: '▣', boardroom: '◇', lounge: '▬', plant: '✣', screen: '▣', server: '▤', lamp: '✦' }[kind])
const nearestWorker = (config: OfficeConfig, cell: Cell) => config.workers.reduce<{ worker: Worker | null; distance: number }>((best, worker) => { const nextDistance = distance(cell, worker.cell); return nextDistance < best.distance ? { worker, distance: nextDistance } : best }, { worker: null, distance: Infinity })

interface PixelAvatarProps { skin: string; hair: string; outfit: string; accent: string; accessory: Worker['accessory']; activity: Activity; frame: number; facing?: 'left' | 'right' }

const PixelAvatar = ({ skin, hair, outfit, accent, accessory, activity, frame, facing = 'right' }: PixelAvatarProps) => {
  const walking = activity === 'walk'
  const working = activity === 'desk' || activity === 'screen'
  const step = walking && frame % 2 ? 3 : 0
  const armLift = working ? 6 : 0
  return <svg className={`pixel-sprite pixel-sprite-${activity}`} viewBox="0 0 64 82" role="img" aria-label="Avatar pixel art" shapeRendering="crispEdges">
    <g transform={facing === 'left' ? 'translate(64 0) scale(-1 1)' : undefined}>
      <path d="M13 73h38l-5 5H18z" fill="#17202c" opacity=".55" />
      <rect x="22" y="7" width="20" height="21" fill={skin} stroke="#20232b" strokeWidth="2" />
      <path d="M20 10V7h5V4h18v3h4v11h-5V10h-4v4H22v8h-2z" fill={hair} stroke="#20232b" strokeWidth="2" />
      <rect x="25" y="18" width="3" height="3" fill="#25232a" /><rect x="37" y="18" width="3" height="3" fill="#25232a" />
      <rect x="29" y="24" width="7" height="2" fill="#b45e51" /><rect x="23" y="11" width="4" height="3" fill="rgba(255,255,255,.28)" />
      {accessory === 'glasses' ? <><rect x="23" y="16" width="8" height="6" fill="none" stroke="#253344" strokeWidth="2" /><rect x="34" y="16" width="8" height="6" fill="none" stroke="#253344" strokeWidth="2" /><rect x="31" y="18" width="3" height="2" fill="#253344" /></> : null}
      {accessory === 'cap' ? <path d="M19 9h27v5H19z" fill={accent} stroke="#20232b" strokeWidth="2" /> : null}
      {accessory === 'headset' ? <path d="M19 18v-5h4v-5h18v5h4v10h-4v-7H23v7h-4z" fill="none" stroke={accent} strokeWidth="2" /> : null}
      <path d="M22 29h20l5 5v17H17V34z" fill={outfit} stroke="#20232b" strokeWidth="2" />
      <path d="M25 31h5v19h-7V35z" fill="rgba(255,255,255,.18)" /><path d="M36 31h5v19h-3z" fill="rgba(0,0,0,.2)" />
      <rect x="29" y="31" width="6" height="4" fill={accent} opacity=".8" /><rect x="29" y="38" width="6" height="2" fill="rgba(255,255,255,.42)" />
      <path d={working ? `M18 35h8v6h-5v${armLift + 7}h-6v-8z` : 'M18 35h7v17h-6v-7h-4v-6z'} fill={skin} stroke="#20232b" strokeWidth="2" />
      <path d={working ? 'M46 35h-8v6h5v8h6v-8h4v-3z' : 'M46 35h7v5h-4v7h-6v-12z'} fill={skin} stroke="#20232b" strokeWidth="2" />
      <rect x="23" y={50 + step} width="8" height="17" fill="#31415b" stroke="#20232b" strokeWidth="2" /><rect x="34" y={50 - step} width="8" height="17" fill="#29364e" stroke="#20232b" strokeWidth="2" />
      <rect x="19" y={66 + step} width="13" height="6" fill="#18202c" stroke="#20232b" strokeWidth="2" /><rect x="33" y={66 - step} width="13" height="6" fill="#18202c" stroke="#20232b" strokeWidth="2" />
      {working ? <rect x="8" y="46" width="12" height="8" fill="#d5b875" stroke="#20232b" strokeWidth="2" /> : null}
    </g>
  </svg>
}

const FurnitureSprite = ({ item }: { item: Furniture }) => {
  const tone = item.color
  if (item.kind === 'plant') return <svg className="furniture-sprite" viewBox="0 0 120 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M43 58h35l-5 25H48z" fill="#a96a37" stroke="#4c3227" strokeWidth="3" /><path d="M58 62V29M58 45L37 27M59 40l20-23M59 52l28-5" fill="none" stroke="#2b7845" strokeWidth="4" /><path d="M56 31L31 23l12-10 18 15zM60 38l18-25 13 9-27 21zM58 51l33-6-4 14-29 1zM56 45L34 36l-9 12 30 3z" fill="#4da857" stroke="#22643c" strokeWidth="3" /></svg>
  if (item.kind === 'screen') return <svg className="furniture-sprite" viewBox="0 0 120 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M16 12h88v51H16z" fill="#1c2735" stroke="#536476" strokeWidth="4" /><path d="M23 19h74v37H23z" fill="#0c4260" /><path d="M25 47l17-11 13 7 12-19 18 8" fill="none" stroke="#41d39d" strokeWidth="3" /><path d="M24 50l17-7 14 4 12-13 19 4" fill="none" stroke="#e6b342" strokeWidth="2" /><path d="M54 63h12v10H54zM39 75h42v5H39z" fill="#303d4e" stroke="#20232b" strokeWidth="2" /></svg>
  if (item.kind === 'server') return <svg className="furniture-sprite" viewBox="0 0 120 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M27 8h66v76H27z" fill="#26394c" stroke="#18232f" strokeWidth="4" /><path d="M35 16h50v17H35zM35 38h50v17H35zM35 60h50v17H35z" fill="#152535" stroke="#526a7a" strokeWidth="2" /><circle cx="44" cy="24" r="3" fill="#58e7b1" /><circle cx="44" cy="46" r="3" fill="#54bdf0" /><circle cx="44" cy="68" r="3" fill="#f2cb62" /><path d="M54 24h21M54 46h21M54 68h21" stroke="#718b97" strokeWidth="3" /></svg>
  if (item.kind === 'lounge') return <svg className="furniture-sprite" viewBox="0 0 120 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M16 36h88v34H16z" fill="#536b8a" stroke="#263142" strokeWidth="4" /><path d="M21 25h31v37H21zM68 25h31v37H68z" fill="#657e9a" stroke="#263142" strokeWidth="4" /><path d="M16 69h88v9H16z" fill="#354760" stroke="#263142" strokeWidth="3" /><path d="M28 78v7M93 78v7" stroke="#263142" strokeWidth="4" /></svg>
  if (item.kind === 'boardroom') return <svg className="furniture-sprite" viewBox="0 0 160 86" aria-hidden="true" shapeRendering="crispEdges"><path d="M16 43L80 12l64 31-64 31z" fill={tone} stroke="#5d3925" strokeWidth="4" /><path d="M39 42l41-20 41 20-41 20z" fill="#9d5d2e" /><path d="M68 32h24v13H68z" fill="#2a7fa2" stroke="#1c3445" strokeWidth="3" /><path d="M29 40h-10v18h16M131 40h10v18h-16M64 70v10M96 70v10" fill="none" stroke="#4c3226" strokeWidth="4" /></svg>
  if (item.kind === 'chair') return <svg className="furniture-sprite" viewBox="0 0 80 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M18 14h44v42H18z" fill="#425879" stroke="#222d3a" strokeWidth="4" /><path d="M12 52h56v17H12z" fill="#536f91" stroke="#222d3a" strokeWidth="4" /><path d="M21 69v14M59 69v14" stroke="#222d3a" strokeWidth="4" /></svg>
  if (item.kind === 'lamp') return <svg className="furniture-sprite" viewBox="0 0 70 100" aria-hidden="true" shapeRendering="crispEdges"><path d="M34 34v54M18 88h34" stroke="#6e4a2d" strokeWidth="5" /><path d="M12 16h46L52 40H18z" fill="#ffe994" stroke="#8d6435" strokeWidth="4" /><path d="M21 25h28" stroke="#fff8c6" strokeWidth="3" /></svg>
  if (item.kind === 'reception') return <svg className="furniture-sprite" viewBox="0 0 180 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M10 24h160v45H10z" fill={tone} stroke="#5a3825" strokeWidth="4" /><path d="M22 34h136v23H22z" fill="#76431f" /><path d="M33 40h114v12H33z" fill="#9b5b2b" /><path d="M33 42h114v8" fill="#ffe8a6" opacity=".8" /><path d="M28 70v10M152 70v10" stroke="#4d3025" strokeWidth="5" /><rect x="49" y="9" width="34" height="18" fill="#273648" stroke="#18232e" strokeWidth="3" /><path d="M55 14h22v8H55z" fill="#67b5da" /></svg>
  return <svg className="furniture-sprite" viewBox="0 0 140 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M10 30h120v38H10z" fill={tone} stroke="#593523" strokeWidth="4" /><path d="M53 8h34v27H53z" fill="#253547" stroke="#18232e" strokeWidth="3" /><path d="M58 13h24v15H58z" fill="#4fa4c4" /><path d="M21 68v14M119 68v14" stroke="#4a2f25" strokeWidth="4" /><path d="M38 52h28" stroke="#f1d49a" strokeWidth="4" /></svg>
}

export default function OfficeView({ onOpenJournal }: OfficeViewProps) {
  const [config, setConfig] = useState<OfficeConfig>(() => readConfig())
  const [playerCell, setPlayerCell] = useState< Cell>(() => readConfig().player)
  const [path, setPath] = useState<Cell[]>([])
  const [editing, setEditing] = useState(false)
  const [entering, setEntering] = useState(true)
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null)
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [status, setStatus] = useState('Habitación lista')
  const [direction, setDirection] = useState<'left' | 'right'>('right')
  const [mobile, setMobile] = useState(false)
  const [previewCell, setPreviewCell] = useState<Cell | null>(null)
  const [spriteFrame, setSpriteFrame] = useState(0)
  const configRef = useRef(config)
  const playerRef = useRef(playerCell)
  const pathRef = useRef(path)
  const floorRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const pendingWorkerRef = useRef<string | null>(null)
  const snapshotRef = useRef<OfficeConfig | null>(null)

  const selectedWorker = config.workers.find((worker) => worker.id === selectedWorkerId) ?? null
  const selectedFurniture = config.furniture.find((item) => item.id === selectedFurnitureId) ?? null
  const nearest = useMemo(() => nearestWorker(config, playerCell), [config, playerCell])
  const tiles = useMemo(() => Array.from({ length: config.roomCols * config.roomRows }, (_, index) => ({ col: index % config.roomCols, row: Math.floor(index / config.roomCols) })), [config.roomCols, config.roomRows])

  useEffect(() => { configRef.current = config }, [config])
  useEffect(() => { playerRef.current = playerCell }, [playerCell])
  useEffect(() => { pathRef.current = path }, [path])
  useEffect(() => { const timer = window.setTimeout(() => setEntering(false), 700); return () => window.clearTimeout(timer) }, [])
  useEffect(() => { const resize = () => setMobile(window.matchMedia('(pointer: coarse)').matches); resize(); window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize) }, [])
  useEffect(() => { const timer = window.setInterval(() => setSpriteFrame((frame) => frame + 1), 360); return () => window.clearInterval(timer) }, [])

  useEffect(() => {
    const moves: Record<string, Cell> = { w: { col: 0, row: -1 }, arrowup: { col: 0, row: -1 }, s: { col: 0, row: 1 }, arrowdown: { col: 0, row: 1 }, a: { col: -1, row: 0 }, arrowleft: { col: -1, row: 0 }, d: { col: 1, row: 0 }, arrowright: { col: 1, row: 0 } }
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (moves[key] && !editing) { event.preventDefault(); const from = pathRef.current.at(-1) ?? playerRef.current; const target = { col: from.col + moves[key].col, row: from.row + moves[key].row }; const nextPath = findPath(playerRef.current, target, configRef.current); if (nextPath.length) { pathRef.current = nextPath; setPath(nextPath); if (moves[key].col < 0) setDirection('left'); if (moves[key].col > 0) setDirection('right') } }
      if (key === 'e' && !editing && nearest.worker && nearest.distance <= 2) { setSelectedWorkerId(nearest.worker.id); setProfileOpen(true) }
      if (key === 'escape') setProfileOpen(false)
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [editing, nearest])

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (editing || !pathRef.current.length) return
      const [next, ...remaining] = pathRef.current
      const previous = playerRef.current
      pathRef.current = remaining; playerRef.current = next; setPath(remaining); setPlayerCell(next)
      if (next.col < previous.col) setDirection('left'); if (next.col > previous.col) setDirection('right')
      const pendingId = pendingWorkerRef.current; const worker = pendingId ? configRef.current.workers.find((item) => item.id === pendingId) : null
      if (worker && distance(next, worker.cell) <= 1) { pendingWorkerRef.current = null; setSelectedWorkerId(worker.id); setProfileOpen(true); setStatus(`${worker.name} está listo para interactuar`) }
    }, 170)
    return () => window.clearInterval(timer)
  }, [editing])

  const saveConfig = (next: OfficeConfig, message: string) => { setConfig(next); configRef.current = next; window.localStorage.setItem(OFFICE_STORAGE_KEY, JSON.stringify(next)); setStatus(message) }
  const setPathSafe = (next: Cell[]) => { pathRef.current = next; setPath(next) }
  const moveTo = (cell: Cell, workerId?: string) => { if (editing) return; if (!walkable(cell, configRef.current)) { setStatus('Esa baldosa está ocupada'); return }; const next = findPath(playerRef.current, cell, configRef.current, workerId); if (!next.length) { setStatus('No hay camino libre hasta ahí'); return }; pendingWorkerRef.current = workerId ?? null; setPathSafe(next); setStatus(workerId ? 'Caminando hacia el trabajador' : 'Caminando por la habitación') }
  const startEditing = () => { snapshotRef.current = JSON.parse(JSON.stringify(config)) as OfficeConfig; setEditing(true); setProfileOpen(false); setStatus('Editor de habitación activo') }
  const cancelEditing = () => { if (snapshotRef.current) { setConfig(snapshotRef.current); configRef.current = snapshotRef.current; setPlayerCell(snapshotRef.current.player); playerRef.current = snapshotRef.current.player }; snapshotRef.current = null; setEditing(false); setPreviewCell(null); setStatus('Cambios cancelados') }
  const saveEditing = () => { saveConfig({ ...config, player: playerRef.current }, 'Cambios guardados'); snapshotRef.current = null; setEditing(false); setPreviewCell(null) }
  const updateWorker = (workerId: string, patch: Partial<Worker>) => setConfig((previous) => ({ ...previous, workers: previous.workers.map((worker) => worker.id === workerId ? { ...worker, ...patch } : worker) }))
  const updateFurniture = (furnitureId: string, patch: Partial<Furniture>) => setConfig((previous) => ({ ...previous, furniture: previous.furniture.map((item) => item.id === furnitureId ? { ...item, ...patch } : item) }))

  const addWorker = () => { const index = config.workers.length + 1; const worker: Worker = { id: id('worker'), name: `Trabajador ${String(index).padStart(2, '0')}`, description: 'Nuevo NPC pendiente de personalizar.', cell: { col: 7, row: 5 }, skin: SKINS[index % SKINS.length], hair: HAIR[index % HAIR.length], outfit: OUTFITS[index % OUTFITS.length], accent: '#72e1bb', accessory: 'none', activity: 'idle' }; setConfig((previous) => ({ ...previous, workers: [...previous.workers, worker] })); setSelectedWorkerId(worker.id); setStatus('Trabajador añadido') }
  const removeWorker = () => { if (!selectedWorker || config.workers.length <= 1) return; setConfig((previous) => ({ ...previous, workers: previous.workers.filter((worker) => worker.id !== selectedWorker.id) })); setSelectedWorkerId(null); setStatus('Trabajador eliminado') }
  const addFurniture = (kind: FurnitureKind) => { const labels: Record<FurnitureKind, string> = { reception: 'Recepción', desk: 'Escritorio', chair: 'Silla', boardroom: 'Mesa de reuniones', lounge: 'Sofá', plant: 'Planta', screen: 'Pantalla', server: 'Servidor', lamp: 'Lámpara' }; const item: Furniture = { id: id('furniture'), kind, label: labels[kind], cell: { col: 7, row: 5 }, w: kind === 'boardroom' ? 3 : kind === 'plant' || kind === 'chair' || kind === 'lamp' ? 1 : 2, h: 1, rotation: 0, color: kind === 'plant' ? '#3fc27f' : '#55708f' }; setConfig((previous) => ({ ...previous, furniture: [...previous.furniture, item] })); setSelectedFurnitureId(item.id); setStatus(`${labels[kind]} añadido`) }
  const removeFurniture = () => { if (!selectedFurniture) return; setConfig((previous) => ({ ...previous, furniture: previous.furniture.filter((item) => item.id !== selectedFurniture.id) })); setSelectedFurnitureId(null); setStatus('Mueble retirado') }

  const cellFromPointer = (event: { clientX: number; clientY: number }) => { const rect = floorRef.current!.getBoundingClientRect(); const x = ((event.clientX - rect.left) / rect.width) * 100; const y = ((event.clientY - rect.top) / rect.height) * 100; const diff = (x - 50) / TILE_X; const sum = (y - TILE_TOP) / TILE_Y; return { col: clamp(Math.round((sum + diff) / 2), 0, MAX_COLS - 1), row: clamp(Math.round((sum - diff) / 2), 0, MAX_ROWS - 1) } }
  const beginDrag = (type: DragState['type'], itemId: string, event: ReactPointerEvent<HTMLElement>) => { if (!editing || !floorRef.current) return; event.stopPropagation(); const cell = cellFromPointer(event); const item = type === 'worker' ? config.workers.find((worker) => worker.id === itemId) : config.furniture.find((furniture) => furniture.id === itemId); if (!item) return; setSelectedWorkerId(type === 'worker' ? itemId : null); setSelectedFurnitureId(type === 'furniture' ? itemId : null); dragRef.current = { type, id: itemId, offsetCol: item.cell.col - cell.col, offsetRow: item.cell.row - cell.row }; event.currentTarget.setPointerCapture?.(event.pointerId) }
  const dragMove = (event: ReactPointerEvent<HTMLDivElement>) => { const drag = dragRef.current; if (!drag || !floorRef.current) return; const point = cellFromPointer(event); setPreviewCell(point); const cell = { col: clamp(point.col + drag.offsetCol, 0, config.roomCols - 1), row: clamp(point.row + drag.offsetRow, 0, config.roomRows - 1) }; if (drag.type === 'worker') updateWorker(drag.id, { cell }); else updateFurniture(drag.id, { cell }) }
  const dragEnd = () => { dragRef.current = null; setPreviewCell(null) }
  const tileClick = (cell: Cell) => { if (editing) { setStatus(`Baldosa ${cell.col + 1}:${cell.row + 1}`); return }; moveTo(cell); setProfileOpen(false) }
  const workerClick = (worker: Worker, event: ReactMouseEvent) => { event.stopPropagation(); setSelectedWorkerId(worker.id); if (editing) return; if (distance(playerRef.current, worker.cell) <= 2) { setProfileOpen(true); setStatus(`${worker.name} está listo`) } else { const destination = [{ col: worker.cell.col - 1, row: worker.cell.row }, { col: worker.cell.col + 1, row: worker.cell.row }, { col: worker.cell.col, row: worker.cell.row - 1 }, { col: worker.cell.col, row: worker.cell.row + 1 }].find((cell) => walkable(cell, config, worker.id)); if (destination) moveTo(destination, worker.id); else setStatus('No hay una baldosa libre junto a este trabajador') } }
  const openJournal = () => { window.localStorage.setItem(OFFICE_STORAGE_KEY, JSON.stringify({ ...configRef.current, player: playerRef.current })); onOpenJournal() }
  const toggleAmbient = () => { const next = { ...config, ambientSound: !config.ambientSound }; if (editing) setConfig(next); else saveConfig(next, next.ambientSound ? 'Ambiente activado' : 'Ambiente apagado') }
  const positionStyle = (cell: Cell): CSSProperties => ({ left: `${50 + (cell.col - cell.row) * TILE_X}%`, top: `${TILE_TOP + (cell.col + cell.row) * TILE_Y}%`, zIndex: 20 + cell.col + cell.row })
  const workerStyle = (worker: Worker): CSSProperties => ({ ...positionStyle(worker.cell), '--worker-skin': worker.skin, '--worker-hair': worker.hair, '--worker-outfit': worker.outfit, '--worker-accent': worker.accent } as CSSProperties)
  const furnitureStyle = (item: Furniture): CSSProperties => ({ ...positionStyle(item.cell), width: `${Math.max(4.5, item.w * 3.15)}%`, height: `${Math.max(4, item.h * 3)}%`, backgroundColor: item.color, transform: `translate(-50%, -50%) rotate(${item.rotation}deg)` })

  return <div className={`habbo-shell ${entering ? 'is-entering' : ''}`}>
    <header className="habbo-topbar"><div className="habbo-brand"><div className="habbo-brand-icon">J</div><div><span>PRIVATE ROOM · 01</span><h1>JESÚS ANGUITA <b>CAPITAL</b></h1></div></div><div className="habbo-top-actions"><span className="habbo-online"><i /> ONLINE</span><button type="button" className="habbo-journal-button" onClick={openJournal}>Abrir La Biblia <b>↗</b></button></div></header>
    <main className="habbo-main">
      <section className="habbo-room-panel"><div className="habbo-room-toolbar"><div><span className="habbo-overline">JAC / TRADING HEADQUARTERS</span><h2>Oficina financiera isométrica</h2></div><div className="habbo-room-stats"><span><b>{config.workers.length}</b> NPC</span><span><b>{config.furniture.length}</b> muebles</span><span className="habbo-room-status"><i /> ROOM OPEN</span></div></div>
        <div className={`habbo-room-view ${editing ? 'is-editing' : ''}`} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}><div className={`habbo-room-wall wall-${config.wallStyle}`}><div className="habbo-wall-sign"><small>EST. 2026 · PRIVATE CAPITAL</small><strong>JESÚS ANGUITA<br /><b>CAPITAL</b></strong></div><div className="habbo-wall-frame frame-left">CHARTS</div><div className="habbo-wall-frame frame-right">JAC</div></div><div className="habbo-wall-side side-left" /><div className="habbo-wall-side side-right" />
          <nav className="habbo-reference-menu" aria-label="Menú de la oficina"><div className="reference-menu-title"><span>▰</span><strong>Menú</strong></div><button type="button" onClick={startEditing}><span>✎</span> Editar oficina</button><button type="button" onClick={() => { setSelectedWorkerId(config.workers[0]?.id ?? null); setProfileOpen(true); setStatus('Panel de personajes abierto') }}><span>♟</span> Personajes</button><button type="button" onClick={() => setStatus('Configuración de la sala lista')}><span>⚙</span> Configuración</button><button type="button" onClick={openJournal}><span>↩</span> Volver a La Biblia</button></nav><div className="habbo-zone-layer" aria-hidden="true"><span className="zone-director">DIRECCIÓN</span><span className="zone-trading">TRADING FLOOR</span><span className="zone-strategy">ESTRATEGIA</span><span className="zone-lounge">DESCANSO</span></div>
          <div ref={floorRef} className={`habbo-floor floor-${config.floorStyle}`}>
            {tiles.map((cell) => <button type="button" key={keyOf(cell)} className={`habbo-tile ${!walkable(cell, config) ? 'is-occupied' : ''} ${previewCell && sameCell(previewCell, cell) ? 'is-preview' : ''}`} style={{ left: `${50 + (cell.col - cell.row) * TILE_X}%`, top: `${TILE_TOP + (cell.col + cell.row) * TILE_Y}%`, zIndex: 3 + cell.col + cell.row }} onClick={() => tileClick(cell)} aria-label={`Baldosa ${cell.col + 1}, ${cell.row + 1}`} />)}
            {config.furniture.map((item) => <div key={item.id} className={`habbo-furniture furniture-${item.kind} ${selectedFurnitureId === item.id ? 'is-selected' : ''}`} style={furnitureStyle(item)} role="button" tabIndex={editing ? 0 : -1} onPointerDown={(event) => beginDrag('furniture', item.id, event)} onClick={(event) => { event.stopPropagation(); if (editing) setSelectedFurnitureId(item.id) }} aria-label={item.label}><FurnitureSprite item={item} />{item.kind !== 'plant' ? <small>{item.label}</small> : null}</div>)}
            {config.workers.map((worker) => <button type="button" key={worker.id} className={`habbo-worker activity-${worker.activity} ${selectedWorkerId === worker.id ? 'is-selected' : ''} ${nearest.worker?.id === worker.id && nearest.distance <= 2 ? 'is-near' : ''}`} style={workerStyle(worker)} onPointerDown={(event) => beginDrag('worker', worker.id, event)} onClick={(event) => workerClick(worker, event)} aria-label={worker.name}><PixelAvatar skin={worker.skin} hair={worker.hair} outfit={worker.outfit} accent={worker.accent} accessory={worker.accessory} activity={worker.activity} frame={spriteFrame} facing={direction} /><span className="habbo-name-tag"><b>{worker.name}</b><small>{ACTIVITY_ICONS[worker.activity]} {ACTIVITY_LABELS[worker.activity]}</small></span></button>)}
            <div className={`habbo-player direction-${direction}`} style={positionStyle(playerCell)}><PixelAvatar skin="#e2a883" hair="#1d273b" outfit="#54d1b3" accent="#d9fff3" accessory="none" activity={path.length ? 'walk' : 'idle'} frame={spriteFrame} facing={direction} /><span className="habbo-player-tag">JESÚS <small>DIRECTOR</small></span></div>
            {nearest.worker && nearest.distance <= 2 && !editing ? <button type="button" className="habbo-interaction-prompt" onClick={() => { setSelectedWorkerId(nearest.worker!.id); setProfileOpen(true) }}><b>E</b> Interactuar con <strong>{nearest.worker.name}</strong></button> : null}
            {profileOpen && selectedWorker && !editing ? <div className="habbo-profile-window" onPointerDown={(event) => event.stopPropagation()}><div className="pixel-window-bar"><span>FICHA DEL PERSONAJE</span><button type="button" onClick={() => setProfileOpen(false)}>×</button></div><div className="habbo-profile-content"><div className="habbo-profile-avatar"><PixelAvatar skin={selectedWorker.skin} hair={selectedWorker.hair} outfit={selectedWorker.outfit} accent={selectedWorker.accent} accessory={selectedWorker.accessory} activity={selectedWorker.activity} frame={spriteFrame} /></div><div><h3>{selectedWorker.name}</h3><span>{ACTIVITY_LABELS[selectedWorker.activity]}</span></div><p>{selectedWorker.description}</p><button type="button" onClick={startEditing}>Editar personaje →</button></div></div> : null}
            {mobile && !editing ? <div className="habbo-dpad"><button type="button" onPointerDown={() => moveTo({ col: playerRef.current.col, row: playerRef.current.row - 1 })}>↑</button><button type="button" onPointerDown={() => moveTo({ col: playerRef.current.col - 1, row: playerRef.current.row })}>←</button><button type="button" onPointerDown={() => moveTo({ col: playerRef.current.col, row: playerRef.current.row + 1 })}>↓</button><button type="button" onPointerDown={() => moveTo({ col: playerRef.current.col + 1, row: playerRef.current.row })}>→</button></div> : null}
            <div className="habbo-room-help"><span>CLICK</span> caminar · <span>WASD</span> mover · <span>E</span> ficha</div>
          </div><div className="habbo-reference-bottom"><div className="reference-player-card"><span className="reference-avatar"><PixelAvatar skin="#e2a883" hair="#1d273b" outfit="#54d1b3" accent="#d9fff3" accessory="none" activity="idle" frame={spriteFrame} /></span><span><strong>Jesús</strong><small>CEO · DIRECTOR</small></span></div><div className="reference-bottom-actions"><button type="button" onClick={() => setStatus('Mensajes de la oficina')}>•••</button><button type="button" onClick={() => { setSelectedWorkerId(config.workers[0]?.id ?? null); setProfileOpen(true) }}>♟</button><button type="button" onClick={() => setStatus('Logros de Jesús Anguita Capital')}>♛</button><button type="button" onClick={() => setStatus('Catálogo de muebles disponible en Editar oficina')}>▱</button><button type="button" onClick={startEditing}>⚙</button></div><button type="button" className="reference-module-button" onClick={openJournal}><span>▥</span> Acceso a módulos</button></div><div className="habbo-room-caption"><i /> navegación por baldosas isométricas</div>
        </div>
      </section>
      <aside className={`habbo-sidebar ${editing ? 'is-editing' : ''}`}><div className="habbo-sidebar-header"><div><span className="habbo-overline">CONTROL DEL DIRECTOR</span><h2>{editing ? 'Editor de habitación' : 'Mi oficina'}</h2></div>{!editing ? <button type="button" className="habbo-edit-button" onClick={startEditing}>✎ Editar mi oficina</button> : null}</div>
        {editing ? <div className="habbo-editor-save"><span>Modo edición activo</span><div><button type="button" onClick={cancelEditing}>Cancelar</button><button type="button" onClick={saveEditing}>Guardar</button></div></div> : null}
        {selectedWorker ? <section className="habbo-sidebar-section"><div className="habbo-section-heading"><span>01</span><h3>Avatar seleccionado</h3></div><div className="habbo-selected-avatar"><span className="habbo-profile-avatar mini"><PixelAvatar skin={selectedWorker.skin} hair={selectedWorker.hair} outfit={selectedWorker.outfit} accent={selectedWorker.accent} accessory={selectedWorker.accessory} activity={selectedWorker.activity} frame={spriteFrame} /></span><div><strong>{selectedWorker.name}</strong><small>{ACTIVITY_LABELS[selectedWorker.activity]}</small></div></div>{editing ? <div className="habbo-form-grid"><label>Nombre<input value={selectedWorker.name} onChange={(event) => updateWorker(selectedWorker.id, { name: event.target.value })} /></label><label>Actividad<select value={selectedWorker.activity} onChange={(event) => updateWorker(selectedWorker.id, { activity: event.target.value as Activity })}>{ACTIVITIES.map((value) => <option value={value} key={value}>{ACTIVITY_LABELS[value]}</option>)}</select></label><label className="habbo-wide">Descripción<textarea rows={3} value={selectedWorker.description} onChange={(event) => updateWorker(selectedWorker.id, { description: event.target.value })} /></label><label>Pelo<select value={selectedWorker.hair} onChange={(event) => updateWorker(selectedWorker.id, { hair: event.target.value })}>{HAIR.map((value) => <option value={value} key={value}>{value}</option>)}</select></label><label>Cara<select value={selectedWorker.skin} onChange={(event) => updateWorker(selectedWorker.id, { skin: event.target.value })}>{SKINS.map((value) => <option value={value} key={value}>{value}</option>)}</select></label><label>Ropa<select value={selectedWorker.outfit} onChange={(event) => updateWorker(selectedWorker.id, { outfit: event.target.value })}>{OUTFITS.map((value) => <option value={value} key={value}>{value}</option>)}</select></label><label>Accesorio<select value={selectedWorker.accessory} onChange={(event) => updateWorker(selectedWorker.id, { accessory: event.target.value as Worker['accessory'] })}><option value="none">Ninguno</option><option value="headset">Auriculares</option><option value="cap">Gorra</option><option value="glasses">Gafas</option></select></label><label>Color<input type="color" value={selectedWorker.accent} onChange={(event) => updateWorker(selectedWorker.id, { accent: event.target.value })} /></label></div> : <p className="habbo-muted">Acércate y pulsa E para abrir la ficha. Los personajes son NPC visuales sin acceso a trading, CRM ni finanzas.</p>}{editing ? <div className="habbo-inline-actions"><button type="button" onClick={addWorker}>+ Añadir trabajador</button><button type="button" className="danger" onClick={removeWorker}>Eliminar avatar</button></div> : null}</section> : <section className="habbo-empty-card"><span>☻</span><h3>Tu habitación financiera</h3><p>Haz clic en una baldosa para caminar y acércate a cualquiera de los diez trabajadores.</p></section>}
        {editing ? <><section className="habbo-sidebar-section"><div className="habbo-section-heading"><span>02</span><h3>Catálogo de muebles</h3></div><div className="habbo-catalog-grid">{(['desk', 'chair', 'screen', 'lounge', 'plant', 'boardroom', 'lamp', 'server'] as FurnitureKind[]).map((kind) => <button type="button" key={kind} onClick={() => addFurniture(kind)}><span>{symbol(kind)}</span><small>{kind}</small><b>+</b></button>)}</div></section><section className="habbo-sidebar-section"><div className="habbo-section-heading"><span>03</span><h3>Mueble seleccionado</h3></div>{selectedFurniture ? <div className="habbo-form-grid"><label className="habbo-wide">Nombre<input value={selectedFurniture.label} onChange={(event) => updateFurniture(selectedFurniture.id, { label: event.target.value })} /></label><label>Giro<input type="number" value={selectedFurniture.rotation} onChange={(event) => updateFurniture(selectedFurniture.id, { rotation: Number(event.target.value) || 0 })} /></label><label>Color<input type="color" value={selectedFurniture.color} onChange={(event) => updateFurniture(selectedFurniture.id, { color: event.target.value })} /></label><button type="button" className="habbo-wide danger-button" onClick={removeFurniture}>Retirar mueble</button></div> : <p className="habbo-muted">Selecciona un mueble y arrástralo sobre la cuadrícula.</p>}</section><section className="habbo-sidebar-section"><div className="habbo-section-heading"><span>04</span><h3>Suelo y paredes</h3></div><div className="habbo-form-grid"><label>Suelo<select value={config.floorStyle} onChange={(event) => setConfig((previous) => ({ ...previous, floorStyle: event.target.value as OfficeConfig['floorStyle'] }))}><option value="blue">Azul clásico</option><option value="wood">Madera oscura</option><option value="mint">Verde menta</option></select></label><label>Paredes<select value={config.wallStyle} onChange={(event) => setConfig((previous) => ({ ...previous, wallStyle: event.target.value as OfficeConfig['wallStyle'] }))}><option value="brick">Ladrillo cálido</option><option value="blue">Azul corporativo</option><option value="plum">Plum pixel</option></select></label><label>Columnas<input type="number" min="10" max="18" value={config.roomCols} onChange={(event) => setConfig((previous) => ({ ...previous, roomCols: clamp(Number(event.target.value) || 10, 10, MAX_COLS) }))} /></label><label>Filas<input type="number" min="8" max="14" value={config.roomRows} onChange={(event) => setConfig((previous) => ({ ...previous, roomRows: clamp(Number(event.target.value) || 8, 8, MAX_ROWS) }))} /></label></div><p className="habbo-muted">Los objetos se ajustan a las baldosas y las colisiones se recalculan.</p></section></> : <section className="habbo-sidebar-section"><div className="habbo-section-heading"><span>JAC</span><h3>Resumen de la sala</h3></div><div className="habbo-stats"><div><b>{String(config.workers.length).padStart(2, '0')}</b><small>NPC</small></div><div><b>{String(config.furniture.length).padStart(2, '0')}</b><small>Muebles</small></div><div><b>{config.roomCols}×{config.roomRows}</b><small>Baldosas</small></div></div><div className="habbo-check-list"><p><i /> Una sola cuenta administradora</p><p><i /> Datos financieros aislados</p><p><i /> Editor persistente</p></div></section>}
        <div className="habbo-sidebar-footer"><span>{status}</span><button type="button" onClick={toggleAmbient}>{config.ambientSound ? '▣ Ambiente activo' : '□ Ambiente apagado'}</button></div>
      </aside>
    </main>
    <footer className="habbo-footer"><span>JESÚS ANGUITA CAPITAL · habitación privada</span><span>Los trabajadores son NPC y no tienen permisos sobre La Biblia.</span></footer>
  </div>
}

import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { AvatarSprite, FurnitureSprite, WallBookcase, WallChart } from './OfficeSprites'
import type { AvatarAccessory, AvatarActivity, FurnitureSpriteKind } from './OfficeSprites'
import './Office.css'

type Cell = { col: number; row: number }
type Activity = AvatarActivity
type FurnitureKind = FurnitureSpriteKind

interface Worker {
  id: string
  name: string
  description: string
  cell: Cell
  skin: string
  hair: string
  outfit: string
  accent: string
  accessory: AvatarAccessory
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
  floorStyle: 'oak' | 'sand' | 'blue'
  wallStyle: 'midnight' | 'navy' | 'plum'
  ambientSound: boolean
}

interface OfficeViewProps { onOpenJournal: () => void }
type DragState = { type: 'worker' | 'furniture'; id: string; offsetCol: number; offsetRow: number }

const STORAGE_KEY = 'jesus-anguita-capital-office-v4'
const LEGACY_KEYS = ['jesus-anguita-capital-office-v3', 'jesus-anguita-capital-office-v2', 'jesus-anguita-capital-office-v1']
const MAX_COLS = 14
const MAX_ROWS = 10
const ISO_X = 3.35
const ISO_Y = 3.8
const ISO_TOP = 7
const SKINS = ['#f4c7a1', '#d89572', '#8f553c', '#f0b18a', '#b86f4b']
const HAIR = ['#17233b', '#4b2d23', '#8b5a2b', '#c47a3c', '#d9d9df']
const OUTFITS = ['#2459d6', '#1d8f78', '#b34775', '#6b45bf', '#c16c2b', '#293349']
const ACTIVITIES: Activity[] = ['desk', 'screen', 'idle', 'walk']
const ACTIVITY_LABELS: Record<Activity, string> = { desk: 'Trabajando', walk: 'Caminando', screen: 'En una pantalla', idle: 'En reposo' }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const keyOf = (cell: Cell) => `${cell.col},${cell.row}`
const sameCell = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row
const distance = (a: Cell, b: Cell) => Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row))

const defaultWorkers = (): Worker[] => {
  const cells = [{ col: 2, row: 3 }, { col: 5, row: 3 }, { col: 8, row: 3 }, { col: 4, row: 6 }, { col: 7, row: 6 }, { col: 10, row: 6 }, { col: 3, row: 8 }, { col: 6, row: 8 }, { col: 9, row: 8 }, { col: 11, row: 5 }]
  return cells.map((cell, index) => ({
    id: `worker-${String(index + 1).padStart(2, '0')}`,
    name: `Trabajador ${String(index + 1).padStart(2, '0')}`,
    description: 'Perfil pendiente de personalizar. Este personaje es un NPC visual sin funciones conectadas a La Biblia.',
    cell, skin: SKINS[index % SKINS.length], hair: HAIR[index % HAIR.length], outfit: OUTFITS[index % OUTFITS.length],
    accent: ['#60a5fa', '#f59e0b', '#34d399', '#f472b6', '#a78bfa'][index % 5],
    accessory: (['none', 'headset', 'cap', 'glasses', 'none'] as const)[index % 5], activity: ACTIVITIES[index % ACTIVITIES.length],
  }))
}

const defaultFurniture = (): Furniture[] => [
  { id: 'desk-01', kind: 'desk', label: 'Puesto de trabajo', cell: { col: 2, row: 2 }, w: 2, h: 1, rotation: 0, color: '#b87332' },
  { id: 'desk-02', kind: 'desk', label: 'Puesto de trabajo', cell: { col: 5, row: 2 }, w: 2, h: 1, rotation: 0, color: '#b87332' },
  { id: 'desk-03', kind: 'desk', label: 'Puesto de trabajo', cell: { col: 8, row: 2 }, w: 2, h: 1, rotation: 0, color: '#b87332' },
  { id: 'desk-04', kind: 'desk', label: 'Puesto de trabajo', cell: { col: 3, row: 5 }, w: 2, h: 1, rotation: 0, color: '#b87332' },
  { id: 'desk-05', kind: 'desk', label: 'Puesto de trabajo', cell: { col: 6, row: 5 }, w: 2, h: 1, rotation: 0, color: '#b87332' },
  { id: 'desk-06', kind: 'desk', label: 'Puesto de trabajo', cell: { col: 9, row: 5 }, w: 2, h: 1, rotation: 0, color: '#b87332' },
  { id: 'desk-07', kind: 'desk', label: 'Puesto de trabajo', cell: { col: 5, row: 8 }, w: 2, h: 1, rotation: 0, color: '#b87332' },
  { id: 'meeting', kind: 'boardroom', label: 'Mesa de reuniones', cell: { col: 6, row: 3 }, w: 3, h: 1, rotation: 0, color: '#b97937' },
  { id: 'bookcase-left', kind: 'bookcase', label: 'Biblioteca', cell: { col: 0, row: 1 }, w: 1, h: 2, rotation: 0, color: '#6e3b24' },
  { id: 'bookcase-right', kind: 'bookcase', label: 'Biblioteca', cell: { col: 12, row: 1 }, w: 1, h: 2, rotation: 0, color: '#6e3b24' },
  { id: 'sofa', kind: 'lounge', label: 'Zona de descanso', cell: { col: 1, row: 7 }, w: 3, h: 1, rotation: 0, color: '#536a87' },
  { id: 'screen', kind: 'screen', label: 'Pantalla financiera', cell: { col: 5, row: 0 }, w: 3, h: 1, rotation: 0, color: '#236fa9' },
  { id: 'server', kind: 'server', label: 'Servidores', cell: { col: 10, row: 8 }, w: 1, h: 2, rotation: 0, color: '#34445f' },
  { id: 'plant-01', kind: 'plant', label: 'Planta', cell: { col: 1, row: 0 }, w: 1, h: 1, rotation: 0, color: '#3fc27f' },
  { id: 'plant-02', kind: 'plant', label: 'Planta', cell: { col: 11, row: 1 }, w: 1, h: 1, rotation: 0, color: '#67ce8d' },
  { id: 'plant-03', kind: 'plant', label: 'Planta', cell: { col: 12, row: 6 }, w: 1, h: 1, rotation: 0, color: '#67ce8d' },
  { id: 'lamp-01', kind: 'lamp', label: 'Lámpara', cell: { col: 2, row: 5 }, w: 1, h: 1, rotation: 0, color: '#ffe994' },
  { id: 'lamp-02', kind: 'lamp', label: 'Lámpara', cell: { col: 10, row: 4 }, w: 1, h: 1, rotation: 0, color: '#ffe994' },
]

const defaultConfig = (): OfficeConfig => ({ player: { col: 6, row: 7 }, workers: defaultWorkers(), furniture: defaultFurniture(), roomCols: MAX_COLS, roomRows: MAX_ROWS, floorStyle: 'oak', wallStyle: 'midnight', ambientSound: false })

const readConfig = (): OfficeConfig => {
  const fallback = defaultConfig()
  try {
    const raw = [STORAGE_KEY, ...LEGACY_KEYS].map((key) => window.localStorage.getItem(key)).find(Boolean)
    if (!raw) return fallback
    const saved = JSON.parse(raw) as Partial<OfficeConfig> & { workers?: Array<Partial<Worker>>; furniture?: Array<Partial<Furniture>> }
    const oldWorkers = Array.isArray(saved.workers) ? saved.workers : []
    const oldFurniture = Array.isArray(saved.furniture) ? saved.furniture : []
    const workers = fallback.workers.map((worker) => {
      const found = oldWorkers.find((item) => item.id === worker.id)
      return found ? { ...worker, name: found.name ?? worker.name, description: found.description ?? worker.description, skin: found.skin ?? worker.skin, hair: found.hair ?? worker.hair, outfit: found.outfit ?? worker.outfit, accent: found.accent ?? worker.accent, accessory: found.accessory ?? worker.accessory, activity: found.activity ?? worker.activity } : worker
    })
    const furniture = fallback.furniture.map((item) => {
      const found = oldFurniture.find((candidate) => candidate.id === item.id)
      return found ? { ...item, label: found.label ?? item.label, color: found.color ?? item.color, rotation: found.rotation ?? item.rotation } : item
    })
    return { ...fallback, floorStyle: saved.floorStyle ?? fallback.floorStyle, wallStyle: saved.wallStyle ?? fallback.wallStyle, ambientSound: Boolean(saved.ambientSound), workers, furniture }
  } catch { return fallback }
}

const furnitureCells = (item: Furniture) => Array.from({ length: item.w * item.h }, (_, index) => ({ col: item.cell.col + index % item.w, row: item.cell.row + Math.floor(index / item.w) }))
const occupiedCells = (config: OfficeConfig, ignoreId?: string) => {
  const cells = new Set<string>()
  config.furniture.forEach((item) => { if (item.id !== ignoreId && item.kind !== 'plant' && item.kind !== 'lamp') furnitureCells(item).forEach((cell) => cells.add(keyOf(cell))) })
  config.workers.forEach((worker) => cells.add(keyOf(worker.cell)))
  return cells
}
const isWalkable = (cell: Cell, config: OfficeConfig, allowWorkerId?: string) => {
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
  const scores = new Map<string, number>([[keyOf(start), 0]])
  while (open.length) {
    open.sort((a, b) => ((scores.get(keyOf(a)) ?? Infinity) + heuristic(a)) - ((scores.get(keyOf(b)) ?? Infinity) + heuristic(b)))
    const current = open.shift()!
    if (sameCell(current, goal)) { const path: Cell[] = []; let cursor: Cell | null = current; while (cursor && !sameCell(cursor, start)) { path.unshift(cursor); cursor = came.get(keyOf(cursor)) ?? null } return path }
    for (const direction of directions) {
      const next = { col: current.col + direction.col, row: current.row + direction.row }
      if (!isWalkable(next, config, allowWorkerId)) continue
      if (direction.col && direction.row && (!isWalkable({ col: current.col + direction.col, row: current.row }, config, allowWorkerId) || !isWalkable({ col: current.col, row: current.row + direction.row }, config, allowWorkerId))) continue
      const nextKey = keyOf(next)
      const nextScore = (scores.get(keyOf(current)) ?? Infinity) + (direction.col && direction.row ? 1.4 : 1)
      if (nextScore >= (scores.get(nextKey) ?? Infinity)) continue
      came.set(nextKey, current); scores.set(nextKey, nextScore)
      if (!open.some((cell) => sameCell(cell, next))) open.push(next)
    }
  }
  return []
}

export default function OfficeView({ onOpenJournal }: OfficeViewProps) {
  const [config, setConfig] = useState<OfficeConfig>(() => readConfig())
  const [playerCell, setPlayerCell] = useState<Cell>(() => readConfig().player)
  const [path, setPath] = useState<Cell[]>([])
  const [editing, setEditing] = useState(false)
  const [entering, setEntering] = useState(true)
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null)
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [status, setStatus] = useState('Habitación lista')
  const [direction, setDirection] = useState<'left' | 'right'>('right')
  const [spriteFrame, setSpriteFrame] = useState(0)
  const [previewCell, setPreviewCell] = useState<Cell | null>(null)
  const configRef = useRef(config)
  const playerRef = useRef(playerCell)
  const pathRef = useRef(path)
  const floorRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const pendingWorkerRef = useRef<string | null>(null)
  const snapshotRef = useRef<OfficeConfig | null>(null)
  const selectedWorker = config.workers.find((worker) => worker.id === selectedWorkerId) ?? null
  const selectedFurniture = config.furniture.find((item) => item.id === selectedFurnitureId) ?? null
  const tiles = useMemo(() => Array.from({ length: config.roomCols * config.roomRows }, (_, index) => ({ col: index % config.roomCols, row: Math.floor(index / config.roomCols) })), [config.roomCols, config.roomRows])
  const nearest = useMemo(() => config.workers.reduce<{ worker: Worker | null; distance: number }>((best, worker) => { const next = distance(playerCell, worker.cell); return next < best.distance ? { worker, distance: next } : best }, { worker: null, distance: Infinity }), [config.workers, playerCell])

  useEffect(() => { configRef.current = config }, [config])
  useEffect(() => { playerRef.current = playerCell }, [playerCell])
  useEffect(() => { pathRef.current = path }, [path])
  useEffect(() => { const timer = window.setTimeout(() => setEntering(false), 500); return () => window.clearTimeout(timer) }, [])
  useEffect(() => { const timer = window.setInterval(() => setSpriteFrame((frame) => frame + 1), 360); return () => window.clearInterval(timer) }, [])
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (editing || !pathRef.current.length) return
      const [next, ...remaining] = pathRef.current
      const previous = playerRef.current
      pathRef.current = remaining; setPath(remaining); playerRef.current = next; setPlayerCell(next)
      if (next.col < previous.col) setDirection('left'); if (next.col > previous.col) setDirection('right')
      const pendingId = pendingWorkerRef.current; const worker = pendingId ? configRef.current.workers.find((item) => item.id === pendingId) : null
      if (worker && distance(next, worker.cell) <= 1) { pendingWorkerRef.current = null; setSelectedWorkerId(worker.id); setProfileOpen(true); setStatus(`${worker.name} esta listo para interactuar`) }
    }, 170)
    return () => window.clearInterval(timer)
  }, [editing])
  useEffect(() => {
    const moves: Record<string, Cell> = { w: { col: 0, row: -1 }, arrowup: { col: 0, row: -1 }, s: { col: 0, row: 1 }, arrowdown: { col: 0, row: 1 }, a: { col: -1, row: 0 }, arrowleft: { col: -1, row: 0 }, d: { col: 1, row: 0 }, arrowright: { col: 1, row: 0 } }
    const onKey = (event: KeyboardEvent) => {
      const move = moves[event.key.toLowerCase()]
      if (move && !editing) { event.preventDefault(); const from = pathRef.current.at(-1) ?? playerRef.current; const target = { col: from.col + move.col, row: from.row + move.row }; const next = findPath(playerRef.current, target, configRef.current); if (next.length) { pathRef.current = next; setPath(next); if (move.col < 0) setDirection('left'); if (move.col > 0) setDirection('right') } }
      if (event.key.toLowerCase() === 'e' && !editing && nearest.worker && nearest.distance <= 2) { setSelectedWorkerId(nearest.worker.id); setProfileOpen(true) }
      if (event.key === 'Escape') setProfileOpen(false)
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [editing, nearest])

  const saveConfig = (next: OfficeConfig, message: string) => { setConfig(next); configRef.current = next; window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); setStatus(message) }
  const startEditing = () => { snapshotRef.current = JSON.parse(JSON.stringify(config)) as OfficeConfig; setEditing(true); setProfileOpen(false); setStatus('Editor activo') }
  const cancelEditing = () => { if (snapshotRef.current) { setConfig(snapshotRef.current); configRef.current = snapshotRef.current; setPlayerCell(snapshotRef.current.player); playerRef.current = snapshotRef.current.player }; snapshotRef.current = null; setEditing(false); setPreviewCell(null); setStatus('Cambios cancelados') }
  const saveEditing = () => { saveConfig({ ...config, player: playerRef.current }, 'Cambios guardados'); snapshotRef.current = null; setEditing(false); setPreviewCell(null) }
  const updateWorker = (workerId: string, patch: Partial<Worker>) => setConfig((previous) => ({ ...previous, workers: previous.workers.map((worker) => worker.id === workerId ? { ...worker, ...patch } : worker) }))
  const updateFurniture = (furnitureId: string, patch: Partial<Furniture>) => setConfig((previous) => ({ ...previous, furniture: previous.furniture.map((item) => item.id === furnitureId ? { ...item, ...patch } : item) }))
  const addWorker = () => { const index = config.workers.length + 1; const worker: Worker = { id: makeId('worker'), name: `Trabajador ${String(index).padStart(2, '0')}`, description: 'Nuevo NPC visual.', cell: { col: 6, row: 6 }, skin: SKINS[index % SKINS.length], hair: HAIR[index % HAIR.length], outfit: OUTFITS[index % OUTFITS.length], accent: '#72e1bb', accessory: 'none', activity: 'idle' }; setConfig((previous) => ({ ...previous, workers: [...previous.workers, worker] })); setSelectedWorkerId(worker.id); setStatus('Trabajador añadido') }
  const removeWorker = () => { if (!selectedWorker || config.workers.length <= 1) return; setConfig((previous) => ({ ...previous, workers: previous.workers.filter((worker) => worker.id !== selectedWorker.id) })); setSelectedWorkerId(null); setStatus('Trabajador eliminado') }
  const addFurniture = (kind: FurnitureKind) => { const labels: Record<FurnitureKind, string> = { desk: 'Escritorio', chair: 'Silla', boardroom: 'Mesa de reuniones', lounge: 'Sofa', plant: 'Planta', screen: 'Pantalla', server: 'Servidor', lamp: 'Lampara', bookcase: 'Biblioteca', reception: 'Recepcion' }; const item: Furniture = { id: makeId('furniture'), kind, label: labels[kind], cell: { col: 6, row: 5 }, w: kind === 'boardroom' ? 3 : kind === 'bookcase' ? 1 : kind === 'plant' || kind === 'chair' || kind === 'lamp' ? 1 : 2, h: kind === 'bookcase' ? 2 : 1, rotation: 0, color: kind === 'plant' ? '#3fc27f' : '#b87332' }; setConfig((previous) => ({ ...previous, furniture: [...previous.furniture, item] })); setSelectedFurnitureId(item.id); setStatus(`${labels[kind]} añadido`) }
  const removeFurniture = () => { if (!selectedFurniture) return; setConfig((previous) => ({ ...previous, furniture: previous.furniture.filter((item) => item.id !== selectedFurniture.id) })); setSelectedFurnitureId(null); setStatus('Mueble retirado') }

  const positionStyle = (cell: Cell, offset = 0): CSSProperties => ({ left: `${50 + (cell.col - cell.row) * ISO_X}%`, top: `${ISO_TOP + (cell.col + cell.row) * ISO_Y}%`, zIndex: 30 + cell.col + cell.row + offset })
  const furnitureStyle = (item: Furniture): CSSProperties => ({ ...positionStyle(item.cell, item.h), width: `${Math.max(5, item.w * 4)}%`, height: `${Math.max(6, item.h * 5)}%`, transform: `translate(-50%, -68%) rotate(${item.rotation}deg)` })
  const workerStyle = (worker: Worker): CSSProperties => ({ ...positionStyle(worker.cell, 3), '--worker-accent': worker.accent } as CSSProperties)
  const cellFromPointer = (event: { clientX: number; clientY: number }) => { const rect = floorRef.current!.getBoundingClientRect(); const x = ((event.clientX - rect.left) / rect.width) * 100; const y = ((event.clientY - rect.top) / rect.height) * 100; const diff = (x - 50) / ISO_X; const sum = (y - ISO_TOP) / ISO_Y; return { col: clamp(Math.round((sum + diff) / 2), 0, config.roomCols - 1), row: clamp(Math.round((sum - diff) / 2), 0, config.roomRows - 1) } }
  const beginDrag = (type: DragState['type'], itemId: string, event: ReactPointerEvent<HTMLElement>) => { if (!editing || !floorRef.current) return; event.stopPropagation(); const cell = cellFromPointer(event); const item = type === 'worker' ? config.workers.find((worker) => worker.id === itemId) : config.furniture.find((furniture) => furniture.id === itemId); if (!item) return; setSelectedWorkerId(type === 'worker' ? itemId : null); setSelectedFurnitureId(type === 'furniture' ? itemId : null); dragRef.current = { type, id: itemId, offsetCol: item.cell.col - cell.col, offsetRow: item.cell.row - cell.row }; event.currentTarget.setPointerCapture?.(event.pointerId) }
  const dragMove = (event: ReactPointerEvent<HTMLDivElement>) => { const drag = dragRef.current; if (!drag || !floorRef.current) return; const point = cellFromPointer(event); setPreviewCell(point); const cell = { col: clamp(point.col + drag.offsetCol, 0, config.roomCols - 1), row: clamp(point.row + drag.offsetRow, 0, config.roomRows - 1) }; if (drag.type === 'worker') updateWorker(drag.id, { cell }); else updateFurniture(drag.id, { cell }) }
  const dragEnd = () => { dragRef.current = null; setPreviewCell(null) }
  const moveTo = (cell: Cell, workerId?: string) => { if (editing) return; if (!isWalkable(cell, configRef.current)) { setStatus('Esa baldosa esta ocupada'); return }; const next = findPath(playerRef.current, cell, configRef.current, workerId); if (!next.length) { setStatus('No hay camino libre'); return }; pendingWorkerRef.current = workerId ?? null; pathRef.current = next; setPath(next); setStatus(workerId ? 'Caminando hacia el trabajador' : 'Caminando') }
  const tileClick = (cell: Cell) => { if (editing) { setStatus(`Baldosa ${cell.col + 1}:${cell.row + 1}`); return }; moveTo(cell); setProfileOpen(false) }
  const workerClick = (worker: Worker, event: ReactMouseEvent) => { event.stopPropagation(); setSelectedWorkerId(worker.id); if (editing) return; if (distance(playerRef.current, worker.cell) <= 2) { setProfileOpen(true); setStatus(`${worker.name} esta listo`) } else { const destination = [{ col: worker.cell.col - 1, row: worker.cell.row }, { col: worker.cell.col + 1, row: worker.cell.row }, { col: worker.cell.col, row: worker.cell.row - 1 }, { col: worker.cell.col, row: worker.cell.row + 1 }].find((cell) => isWalkable(cell, config, worker.id)); if (destination) moveTo(destination, worker.id); else setStatus('No hay una baldosa libre junto a este trabajador') } }
  const openJournal = () => { window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...configRef.current, player: playerRef.current })); onOpenJournal() }

  return <div className={`capital-room ${entering ? 'is-entering' : ''} ${editing ? 'is-editing' : ''}`}>
    <section className="room-scene" onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}>
      <div className={`room-back-wall wall-${config.wallStyle}`}><div className="wall-window-row"><span /><span /><span /><span /></div><WallBookcase className="wall-shelf shelf-one" /><WallBookcase className="wall-shelf shelf-two" /><WallChart /><div className="wall-brand"><small>PRIVATE TRADING OFFICE</small><strong>JESUS ANGUITA<br /><b>CAPITAL</b></strong></div></div><div className="room-side-wall room-side-left"><WallBookcase /></div><div className="room-side-wall room-side-right"><WallBookcase /></div>
      <div ref={floorRef} className={`room-floor floor-${config.floorStyle}`}>
        {tiles.map((cell) => <button type="button" key={keyOf(cell)} className={`room-tile ${!isWalkable(cell, config) ? 'is-occupied' : ''} ${previewCell && sameCell(previewCell, cell) ? 'is-preview' : ''}`} style={positionStyle(cell)} onClick={() => tileClick(cell)} aria-label={`Baldosa ${cell.col + 1}, ${cell.row + 1}`} />)}
        <div className="room-zone-label zone-left">TRADING FLOOR</div><div className="room-zone-label zone-center">ANALYSIS LAB</div><div className="room-zone-label zone-right">DATA & RISK</div>
        {config.furniture.map((item) => <div key={item.id} className={`room-object room-furniture furniture-${item.kind} ${selectedFurnitureId === item.id ? 'is-selected' : ''}`} style={furnitureStyle(item)} role="button" tabIndex={editing ? 0 : -1} onPointerDown={(event) => beginDrag('furniture', item.id, event)} onClick={(event) => { event.stopPropagation(); if (editing) setSelectedFurnitureId(item.id) }} aria-label={item.label}><FurnitureSprite kind={item.kind} color={item.color} /><small>{item.label}</small></div>)}
        {config.workers.map((worker) => <button type="button" key={worker.id} className={`room-object room-worker activity-${worker.activity} ${selectedWorkerId === worker.id ? 'is-selected' : ''} ${nearest.worker?.id === worker.id && nearest.distance <= 2 ? 'is-near' : ''}`} style={workerStyle(worker)} onPointerDown={(event) => beginDrag('worker', worker.id, event)} onClick={(event) => workerClick(worker, event)} aria-label={worker.name}><AvatarSprite skin={worker.skin} hair={worker.hair} outfit={worker.outfit} accent={worker.accent} accessory={worker.accessory} activity={worker.activity} frame={spriteFrame} facing={direction} /><span className="worker-name"><b>{worker.name}</b></span></button>)}
        <div className="room-object room-player" style={positionStyle(playerCell, 5)}><AvatarSprite skin="#e2a883" hair="#1d273b" outfit="#54d1b3" accent="#d9fff3" accessory="none" activity={path.length ? 'walk' : 'idle'} frame={spriteFrame} facing={direction} /><span className="player-name">JESUS</span></div>
        {nearest.worker && nearest.distance <= 2 && !editing ? <button type="button" className="room-interaction" onClick={() => { setSelectedWorkerId(nearest.worker!.id); setProfileOpen(true) }}><b>E</b> Hablar con <strong>{nearest.worker.name}</strong></button> : null}
        {profileOpen && selectedWorker && !editing ? <div className="room-profile" onPointerDown={(event) => event.stopPropagation()}><div className="profile-title"><span>FICHA DEL PERSONAJE</span><button type="button" onClick={() => setProfileOpen(false)}>x</button></div><div className="profile-body"><div className="profile-avatar"><AvatarSprite skin={selectedWorker.skin} hair={selectedWorker.hair} outfit={selectedWorker.outfit} accent={selectedWorker.accent} accessory={selectedWorker.accessory} activity={selectedWorker.activity} frame={spriteFrame} /></div><div><h3>{selectedWorker.name}</h3><span>{ACTIVITY_LABELS[selectedWorker.activity]}</span></div><p>{selectedWorker.description}</p><button type="button" onClick={startEditing}>Editar personaje</button></div></div> : null}
      </div>
      <nav className="room-menu" aria-label="Menu de la oficina"><div className="menu-title"><span>JAC</span><strong>Menu</strong></div><button type="button" onClick={startEditing}><b>+</b> Editar oficina</button><button type="button" onClick={() => { setSelectedWorkerId(config.workers[0]?.id ?? null); setProfileOpen(true) }}><b>+</b> Personajes</button><button type="button" onClick={() => setStatus('Configuracion de la habitacion')}><b>+</b> Configuracion</button><button type="button" onClick={openJournal}><b>+</b> Volver a La Biblia</button></nav>
      <div className="room-help">CLICK caminar · WASD mover · E ficha · <span>{status}</span></div>
      <div className="room-bottom"><div className="director-card"><div className="director-avatar"><AvatarSprite skin="#e2a883" hair="#1d273b" outfit="#54d1b3" accent="#d9fff3" accessory="none" activity="idle" frame={spriteFrame} /></div><div><strong>Jesus</strong><small>CEO · DIRECTOR</small></div></div><div className="quick-actions"><button type="button" onClick={() => setStatus('Mensajes de la oficina')}>...</button><button type="button" onClick={() => { setSelectedWorkerId(config.workers[0]?.id ?? null); setProfileOpen(true) }}>NPC</button><button type="button" onClick={() => setStatus('Logros de JAC')}>LOG</button><button type="button" onClick={startEditing}>EDIT</button></div><button type="button" className="module-button" onClick={openJournal}>Acceso a modulos</button></div>
      {editing ? <div className="mobile-edit-mask" /> : null}
    </section>
    {editing ? <aside className="room-editor"><div className="editor-head"><div><small>CONTROL DEL DIRECTOR</small><h2>Editar oficina</h2></div><button type="button" onClick={cancelEditing}>x</button></div><div className="editor-save"><span>Modo edicion activo</span><div><button type="button" onClick={cancelEditing}>Cancelar</button><button type="button" onClick={saveEditing}>Guardar cambios</button></div></div>{selectedWorker ? <section className="editor-section"><h3>Personaje seleccionado</h3><div className="editor-avatar-row"><div className="editor-avatar"><AvatarSprite skin={selectedWorker.skin} hair={selectedWorker.hair} outfit={selectedWorker.outfit} accent={selectedWorker.accent} accessory={selectedWorker.accessory} activity={selectedWorker.activity} frame={spriteFrame} /></div><strong>{selectedWorker.name}</strong></div><div className="editor-grid"><label>Nombre<input value={selectedWorker.name} onChange={(event) => updateWorker(selectedWorker.id, { name: event.target.value })} /></label><label>Actividad<select value={selectedWorker.activity} onChange={(event) => updateWorker(selectedWorker.id, { activity: event.target.value as Activity })}>{ACTIVITIES.map((value) => <option value={value} key={value}>{ACTIVITY_LABELS[value]}</option>)}</select></label><label className="wide">Descripcion<textarea rows={2} value={selectedWorker.description} onChange={(event) => updateWorker(selectedWorker.id, { description: event.target.value })} /></label><label>Pelo<select value={selectedWorker.hair} onChange={(event) => updateWorker(selectedWorker.id, { hair: event.target.value })}>{HAIR.map((value) => <option value={value} key={value}>{value}</option>)}</select></label><label>Ropa<select value={selectedWorker.outfit} onChange={(event) => updateWorker(selectedWorker.id, { outfit: event.target.value })}>{OUTFITS.map((value) => <option value={value} key={value}>{value}</option>)}</select></label><label>Accesorio<select value={selectedWorker.accessory} onChange={(event) => updateWorker(selectedWorker.id, { accessory: event.target.value as AvatarAccessory })}><option value="none">Ninguno</option><option value="headset">Auriculares</option><option value="cap">Gorra</option><option value="glasses">Gafas</option></select></label><label>Color<input type="color" value={selectedWorker.accent} onChange={(event) => updateWorker(selectedWorker.id, { accent: event.target.value })} /></label></div><div className="editor-actions"><button type="button" onClick={addWorker}>+ Trabajador</button><button type="button" className="danger" onClick={removeWorker}>Eliminar</button></div></section> : <section className="editor-section"><h3>Selecciona un personaje</h3><p>Haz clic en un avatar para editarlo y arrastralo sobre el suelo.</p></section>}<section className="editor-section"><h3>Catalogo de muebles</h3><div className="catalog-grid">{(['desk', 'chair', 'screen', 'lounge', 'plant', 'boardroom', 'lamp', 'bookcase', 'server'] as FurnitureKind[]).map((kind) => <button type="button" key={kind} onClick={() => addFurniture(kind)}><FurnitureSprite kind={kind} color="#b87332" /><small>{kind}</small></button>)}</div></section>{selectedFurniture ? <section className="editor-section"><h3>Mueble seleccionado</h3><div className="editor-grid"><label className="wide">Nombre<input value={selectedFurniture.label} onChange={(event) => updateFurniture(selectedFurniture.id, { label: event.target.value })} /></label><label>Giro<input type="number" value={selectedFurniture.rotation} onChange={(event) => updateFurniture(selectedFurniture.id, { rotation: Number(event.target.value) || 0 })} /></label><label>Color<input type="color" value={selectedFurniture.color} onChange={(event) => updateFurniture(selectedFurniture.id, { color: event.target.value })} /></label></div><button type="button" className="danger wide-button" onClick={removeFurniture}>Retirar mueble</button></section> : null}<section className="editor-section"><h3>Habitacion</h3><div className="editor-grid"><label>Suelo<select value={config.floorStyle} onChange={(event) => setConfig((previous) => ({ ...previous, floorStyle: event.target.value as OfficeConfig['floorStyle'] }))}><option value="oak">Madera miel</option><option value="sand">Arena clara</option><option value="blue">Azul noche</option></select></label><label>Pared<select value={config.wallStyle} onChange={(event) => setConfig((previous) => ({ ...previous, wallStyle: event.target.value as OfficeConfig['wallStyle'] }))}><option value="midnight">Azul oscuro</option><option value="navy">Azul oficina</option><option value="plum">Ciruela</option></select></label></div><p>El editor usa la cuadrícula isometrica, mantiene colisiones y guarda los cambios al pulsar Guardar cambios.</p></section></aside> : null}
  </div>
}

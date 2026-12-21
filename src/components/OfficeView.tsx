import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import defaultLayoutJson from '../office/default_layout.json'
import { OFFICE_CATALOG } from '../office/catalog'
import { buildWalkGrid, canPlace, footprint, roomOrigin, screenToGrid } from '../office/geometry'
import { cloneLayout, sanitizeLayout } from '../office/layout'
import type { LayoutObject, LayoutWorker, OfficeLayout } from '../office/layout'
import { drawScene, LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../office/renderer'
import './Office.css'

type ToolType = keyof typeof OFFICE_CATALOG | 'workstation'
type GridPoint = { gx: number; gy: number }
type DragState = { kind: 'object' | 'worker'; id: string }
type FaceStyle = NonNullable<LayoutWorker['face']>
type OutfitStyle = NonNullable<LayoutWorker['outfit']>
type ModuleId = NonNullable<LayoutWorker['moduleId']>

interface OfficeViewProps {
  onOpenJournal: () => void
  onOpenModule?: (module: ModuleId) => void
}

const STORAGE_KEY = 'officeLayout.v1'
const LEGACY_KEYS = ['jesus-anguita-capital-office-v4', 'jesus-anguita-capital-office-v3', 'jesus-anguita-capital-office-v2', 'jesus-anguita-capital-office-v1']
const MODULE_LABELS: Record<ModuleId, string> = { strategies: 'CRM de estrategias', accounts: 'CRM de cuentas', algorithms: 'CRM de algoritmos' }
const FACES: Array<{ value: FaceStyle; label: string }> = [
  { value: 'classic', label: 'Clasico' },
  { value: 'glasses', label: 'Gafas' },
  { value: 'beard', label: 'Barba' },
  { value: 'smile', label: 'Sonrisa' },
]
const OUTFITS: Array<{ value: OutfitStyle; label: string }> = [
  { value: 'shirt', label: 'Camisa' },
  { value: 'jacket', label: 'Americana' },
  { value: 'hoodie', label: 'Sudadera' },
]
const MODULES: Array<{ value: ModuleId; label: string }> = [
  { value: 'strategies', label: 'Estrategias' },
  { value: 'accounts', label: 'Cuentas' },
  { value: 'algorithms', label: 'Algoritmos' },
]
const WORKER_COLORS = [
  ['#E8B48A', '#C77A3A', '#4F8F3A'], ['#A5694F', '#3B1F18', '#8E4FA8'], ['#E8B48A', '#5A2F1E', '#D9702A'], ['#E8B48A', '#7A4A2A', '#4A7AB8'], ['#E8B48A', '#B84A2A', '#8A3A2A'],
  ['#8A5A3A', '#1E120E', '#E8913A'], ['#E8B48A', '#4A2A1A', '#4A6A8A'], ['#E8B48A', '#8A4A2A', '#8E4FA8'], ['#E8B48A', '#4B2D23', '#1D8F78'], ['#D89572', '#17233B', '#6B45BF'],
]
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const keyOf = (cell: GridPoint) => `${cell.gx},${cell.gy}`
const distance = (a: GridPoint, b: GridPoint) => Math.max(Math.abs(a.gx - b.gx), Math.abs(a.gy - b.gy))
const isFace = (value: unknown): value is FaceStyle => FACES.some((item) => item.value === value)
const isOutfit = (value: unknown): value is OutfitStyle => OUTFITS.some((item) => item.value === value)
const isModule = (value: unknown): value is ModuleId => MODULES.some((item) => item.value === value)

const readLegacyWorkers = (): Array<Partial<LayoutWorker> & { name?: string; outfit?: string }> => {
  try {
    for (const key of LEGACY_KEYS) {
      const raw = window.localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw) as { workers?: Array<Partial<LayoutWorker> & { name?: string; outfit?: string }> }
      if (Array.isArray(parsed.workers)) return parsed.workers
    }
  } catch { return [] }
  return []
}

const makeWorkers = (layout: Omit<OfficeLayout, 'workers'>): LayoutWorker[] => {
  const chairs = layout.objects.filter((object) => object.type === 'chair').sort((a, b) => a.id.localeCompare(b.id))
  const legacy = readLegacyWorkers()
  return chairs.slice(0, 10).map((chair, index) => {
    const old = legacy.find((worker) => worker.id === `worker-${String(index + 1).padStart(2, '0')}`) ?? {}
    const [skin, hair, shirt] = WORKER_COLORS[index]
    return {
      id: `w${String(index + 1).padStart(2, '0')}`,
      label: old.label ?? old.name ?? `Trabajador ${String(index + 1).padStart(2, '0')}`,
      description: old.description ?? 'NPC visual sin funciones conectadas a La Biblia.',
      gx: chair.gx,
      gy: chair.gy,
      chairId: chair.id,
      skin: old.skin ?? skin,
      hair: old.hair ?? hair,
      shirt: old.shirt ?? shirt,
      accent: old.accent ?? ['#6DBB79', '#D9A441', '#A66ED4', '#6EA9D9'][index % 4],
      activity: 'typing',
      face: isFace(old.face) ? old.face : 'classic',
      outfit: isOutfit(old.outfit) ? old.outfit : 'shirt',
      moduleId: isModule(old.moduleId) ? old.moduleId : 'strategies',
    }
  })
}

const makeDefaultLayout = (): OfficeLayout => {
  const base = sanitizeLayout({ ...(defaultLayoutJson as unknown as Omit<OfficeLayout, 'workers'>), workers: [] } as OfficeLayout)
  base.workers = makeWorkers(base)
  return base
}

const loadLayout = (): OfficeLayout => {
  const fallback = makeDefaultLayout()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const saved = JSON.parse(raw) as Partial<OfficeLayout>
    const savedWorkers = Array.isArray(saved.workers) ? saved.workers : []
    const workers = fallback.workers.map((defaultWorker, index) => {
      const savedWorker = savedWorkers.find((worker) => worker.id === defaultWorker.id) ?? savedWorkers[index]
      return savedWorker ? { ...defaultWorker, ...savedWorker } : defaultWorker
    })
    return sanitizeLayout({ ...fallback, ...saved, grid: { ...fallback.grid, ...saved.grid }, workers })
  } catch { return fallback }
}

const walkPath = (start: GridPoint, goal: GridPoint, layout: OfficeLayout): GridPoint[] => {
  const grid = buildWalkGrid(layout, OFFICE_CATALOG)
  for (const worker of layout.workers) if (grid[worker.gy]?.[worker.gx] !== undefined) grid[worker.gy][worker.gx] = false
  if (grid[start.gy]?.[start.gx] !== undefined) grid[start.gy][start.gx] = true
  if (grid[goal.gy]?.[goal.gx] !== undefined) grid[goal.gy][goal.gx] = true
  const directions = [{ gx: 1, gy: 0 }, { gx: -1, gy: 0 }, { gx: 0, gy: 1 }, { gx: 0, gy: -1 }, { gx: 1, gy: 1 }, { gx: -1, gy: -1 }, { gx: 1, gy: -1 }, { gx: -1, gy: 1 }]
  const heuristic = (cell: GridPoint) => Math.max(Math.abs(cell.gx - goal.gx), Math.abs(cell.gy - goal.gy))
  const open = [start]
  const came = new Map<string, GridPoint | null>([[keyOf(start), null]])
  const scores = new Map<string, number>([[keyOf(start), 0]])
  while (open.length) {
    open.sort((a, b) => (scores.get(keyOf(a))! + heuristic(a)) - (scores.get(keyOf(b))! + heuristic(b)))
    const current = open.shift()!
    if (current.gx === goal.gx && current.gy === goal.gy) {
      const path: GridPoint[] = []
      let cursor: GridPoint | null = current
      while (cursor && keyOf(cursor) !== keyOf(start)) { path.unshift(cursor); cursor = came.get(keyOf(cursor)) ?? null }
      return path
    }
    for (const direction of directions) {
      const next = { gx: current.gx + direction.gx, gy: current.gy + direction.gy }
      if (next.gx < 0 || next.gy < 0 || next.gx >= layout.grid.w || next.gy >= layout.grid.h || !grid[next.gy]?.[next.gx]) continue
      if (direction.gx && direction.gy && (!grid[current.gy]?.[current.gx + direction.gx] || !grid[current.gy + direction.gy]?.[current.gx])) continue
      const nextScore = (scores.get(keyOf(current)) ?? Infinity) + (direction.gx && direction.gy ? 1.4 : 1)
      if (nextScore >= (scores.get(keyOf(next)) ?? Infinity)) continue
      came.set(keyOf(next), current); scores.set(keyOf(next), nextScore)
      if (!open.some((item) => keyOf(item) === keyOf(next))) open.push(next)
    }
  }
  return []
}

export default function OfficeView({ onOpenJournal, onOpenModule }: OfficeViewProps) {
  const [layout, setLayout] = useState<OfficeLayout>(() => loadLayout())
  const [editing, setEditing] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null)
  const [toolType, setToolType] = useState<ToolType | null>(null)
  const [previewCell, setPreviewCell] = useState<GridPoint | null>(null)
  const [profileWorkerId, setProfileWorkerId] = useState<string | null>(null)
  const [path, setPath] = useState<GridPoint[]>([])
  const [frame, setFrame] = useState(0)
  const [status, setStatus] = useState('Habitación lista')
  const [entering, setEntering] = useState(true)
  const [viewportTick, setViewportTick] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const offscreenRef = useRef<HTMLCanvasElement | null>(null)
  const layoutRef = useRef(layout)
  const pathRef = useRef(path)
  const pendingWorkerRef = useRef<string | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const historyRef = useRef<OfficeLayout[]>([])
  const futureRef = useRef<OfficeLayout[]>([])
  const selectedWorker = layout.workers.find((worker) => worker.id === selectedWorkerId) ?? null
  const profileWorker = layout.workers.find((worker) => worker.id === profileWorkerId) ?? null
  const selectedObject = layout.objects.find((object) => object.id === selectedId) ?? null
  const nearWorker = layout.workers.find((worker) => distance({ gx: layout.player.spawn[0], gy: layout.player.spawn[1] }, { gx: worker.gx, gy: worker.gy }) <= 1) ?? null

  useEffect(() => { layoutRef.current = layout }, [layout])
  useEffect(() => { pathRef.current = path }, [path])
  useEffect(() => { const canvas = document.createElement('canvas'); canvas.width = LOGICAL_WIDTH; canvas.height = LOGICAL_HEIGHT; offscreenRef.current = canvas; setEntering(false); return () => { offscreenRef.current = null } }, [])
  useEffect(() => { const resize = () => setViewportTick((tick) => tick + 1); window.addEventListener('resize', resize); resize(); return () => window.removeEventListener('resize', resize) }, [])
  useEffect(() => { const timer = window.setInterval(() => setFrame((value) => value + 1), 300); return () => window.clearInterval(timer) }, [])
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!pathRef.current.length || editing) return
      const [next, ...rest] = pathRef.current
      pathRef.current = rest
      setPath(rest)
      setLayout((current) => ({ ...current, player: { ...current.player, spawn: [next.gx, next.gy] } }))
      const pendingId = pendingWorkerRef.current
      const worker = pendingId ? layoutRef.current.workers.find((item) => item.id === pendingId) : null
      if (worker && (distance(next, { gx: worker.gx, gy: worker.gy }) <= 1 || rest.length === 0)) {
        pendingWorkerRef.current = null
        setProfileWorkerId(worker.id)
        setStatus(`${worker.label}: perfil abierto`)
      }
    }, 170)
    return () => window.clearInterval(timer)
  }, [editing])
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (editing) return
      if (event.key.toLowerCase() === 'e' && nearWorker) { setProfileWorkerId(nearWorker.id); setStatus(`${nearWorker.label}: perfil abierto`) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editing, nearWorker])
  useEffect(() => {
    const canvas = canvasRef.current; const offscreen = offscreenRef.current
    if (!canvas || !offscreen) return
    const offCtx = offscreen.getContext('2d'); const ctx = canvas.getContext('2d')
    if (!offCtx || !ctx) return
    drawScene(offCtx, layout, { editing, selectedId, selectedWorkerId, previewCell, frame, playerMoving: path.length > 0 })
    const rect = canvas.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.floor(rect.width * dpr)); canvas.height = Math.max(1, Math.floor(rect.height * dpr)); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false
    const scale = Math.min(rect.width / LOGICAL_WIDTH, rect.height / LOGICAL_HEIGHT); const x = (rect.width - LOGICAL_WIDTH * scale) / 2; const y = (rect.height - LOGICAL_HEIGHT * scale) / 2
    ctx.clearRect(0, 0, rect.width, rect.height); ctx.drawImage(offscreen, x, y, LOGICAL_WIDTH * scale, LOGICAL_HEIGHT * scale)
  }, [layout, editing, selectedId, selectedWorkerId, previewCell, frame, path, viewportTick])
  useEffect(() => { if (!editing) return; const timer = window.setTimeout(() => window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layoutRef.current)), 300); return () => window.clearTimeout(timer) }, [layout, editing])

  const applyLayout = (next: OfficeLayout, record = true) => {
    if (record) { historyRef.current = [...historyRef.current.slice(-29), cloneLayout(layoutRef.current)]; futureRef.current = [] }
    const safe = sanitizeLayout(next); layoutRef.current = safe; setLayout(safe)
  }
  const saveLayout = () => { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layoutRef.current)); setStatus('Cambios guardados') }
  const resetLayout = () => { const next = makeDefaultLayout(); applyLayout(next); setSelectedId(null); setSelectedWorkerId(null); setStatus('Diseño predeterminado restaurado') }
  const beginEdit = () => { setEditing(true); setProfileWorkerId(null); setStatus('Editor activo') }
  const openCharacterEditor = () => { setEditing(true); setSelectedId(null); setSelectedWorkerId(layout.workers[0]?.id ?? null); setProfileWorkerId(null); setStatus('Editor de personajes activo') }
  const exitEdit = () => { setEditing(false); setToolType(null); setPreviewCell(null); setSelectedId(null); setSelectedWorkerId(null); setStatus('Editor cerrado') }
  const undo = () => { const previous = historyRef.current.pop(); if (!previous) return; futureRef.current.push(cloneLayout(layoutRef.current)); applyLayout(previous, false); setStatus('Deshacer') }
  const redo = () => { const next = futureRef.current.pop(); if (!next) return; historyRef.current.push(cloneLayout(layoutRef.current)); applyLayout(next, false); setStatus('Rehacer') }
  const rotateSelected = () => { if (!selectedObject) return; applyLayout({ ...layoutRef.current, objects: layoutRef.current.objects.map((object) => object.id === selectedObject.id ? { ...object, rotation: (object.rotation + 90) % 360 } : object) }); setStatus('Objeto girado') }
  const duplicateSelected = () => { if (!selectedObject) return; const copy: LayoutObject = { ...selectedObject, id: `${selectedObject.id}-copy-${Date.now()}`, gx: selectedObject.gx + 1, gy: selectedObject.gy + 1 }; if (!canPlace(layoutRef.current, OFFICE_CATALOG, copy)) { setStatus('No hay espacio para duplicar'); return }; applyLayout({ ...layoutRef.current, objects: [...layoutRef.current.objects, copy] }); setSelectedId(copy.id); setStatus('Objeto duplicado') }
  const deleteSelected = () => { if (!selectedId) return; applyLayout({ ...layoutRef.current, objects: layoutRef.current.objects.filter((object) => object.id !== selectedId) }); setSelectedId(null); setStatus('Objeto eliminado') }
  const updateWorker = (id: string, patch: Partial<LayoutWorker>) => applyLayout({ ...layoutRef.current, workers: layoutRef.current.workers.map((worker) => worker.id === id ? { ...worker, ...patch } : worker) })
  const updateObject = (id: string, patch: Partial<LayoutObject>) => applyLayout({ ...layoutRef.current, objects: layoutRef.current.objects.map((object) => object.id === id ? { ...object, ...patch } : object) })
  const openWorkerProfile = (worker: LayoutWorker) => { setProfileWorkerId(worker.id); setStatus(`${worker.label}: perfil abierto`) }
  const openAssignedModule = () => { if (!profileWorker) return; const moduleId = profileWorker.moduleId ?? 'strategies'; if (onOpenModule) onOpenModule(moduleId); else onOpenJournal() }

  const requestWalk = (target: GridPoint, worker?: LayoutWorker) => {
    const current = { gx: layout.player.spawn[0], gy: layout.player.spawn[1] }
    const pathTo = walkPath(current, target, layout)
    if (worker) pendingWorkerRef.current = worker.id
    if (pathTo.length) { pathRef.current = pathTo; setPath(pathTo); setStatus(worker ? `Acercándote a ${worker.label}` : 'Caminando') }
    else if (worker) openWorkerProfile(worker)
  }
  const canvasPoint = (event: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current!; const rect = canvas.getBoundingClientRect(); const scale = Math.min(rect.width / LOGICAL_WIDTH, rect.height / LOGICAL_HEIGHT)
    const x = (event.clientX - rect.left - (rect.width - LOGICAL_WIDTH * scale) / 2) / scale; const y = (event.clientY - rect.top - (rect.height - LOGICAL_HEIGHT * scale) / 2) / scale
    const origin = roomOrigin(layout.grid.w, layout.grid.h, LOGICAL_WIDTH, LOGICAL_HEIGHT); const grid = screenToGrid(x, y, origin)
    return { gx: clamp(Math.floor(grid.gx), 0, layout.grid.w - 1), gy: clamp(Math.floor(grid.gy), 0, layout.grid.h - 1) }
  }
  const hitObject = (cell: GridPoint) => [...layout.objects].reverse().find((object) => { const size = footprint(object.type, object.rotation, OFFICE_CATALOG); return cell.gx >= object.gx && cell.gx < object.gx + Math.max(1, size.w) && cell.gy >= object.gy && cell.gy < object.gy + Math.max(1, size.h) })
  const createAt = (cell: GridPoint) => {
    if (!toolType) return
    if (toolType === 'workstation') {
      const stamp = Date.now(); const deskId = `desk-${stamp}`; const chairId = `chair-${stamp}`
      const objects: LayoutObject[] = [{ id: deskId, type: 'desk', gx: cell.gx, gy: cell.gy + 1, rotation: 0, color: '#BB894D' }, { id: chairId, type: 'chair', gx: cell.gx, gy: cell.gy, rotation: 180, color: '#30211B' }, { id: `monitor-${stamp}`, type: 'monitor', gx: cell.gx + 1, gy: cell.gy + 1, rotation: 0, mount: deskId }, { id: `keyboard-${stamp}`, type: 'keyboard', gx: cell.gx, gy: cell.gy + 1, rotation: 0, mount: deskId }]
      if (objects.some((object) => !canPlace({ ...layoutRef.current, objects: [...layoutRef.current.objects, ...objects.filter((item) => item.id !== object.id)] }, OFFICE_CATALOG, object))) { setStatus('No se puede colocar el puesto aquí'); return }
      applyLayout({ ...layoutRef.current, objects: [...layoutRef.current.objects, ...objects] }); setToolType(null); setStatus('Puesto de trabajo creado'); return
    }
    const object: LayoutObject = { id: `${toolType}-${Date.now()}`, type: toolType, gx: cell.gx, gy: cell.gy, rotation: 0 }
    if (!canPlace(layoutRef.current, OFFICE_CATALOG, object)) { setStatus('No se puede colocar aquí'); return }
    applyLayout({ ...layoutRef.current, objects: [...layoutRef.current.objects, object] }); setSelectedId(object.id); setToolType(null); setStatus('Objeto creado')
  }

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const cell = canvasPoint(event)
    if (!editing) { requestWalk(cell, layout.workers.find((worker) => worker.gx === cell.gx && worker.gy === cell.gy)); return }
    if (toolType) { createAt(cell); return }
    const worker = layout.workers.find((item) => item.gx === cell.gx && item.gy === cell.gy); const object = hitObject(cell)
    if (worker) { setSelectedWorkerId(worker.id); setSelectedId(null); dragRef.current = { kind: 'worker', id: worker.id } }
    else if (object) { setSelectedId(object.id); setSelectedWorkerId(null); dragRef.current = { kind: 'object', id: object.id } }
    else { setSelectedId(null); setSelectedWorkerId(null) }
    event.currentTarget.setPointerCapture(event.pointerId); setPreviewCell(cell)
  }
  const onCanvasPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => { if (dragRef.current) setPreviewCell(canvasPoint(event)) }
  const onCanvasPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current; dragRef.current = null; if (!drag) return
    const cell = canvasPoint(event); setPreviewCell(null)
    if (drag.kind === 'worker') { updateWorker(drag.id, { gx: cell.gx, gy: cell.gy, chairId: layout.objects.find((object) => object.type === 'chair' && object.gx === cell.gx && object.gy === cell.gy)?.id ?? '' }); setStatus('Trabajador recolocado') }
    else { const object = layout.objects.find((item) => item.id === drag.id); if (!object) return; const candidate = { ...object, gx: cell.gx, gy: cell.gy }; if (!canPlace(layout, OFFICE_CATALOG, candidate, object.id)) { setStatus('Posición no válida'); return }; updateObject(object.id, { gx: cell.gx, gy: cell.gy }); setStatus('Objeto recolocado') }
  }
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => { if (!editing) return; if (event.key.toLowerCase() === 'r') rotateSelected(); if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) deleteSelected(); if (event.ctrlKey && event.key.toLowerCase() === 'z') undo(); if (event.ctrlKey && event.key.toLowerCase() === 'y') redo(); if (event.ctrlKey && event.key.toLowerCase() === 'd') duplicateSelected() }
  const onColorChange = (id: string, field: 'skin' | 'hair' | 'shirt' | 'accent', event: ChangeEvent<HTMLInputElement>) => updateWorker(id, { [field]: event.target.value })

  return (
    <div className={`capital-room ${entering ? 'is-entering' : ''}`} onKeyDown={onKeyDown} tabIndex={-1}>
      <section className="room-scene">
        <canvas ref={canvasRef} className="office-canvas" onPointerDown={onCanvasPointerDown} onPointerMove={onCanvasPointerMove} onPointerUp={onCanvasPointerUp} onPointerCancel={() => { dragRef.current = null; setPreviewCell(null) }} aria-label="Habitación isométrica de Jesús Anguita Capital" />
        <nav className="room-menu">
          <div className="menu-title"><span>JAC</span><strong>Menú</strong></div>
          <button type="button" onClick={beginEdit}><b>+</b> Editar oficina</button>
          <button type="button" onClick={openCharacterEditor}><b>+</b> Personajes</button>
          <button type="button" onClick={() => setStatus('Configuración de la habitación')}><b>+</b> Configuración</button>
          <button type="button" onClick={onOpenJournal}><b>+</b> Volver a La Biblia</button>
        </nav>
        <div className="room-help">CLICK caminar · E abrir ficha · <span>{status}</span></div>
        <div className="room-bottom">
          <div className="director-card"><strong>JESÚS</strong><small>CEO · DIRECTOR</small></div>
          <div className="quick-actions"><button type="button" onClick={() => setStatus('Mensajes de la oficina')}>...</button><button type="button" onClick={openCharacterEditor}>NPC</button><button type="button" onClick={() => setStatus('Logros de JAC')}>LOG</button><button type="button" onClick={beginEdit}>EDIT</button></div>
          <button type="button" className="module-button" onClick={onOpenJournal}>Acceso a módulos</button>
        </div>
        {profileWorker ? <div className="room-profile"><div className="profile-title"><span>{profileWorker.label}</span><button type="button" onClick={() => setProfileWorkerId(null)}>x</button></div><p>{profileWorker.description}</p><small>{MODULE_LABELS[profileWorker.moduleId ?? 'strategies']}</small><button type="button" className="profile-primary" onClick={openAssignedModule}>Abrir {MODULE_LABELS[profileWorker.moduleId ?? 'strategies']}</button></div> : null}
      </section>
      {editing ? <aside className="room-editor">
        <div className="editor-head"><div><small>CONTROL DEL DIRECTOR</small><h2>Editar oficina</h2></div><button type="button" onClick={() => { saveLayout(); setEditing(false) }}>x</button></div>
        <div className="editor-toolbar"><button type="button" onClick={undo}>Deshacer</button><button type="button" onClick={redo}>Rehacer</button><button type="button" onClick={rotateSelected}>Rotar</button><button type="button" onClick={duplicateSelected}>Duplicar</button><button type="button" className="danger" onClick={deleteSelected}>Borrar</button></div>
        <div className="editor-save"><button type="button" onClick={resetLayout}>Restablecer diseño</button><button type="button" onClick={saveLayout}>Guardar cambios</button><button type="button" onClick={exitEdit}>Salir</button></div>
        <section className="editor-section"><h3>Personajes y etiquetas</h3><div className="worker-list">{layout.workers.map((worker) => <button type="button" key={worker.id} className={selectedWorkerId === worker.id ? 'selected' : ''} onClick={() => { setSelectedWorkerId(worker.id); setSelectedId(null) }}>{worker.label}</button>)}</div>{selectedWorker ? <><label>Etiqueta visible<input value={selectedWorker.label} onChange={(event) => updateWorker(selectedWorker.id, { label: event.target.value })} /></label><label>Descripción<textarea value={selectedWorker.description} onChange={(event) => updateWorker(selectedWorker.id, { description: event.target.value })} /></label><label>CRM al acercarte<select value={selectedWorker.moduleId ?? 'strategies'} onChange={(event) => updateWorker(selectedWorker.id, { moduleId: event.target.value as ModuleId })}>{MODULES.map((module) => <option value={module.value} key={module.value}>{module.label}</option>)}</select></label><div className="editor-grid"><label>Rostro<select value={selectedWorker.face ?? 'classic'} onChange={(event) => updateWorker(selectedWorker.id, { face: event.target.value as FaceStyle })}>{FACES.map((face) => <option value={face.value} key={face.value}>{face.label}</option>)}</select></label><label>Ropa<select value={selectedWorker.outfit ?? 'shirt'} onChange={(event) => updateWorker(selectedWorker.id, { outfit: event.target.value as OutfitStyle })}>{OUTFITS.map((outfit) => <option value={outfit.value} key={outfit.value}>{outfit.label}</option>)}</select></label></div><div className="worker-palette"><label>Piel<input type="color" value={selectedWorker.skin} onChange={(event) => onColorChange(selectedWorker.id, 'skin', event)} /></label><label>Pelo<input type="color" value={selectedWorker.hair} onChange={(event) => onColorChange(selectedWorker.id, 'hair', event)} /></label><label>Ropa<input type="color" value={selectedWorker.shirt} onChange={(event) => onColorChange(selectedWorker.id, 'shirt', event)} /></label><label>Detalle<input type="color" value={selectedWorker.accent} onChange={(event) => onColorChange(selectedWorker.id, 'accent', event)} /></label></div></> : <p>Selecciona un trabajador para personalizarlo.</p>}</section>
        <section className="editor-section"><h3>Catálogo</h3><div className="catalog-grid">{(['workstation', 'plant', 'bookshelf', 'sofa', 'coffee_table', 'water_cooler', 'lamp', 'screen'] as ToolType[]).map((type) => <button type="button" key={type} className={toolType === type ? 'active' : ''} onClick={() => setToolType(type)}><span>{type === 'workstation' ? 'PUESTO' : type.toUpperCase()}</span></button>)}</div><p>{toolType ? `Seleccionado: ${toolType}. Haz clic en una baldosa.` : 'Elige un tipo y haz clic en el suelo.'}</p></section>
        {selectedObject ? <section className="editor-section"><h3>Objeto seleccionado</h3><label>Etiqueta<input value={selectedObject.label ?? selectedObject.type} onChange={(event) => updateObject(selectedObject.id, { label: event.target.value })} /></label><label>Color<input type="color" value={selectedObject.color ?? '#BB894D'} onChange={(event) => updateObject(selectedObject.id, { color: event.target.value })} /></label><p>{selectedObject.type} · {selectedObject.gx},{selectedObject.gy}</p></section> : null}
        <section className="editor-section"><h3>Habitación</h3><div className="room-size"><label>W<input type="number" min="10" max="30" value={layout.grid.w} onChange={(event) => applyLayout({ ...layout, grid: { ...layout.grid, w: clamp(Number(event.target.value) || 10, 10, 30) } })} /></label><label>H<input type="number" min="10" max="30" value={layout.grid.h} onChange={(event) => applyLayout({ ...layout, grid: { ...layout.grid, h: clamp(Number(event.target.value) || 10, 10, 30) } })} /></label></div><p>El suelo usa una sola cuadrícula 2:1, con colisiones y guardado persistente.</p></section>
      </aside> : null}
    </div>
  )
}

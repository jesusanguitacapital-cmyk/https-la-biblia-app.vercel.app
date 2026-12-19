import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import './Office.css'

type OfficeActivity = 'desk' | 'walk' | 'screen' | 'idle'
type FurnitureKind = 'reception' | 'desk' | 'boardroom' | 'lounge' | 'plant' | 'screen' | 'server'

interface OfficePoint {
  x: number
  y: number
}

interface OfficeWorker {
  id: string
  name: string
  description: string
  x: number
  y: number
  skin: string
  hair: string
  outfit: string
  accent: string
  accessory: 'none' | 'headset' | 'cap' | 'glasses'
  activity: OfficeActivity
}

interface OfficeFurniture {
  id: string
  kind: FurnitureKind
  label: string
  x: number
  y: number
  w: number
  h: number
  rotation: number
  color: string
}

interface OfficeRoom {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
  color: string
}

interface OfficeConfig {
  player: OfficePoint
  workers: OfficeWorker[]
  furniture: OfficeFurniture[]
  rooms: OfficeRoom[]
  theme: {
    floor: string
    wall: string
    accent: string
  }
  ambientSound: boolean
}

interface OfficeViewProps {
  onOpenJournal: () => void
}

type DragState = {
  type: 'worker' | 'furniture' | 'room'
  id: string
  offsetX: number
  offsetY: number
}

const OFFICE_STORAGE_KEY = 'jesus-anguita-capital-office-v1'
const WORLD_LIMITS = { left: 3, right: 97, top: 7, bottom: 93 }
const ACTIVITY_LABELS: Record<OfficeActivity, string> = {
  desk: 'Trabajando',
  walk: 'Recorriendo la oficina',
  screen: 'Consultando una pantalla',
  idle: 'En reposo',
}
const ACTIVITY_ICONS: Record<OfficeActivity, string> = {
  desk: '⌁',
  walk: '↔',
  screen: '▣',
  idle: '·',
}
const SKIN_OPTIONS = ['#f4c7a1', '#d89572', '#8f553c', '#f0b18a', '#b86f4b']
const HAIR_OPTIONS = ['#17233b', '#4b2d23', '#8b5a2b', '#c47a3c', '#d9d9df']
const OUTFIT_OPTIONS = ['#2459d6', '#1d8f78', '#b34775', '#6b45bf', '#c16c2b', '#293349']

const createId = (prefix: string) => `${prefix}-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}`

const DEFAULT_WORKER_POSITIONS: OfficePoint[] = [
  { x: 27, y: 29 },
  { x: 39, y: 33 },
  { x: 50, y: 31 },
  { x: 62, y: 33 },
  { x: 74, y: 30 },
  { x: 30, y: 67 },
  { x: 43, y: 70 },
  { x: 56, y: 67 },
  { x: 70, y: 70 },
  { x: 83, y: 65 },
]

const createDefaultWorkers = (): OfficeWorker[] => {
  const activities: OfficeActivity[] = ['desk', 'screen', 'idle', 'walk', 'desk', 'screen', 'desk', 'idle', 'walk', 'screen']
  return DEFAULT_WORKER_POSITIONS.map((position, index) => ({
    id: `worker-${String(index + 1).padStart(2, '0')}`,
    name: `Trabajador ${String(index + 1).padStart(2, '0')}`,
    description: 'Perfil pendiente de personalizar. Este personaje no tiene responsabilidades asignadas.',
    x: position.x,
    y: position.y,
    skin: SKIN_OPTIONS[index % SKIN_OPTIONS.length],
    hair: HAIR_OPTIONS[index % HAIR_OPTIONS.length],
    outfit: OUTFIT_OPTIONS[index % OUTFIT_OPTIONS.length],
    accent: ['#60a5fa', '#f59e0b', '#34d399', '#f472b6', '#a78bfa'][index % 5],
    accessory: (['none', 'headset', 'cap', 'glasses', 'none'] as const)[index % 5],
    activity: activities[index],
  }))
}

const createDefaultFurniture = (): OfficeFurniture[] => [
  { id: 'reception-desk', kind: 'reception', label: 'Recepción', x: 12, y: 19, w: 17, h: 6, rotation: 0, color: '#b98a5d' },
  { id: 'director-desk', kind: 'desk', label: 'Despacho del director', x: 76, y: 18, w: 12, h: 6, rotation: 0, color: '#55708f' },
  { id: 'trading-table', kind: 'boardroom', label: 'Mesa de operaciones', x: 42, y: 45, w: 21, h: 7, rotation: 0, color: '#36506e' },
  { id: 'meeting-table', kind: 'boardroom', label: 'Mesa de reuniones', x: 13, y: 54, w: 19, h: 7, rotation: 0, color: '#5d4b79' },
  { id: 'lounge-sofa', kind: 'lounge', label: 'Zona de descanso', x: 74, y: 50, w: 15, h: 7, rotation: 0, color: '#2f8f8a' },
  { id: 'admin-screen', kind: 'screen', label: 'Pantalla de administración', x: 14, y: 76, w: 10, h: 5, rotation: 0, color: '#405b79' },
  { id: 'server-rack', kind: 'server', label: 'Infraestructura', x: 84, y: 77, w: 5, h: 10, rotation: 0, color: '#334155' },
  { id: 'plant-left', kind: 'plant', label: 'Planta', x: 6, y: 31, w: 4, h: 4, rotation: 0, color: '#38b87c' },
  { id: 'plant-right', kind: 'plant', label: 'Planta', x: 92, y: 34, w: 4, h: 4, rotation: 0, color: '#65c78b' },
]

const createDefaultRooms = (): OfficeRoom[] => [
  { id: 'reception', label: 'Recepción', x: 5, y: 11, w: 28, h: 27, color: '#3e74a8' },
  { id: 'director', label: 'Despacho privado', x: 67, y: 11, w: 28, h: 27, color: '#8057a6' },
  { id: 'operations', label: 'Sala de operaciones', x: 35, y: 40, w: 31, h: 28, color: '#1e8c82' },
  { id: 'meeting', label: 'Sala de reuniones', x: 5, y: 45, w: 28, h: 28, color: '#ba7540' },
  { id: 'lounge', label: 'Zona de descanso', x: 67, y: 43, w: 28, h: 28, color: '#5271b2' },
  { id: 'administration', label: 'Administración', x: 5, y: 77, w: 28, h: 13, color: '#416d68' },
]

const createDefaultConfig = (): OfficeConfig => ({
  player: { x: 49, y: 82 },
  workers: createDefaultWorkers(),
  furniture: createDefaultFurniture(),
  rooms: createDefaultRooms(),
  theme: { floor: '#101b2c', wall: '#1e3048', accent: '#72e1bb' },
  ambientSound: false,
})

const cloneConfig = (config: OfficeConfig): OfficeConfig => JSON.parse(JSON.stringify(config)) as OfficeConfig

const readOfficeConfig = (): OfficeConfig => {
  const fallback = createDefaultConfig()
  try {
    const raw = window.localStorage.getItem(OFFICE_STORAGE_KEY)
    if (!raw) return fallback
    const saved = JSON.parse(raw) as Partial<OfficeConfig>
    return {
      ...fallback,
      ...saved,
      player: { ...fallback.player, ...(saved.player ?? {}) },
      theme: { ...fallback.theme, ...(saved.theme ?? {}) },
      workers: Array.isArray(saved.workers) && saved.workers.length > 0 ? saved.workers as OfficeWorker[] : fallback.workers,
      furniture: Array.isArray(saved.furniture) ? saved.furniture as OfficeFurniture[] : fallback.furniture,
      rooms: Array.isArray(saved.rooms) && saved.rooms.length > 0 ? saved.rooms as OfficeRoom[] : fallback.rooms,
    }
  } catch {
    return fallback
  }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const distanceBetween = (a: OfficePoint, b: OfficePoint) => Math.hypot(a.x - b.x, a.y - b.y)

const getWorldPoint = (event: { clientX: number; clientY: number }, world: HTMLElement): OfficePoint => {
  const rect = world.getBoundingClientRect()
  return {
    x: clamp(((event.clientX - rect.left) / rect.width) * 100, WORLD_LIMITS.left, WORLD_LIMITS.right),
    y: clamp(((event.clientY - rect.top) / rect.height) * 100, WORLD_LIMITS.top, WORLD_LIMITS.bottom),
  }
}

const isBlocked = (point: OfficePoint, furniture: OfficeFurniture[]) => {
  if (point.x < WORLD_LIMITS.left || point.x > WORLD_LIMITS.right || point.y < WORLD_LIMITS.top || point.y > WORLD_LIMITS.bottom) return true
  return furniture.some((item) => {
    if (item.kind === 'plant') return false
    const padding = 1.4
    return point.x > item.x - padding
      && point.x < item.x + item.w + padding
      && point.y > item.y - padding
      && point.y < item.y + item.h + padding
  })
}

const getFurnitureSymbol = (kind: FurnitureKind) => ({
  reception: '▰',
  desk: '▰',
  boardroom: '◇',
  lounge: '▬',
  plant: '✣',
  screen: '▣',
  server: '▤',
}[kind])

export default function OfficeView({ onOpenJournal }: OfficeViewProps) {
  const [config, setConfig] = useState<OfficeConfig>(() => readOfficeConfig())
  const [isEntering, setIsEntering] = useState(true)
  const [isEditMode, setIsEditMode] = useState(false)
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null)
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null)
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState('Oficina lista')
  const [target, setTarget] = useState<OfficePoint | null>(null)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [mobileControls, setMobileControls] = useState(false)
  const worldRef = useRef<HTMLDivElement | null>(null)
  const playerRef = useRef<OfficePoint>(config.player)
  const configRef = useRef(config)
  const keysRef = useRef(new Set<string>())
  const targetRef = useRef<OfficePoint | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const editSnapshotRef = useRef<OfficeConfig | null>(null)
  const nearestWorker = useMemo(() => {
    const current = config.player
    return config.workers.reduce<{ worker: OfficeWorker | null; distance: number }>((closest, worker) => {
      const distance = distanceBetween(current, worker)
      return distance < closest.distance ? { worker, distance } : closest
    }, { worker: null, distance: Number.POSITIVE_INFINITY }).worker
  }, [config.player, config.workers])

  const nearestDistance = nearestWorker ? distanceBetween(config.player, nearestWorker) : Number.POSITIVE_INFINITY
  const selectedWorker = config.workers.find((worker) => worker.id === selectedWorkerId) ?? null
  const selectedFurniture = config.furniture.find((item) => item.id === selectedFurnitureId) ?? null
  const selectedRoom = config.rooms.find((room) => room.id === selectedRoomId) ?? null

  useEffect(() => {
    configRef.current = config
  }, [config])

  useEffect(() => {
    const timer = window.setTimeout(() => setIsEntering(false), 900)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const onResize = () => setMobileControls(window.matchMedia('(pointer: coarse)').matches)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    const keyMap = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'])
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (keyMap.has(key)) {
        event.preventDefault()
        keysRef.current.add(key)
      }
      if (key === 'e' && nearestWorker && !isEditMode) {
        setSelectedWorkerId(nearestWorker.id)
        setIsProfileOpen(true)
      }
      if (key === 'escape') setIsProfileOpen(false)
    }
    const onKeyUp = (event: KeyboardEvent) => keysRef.current.delete(event.key.toLowerCase())
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [isEditMode, nearestWorker])

  useEffect(() => {
    let frame = 0
    let lastTime = performance.now()
    const step = (time: number) => {
      const delta = Math.min(0.05, (time - lastTime) / 1000)
      lastTime = time
      if (!isEditMode) {
        const keys = keysRef.current
        let xDirection = 0
        let yDirection = 0
        if (keys.has('a') || keys.has('arrowleft')) xDirection -= 1
        if (keys.has('d') || keys.has('arrowright')) xDirection += 1
        if (keys.has('w') || keys.has('arrowup')) yDirection -= 1
        if (keys.has('s') || keys.has('arrowdown')) yDirection += 1

        const current = playerRef.current
        let next = { ...current }
        if (xDirection || yDirection) {
          targetRef.current = null
          setTarget(null)
          const length = Math.hypot(xDirection, yDirection) || 1
          next = {
            x: current.x + (xDirection / length) * 25 * delta,
            y: current.y + (yDirection / length) * 25 * delta,
          }
        } else if (targetRef.current) {
          const distance = distanceBetween(current, targetRef.current)
          if (distance < 0.8) {
            targetRef.current = null
            setTarget(null)
          } else {
            next = {
              x: current.x + ((targetRef.current.x - current.x) / distance) * 24 * delta,
              y: current.y + ((targetRef.current.y - current.y) / distance) * 24 * delta,
            }
          }
        }

        const furniture = configRef.current.furniture
        const xCandidate = { x: next.x, y: current.y }
        const yCandidate = { x: current.x, y: next.y }
        const resolved = {
          x: !isBlocked(xCandidate, furniture) ? xCandidate.x : current.x,
          y: !isBlocked(yCandidate, furniture) ? yCandidate.y : current.y,
        }
        if (resolved.x !== current.x || resolved.y !== current.y) {
          playerRef.current = resolved
          setConfig((previous) => ({ ...previous, player: resolved }))
        }
      }
      frame = window.requestAnimationFrame(step)
    }
    frame = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(frame)
  }, [isEditMode])

  const persistConfig = (nextConfig: OfficeConfig, message = 'Oficina guardada') => {
    setConfig(nextConfig)
    configRef.current = nextConfig
    playerRef.current = nextConfig.player
    window.localStorage.setItem(OFFICE_STORAGE_KEY, JSON.stringify(nextConfig))
    setStatusMessage(message)
  }

  const startEditing = () => {
    editSnapshotRef.current = cloneConfig(config)
    setIsEditMode(true)
    setStatusMessage('Modo de edición activo')
  }

  const saveEditing = () => {
    persistConfig(config, 'Cambios de oficina guardados')
    editSnapshotRef.current = null
    setIsEditMode(false)
  }

  const cancelEditing = () => {
    const snapshot = editSnapshotRef.current
    if (snapshot) {
      setConfig(snapshot)
      configRef.current = snapshot
      playerRef.current = snapshot.player
    }
    editSnapshotRef.current = null
    setIsEditMode(false)
    setStatusMessage('Cambios descartados')
  }

  const updateWorker = (id: string, patch: Partial<OfficeWorker>) => {
    setConfig((previous) => ({ ...previous, workers: previous.workers.map((worker) => worker.id === id ? { ...worker, ...patch } : worker) }))
  }

  const updateFurniture = (id: string, patch: Partial<OfficeFurniture>) => {
    setConfig((previous) => ({ ...previous, furniture: previous.furniture.map((item) => item.id === id ? { ...item, ...patch } : item) }))
  }

  const updateRoom = (id: string, patch: Partial<OfficeRoom>) => {
    setConfig((previous) => ({ ...previous, rooms: previous.rooms.map((room) => room.id === id ? { ...room, ...patch } : room) }))
  }

  const addWorker = () => {
    const index = config.workers.length + 1
    const worker: OfficeWorker = {
      id: createId('worker'),
      name: `Trabajador ${String(index).padStart(2, '0')}`,
      description: 'Nuevo personaje pendiente de personalizar.',
      x: 50,
      y: 84,
      skin: SKIN_OPTIONS[index % SKIN_OPTIONS.length],
      hair: HAIR_OPTIONS[index % HAIR_OPTIONS.length],
      outfit: OUTFIT_OPTIONS[index % OUTFIT_OPTIONS.length],
      accent: '#72e1bb',
      accessory: 'none',
      activity: 'idle',
    }
    setConfig((previous) => ({ ...previous, workers: [...previous.workers, worker] }))
    setSelectedWorkerId(worker.id)
    setStatusMessage('Trabajador añadido')
  }

  const removeSelectedWorker = () => {
    if (!selectedWorker || config.workers.length <= 1) return
    setConfig((previous) => ({ ...previous, workers: previous.workers.filter((worker) => worker.id !== selectedWorker.id) }))
    setSelectedWorkerId(null)
    setIsProfileOpen(false)
    setStatusMessage('Trabajador eliminado')
  }

  const moveWorkerOrder = (direction: -1 | 1) => {
    if (!selectedWorker) return
    const index = config.workers.findIndex((worker) => worker.id === selectedWorker.id)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= config.workers.length) return
    const workers = [...config.workers]
    const [moved] = workers.splice(index, 1)
    workers.splice(nextIndex, 0, moved)
    setConfig((previous) => ({ ...previous, workers }))
  }

  const addFurniture = () => {
    const item: OfficeFurniture = {
      id: createId('furniture'),
      kind: 'desk',
      label: 'Nuevo escritorio',
      x: 45,
      y: 76,
      w: 10,
      h: 5,
      rotation: 0,
      color: '#55708f',
    }
    setConfig((previous) => ({ ...previous, furniture: [...previous.furniture, item] }))
    setSelectedFurnitureId(item.id)
    setStatusMessage('Mobiliario añadido')
  }

  const removeFurniture = () => {
    if (!selectedFurniture) return
    setConfig((previous) => ({ ...previous, furniture: previous.furniture.filter((item) => item.id !== selectedFurniture.id) }))
    setSelectedFurnitureId(null)
    setStatusMessage('Mobiliario eliminado')
  }

  const beginDrag = (type: DragState['type'], id: string, event: ReactPointerEvent<HTMLElement>) => {
    if (!isEditMode || !worldRef.current) return
    event.stopPropagation()
    const point = getWorldPoint(event, worldRef.current)
    const item = type === 'worker'
      ? config.workers.find((worker) => worker.id === id)
      : type === 'furniture'
        ? config.furniture.find((furniture) => furniture.id === id)
        : config.rooms.find((room) => room.id === id)
    if (!item) return
    setSelectedWorkerId(type === 'worker' ? id : null)
    setSelectedFurnitureId(type === 'furniture' ? id : null)
    setSelectedRoomId(type === 'room' ? id : null)
    dragRef.current = { type, id, offsetX: item.x - point.x, offsetY: item.y - point.y }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const handleWorldPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || !worldRef.current) return
    const point = getWorldPoint(event, worldRef.current)
    const x = clamp(point.x + drag.offsetX, WORLD_LIMITS.left, WORLD_LIMITS.right)
    const y = clamp(point.y + drag.offsetY, WORLD_LIMITS.top, WORLD_LIMITS.bottom)
    if (drag.type === 'worker') updateWorker(drag.id, { x, y })
    if (drag.type === 'furniture') updateFurniture(drag.id, { x, y })
    if (drag.type === 'room') updateRoom(drag.id, { x, y })
  }

  const handleWorldPointerUp = () => {
    dragRef.current = null
  }

  const handleWorldPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isEditMode || !worldRef.current) return
    const targetElement = event.target as HTMLElement
    if (targetElement.closest('.office-npc, .office-furniture, .office-profile-card, .office-interaction-prompt')) return
    const point = getWorldPoint(event, worldRef.current)
    targetRef.current = point
    setTarget(point)
    setIsProfileOpen(false)
  }

  const handleWorkerClick = (worker: OfficeWorker, event: ReactMouseEvent) => {
    event.stopPropagation()
    setSelectedWorkerId(worker.id)
    if (isEditMode) return
    const distance = distanceBetween(playerRef.current, worker)
    if (distance <= 12) {
      setIsProfileOpen(true)
      setStatusMessage(`${worker.name} listo para interactuar`)
    } else {
      const nextTarget = { x: worker.x, y: worker.y + 5 }
      targetRef.current = nextTarget
      setTarget(nextTarget)
      setStatusMessage(`Acercándote a ${worker.name}`)
    }
  }

  const setDirection = (direction: string, active: boolean) => {
    if (active) keysRef.current.add(direction)
    else keysRef.current.delete(direction)
  }

  const handleOpenProfile = () => {
    if (!nearestWorker) return
    setSelectedWorkerId(nearestWorker.id)
    setIsProfileOpen(true)
  }

  const handleOpenJournal = () => {
    window.localStorage.setItem(OFFICE_STORAGE_KEY, JSON.stringify(configRef.current))
    onOpenJournal()
  }

  const toggleAmbientSound = () => {
    const nextConfig = { ...config, ambientSound: !config.ambientSound }
    if (isEditMode) {
      setConfig(nextConfig)
      setStatusMessage(nextConfig.ambientSound ? 'Ambiente activado en el borrador' : 'Ambiente apagado en el borrador')
    } else {
      persistConfig(nextConfig, nextConfig.ambientSound ? 'Ambiente activado' : 'Ambiente apagado')
    }
  }

  const workerStyle = (worker: OfficeWorker): CSSProperties => ({
    left: `${worker.x}%`,
    top: `${worker.y}%`,
    '--worker-skin': worker.skin,
    '--worker-hair': worker.hair,
    '--worker-outfit': worker.outfit,
    '--worker-accent': worker.accent,
  } as CSSProperties)

  const roomStyle = (room: OfficeRoom): CSSProperties => ({
    left: `${room.x}%`,
    top: `${room.y}%`,
    width: `${room.w}%`,
    height: `${room.h}%`,
    '--room-color': room.color,
  } as CSSProperties)

  const furnitureStyle = (item: OfficeFurniture): CSSProperties => ({
    left: `${item.x}%`,
    top: `${item.y}%`,
    width: `${item.w}%`,
    height: `${item.h}%`,
    backgroundColor: item.color,
    transform: `rotate(${item.rotation}deg)`,
  })

  return (
    <div className={`office-shell ${isEntering ? 'is-entering' : ''}`}>
      <header className="office-header">
        <div className="office-brand">
          <div className="office-brand-mark" aria-hidden="true"><span>J</span><i /></div>
          <div>
            <p className="office-eyebrow">PRIVATE CAPITAL · HEADQUARTERS</p>
            <h1>JESÚS ANGUITA <strong>CAPITAL</strong></h1>
          </div>
        </div>
        <div className="office-header-actions">
          <div className="office-live-status"><span /> Sistema operativo</div>
          <button type="button" className="office-header-button" onClick={handleOpenJournal}>Abrir La Biblia <span>↗</span></button>
        </div>
      </header>

      <main className="office-main">
        <section className="office-stage-card" aria-label="Oficina virtual">
          <div className="office-stage-toolbar">
            <div>
              <span className="office-kicker">JAC / CAMPUS 01</span>
              <h2>Centro de operaciones</h2>
            </div>
            <div className="office-stage-meta">
              <span><b>{config.workers.length}</b> personajes</span>
              <span><b>06</b> estancias</span>
              <span className="office-status-dot"><i /> En directo</span>
            </div>
          </div>

          <div className="office-viewport">
            <div
              ref={worldRef}
              className={`office-world ${isEditMode ? 'is-editing' : ''}`}
              style={{ '--office-floor': config.theme.floor, '--office-wall': config.theme.wall, '--office-accent': config.theme.accent } as CSSProperties}
              onPointerDown={handleWorldPointerDown}
              onPointerMove={handleWorldPointerMove}
              onPointerUp={handleWorldPointerUp}
              onPointerCancel={handleWorldPointerUp}
            >
              <div className="office-world-brand">JESÚS ANGUITA <b>CAPITAL</b></div>
              <div className="office-floor-lane lane-one" />
              <div className="office-floor-lane lane-two" />
              {config.rooms.map((room) => (
                <div
                  className={`office-room ${selectedRoomId === room.id ? 'is-selected' : ''}`}
                  key={room.id}
                  style={roomStyle(room)}
                  onPointerDown={(event) => beginDrag('room', room.id, event)}
                  onClick={() => isEditMode && setSelectedRoomId(room.id)}
                >
                  <span>{room.label}</span>
                  <small>{room.id === 'operations' ? 'MARKET FLOOR' : 'JAC / SPACE'}</small>
                </div>
              ))}

              {config.furniture.map((item) => (
                <div
                  className={`office-furniture kind-${item.kind} ${selectedFurnitureId === item.id ? 'is-selected' : ''}`}
                  key={item.id}
                  style={furnitureStyle(item)}
                  role="button"
                  tabIndex={isEditMode ? 0 : -1}
                  aria-label={item.label}
                  onPointerDown={(event) => beginDrag('furniture', item.id, event)}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (isEditMode) setSelectedFurnitureId(item.id)
                  }}
                >
                  <span>{getFurnitureSymbol(item.kind)}</span>
                  {item.kind !== 'plant' ? <small>{item.label}</small> : null}
                </div>
              ))}

              {config.workers.map((worker) => (
                <button
                  type="button"
                  key={worker.id}
                  className={`office-npc activity-${worker.activity} ${selectedWorkerId === worker.id ? 'is-selected' : ''} ${nearestWorker?.id === worker.id && nearestDistance <= 12 ? 'is-near' : ''}`}
                  style={workerStyle(worker)}
                  onPointerDown={(event) => beginDrag('worker', worker.id, event)}
                  onClick={(event) => handleWorkerClick(worker, event)}
                  aria-label={`${worker.name}. ${ACTIVITY_LABELS[worker.activity]}`}
                >
                  <span className="office-person-shadow" />
                  <span className="office-person">
                    <span className="office-person-head"><i className={`office-accessory accessory-${worker.accessory}`} /></span>
                    <span className="office-person-hair" />
                    <span className="office-person-body"><i /></span>
                    <span className="office-person-legs" />
                  </span>
                  <span className="office-npc-name"><b>{worker.name}</b><small>{ACTIVITY_ICONS[worker.activity]} {ACTIVITY_LABELS[worker.activity]}</small></span>
                  {nearestWorker?.id === worker.id && nearestDistance <= 12 ? <span className="office-near-ring" /> : null}
                </button>
              ))}

              <div className="office-player" style={{ left: `${playerRef.current.x}%`, top: `${playerRef.current.y}%` }} aria-label="Jesús, personaje principal">
                <span className="office-player-aura" />
                <span className="office-person office-player-person">
                  <span className="office-person-head"><i className="office-player-glasses" /></span>
                  <span className="office-person-hair" />
                  <span className="office-person-body"><i /></span>
                  <span className="office-person-legs" />
                </span>
                <span className="office-player-name">JESÚS <small>DIRECTOR</small></span>
              </div>

              {target && !isEditMode ? <span className="office-move-target" style={{ left: `${target.x}%`, top: `${target.y}%` }} /> : null}

              {nearestWorker && nearestDistance <= 12 && !isEditMode ? (
                <button type="button" className="office-interaction-prompt" onClick={handleOpenProfile}>
                  <b> E </b> Interactuar con <strong>{nearestWorker.name}</strong>
                </button>
              ) : null}

              {isProfileOpen && selectedWorker && !isEditMode ? (
                <div className="office-profile-card" onPointerDown={(event) => event.stopPropagation()}>
                  <div className="office-profile-topline"><span>PERSONAJE NPC</span><button type="button" onClick={() => setIsProfileOpen(false)} aria-label="Cerrar ficha">×</button></div>
                  <div className="office-profile-title"><span className="office-mini-avatar" style={workerStyle(selectedWorker)}><i /></span><div><h3>{selectedWorker.name}</h3><p>{ACTIVITY_LABELS[selectedWorker.activity]}</p></div></div>
                  <p>{selectedWorker.description}</p>
                  <button type="button" className="office-profile-edit" onClick={startEditing}>Editar personaje <span>→</span></button>
                </div>
              ) : null}

              {mobileControls && !isEditMode ? (
                <div className="office-mobile-pad" aria-label="Controles táctiles">
                  <button type="button" onPointerDown={() => setDirection('arrowup', true)} onPointerUp={() => setDirection('arrowup', false)} onPointerLeave={() => setDirection('arrowup', false)}>↑</button>
                  <button type="button" onPointerDown={() => setDirection('arrowleft', true)} onPointerUp={() => setDirection('arrowleft', false)} onPointerLeave={() => setDirection('arrowleft', false)}>←</button>
                  <button type="button" onPointerDown={() => setDirection('arrowdown', true)} onPointerUp={() => setDirection('arrowdown', false)} onPointerLeave={() => setDirection('arrowdown', false)}>↓</button>
                  <button type="button" onPointerDown={() => setDirection('arrowright', true)} onPointerUp={() => setDirection('arrowright', false)} onPointerLeave={() => setDirection('arrowright', false)}>→</button>
                </div>
              ) : null}

              <div className="office-controls-hint"><span>WASD</span> mover · <span>clic</span> caminar · <span>E</span> interactuar</div>
              <div className="office-camera-label"><i /> Cámara acompañando a JESÚS</div>
            </div>
          </div>
        </section>

        <aside className={`office-inspector ${isEditMode ? 'is-editing' : ''}`}>
          <div className="office-inspector-head">
            <div><span className="office-kicker">CONTROL DEL DIRECTOR</span><h2>{isEditMode ? 'Editar oficina' : 'Oficina virtual'}</h2></div>
            {!isEditMode ? <button type="button" className="office-edit-button" onClick={startEditing}>✦ Editar oficina</button> : null}
          </div>

          {isEditMode ? (
            <div className="office-save-bar"><span>Los cambios están en borrador</span><div><button type="button" className="office-cancel-button" onClick={cancelEditing}>Cancelar</button><button type="button" className="office-save-button" onClick={saveEditing}>Guardar cambios</button></div></div>
          ) : null}

          {selectedWorker ? (
            <section className="office-inspector-section">
              <div className="office-section-label"><span>01</span><h3>Personaje seleccionado</h3></div>
              <div className="office-selected-person"><span className="office-large-avatar" style={workerStyle(selectedWorker)}><i /></span><div><strong>{selectedWorker.name}</strong><small>{ACTIVITY_LABELS[selectedWorker.activity]}</small></div></div>
              {isEditMode ? (
                <div className="office-form-grid">
                  <label>Nombre<input value={selectedWorker.name} onChange={(event) => updateWorker(selectedWorker.id, { name: event.target.value })} /></label>
                  <label>Actividad<select value={selectedWorker.activity} onChange={(event) => updateWorker(selectedWorker.id, { activity: event.target.value as OfficeActivity })}>{Object.entries(ACTIVITY_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                  <label className="office-form-wide">Descripción<textarea rows={3} value={selectedWorker.description} onChange={(event) => updateWorker(selectedWorker.id, { description: event.target.value })} /></label>
                  <label>Tono de piel<select value={selectedWorker.skin} onChange={(event) => updateWorker(selectedWorker.id, { skin: event.target.value })}>{SKIN_OPTIONS.map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
                  <label>Cabello<select value={selectedWorker.hair} onChange={(event) => updateWorker(selectedWorker.id, { hair: event.target.value })}>{HAIR_OPTIONS.map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
                  <label>Vestimenta<select value={selectedWorker.outfit} onChange={(event) => updateWorker(selectedWorker.id, { outfit: event.target.value })}>{OUTFIT_OPTIONS.map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
                  <label>Accesorio<select value={selectedWorker.accessory} onChange={(event) => updateWorker(selectedWorker.id, { accessory: event.target.value as OfficeWorker['accessory'] })}><option value="none">Ninguno</option><option value="headset">Auriculares</option><option value="cap">Gorra</option><option value="glasses">Gafas</option></select></label>
                  <label className="office-color-field">Color<input type="color" value={selectedWorker.accent} onChange={(event) => updateWorker(selectedWorker.id, { accent: event.target.value })} /></label>
                </div>
              ) : <p className="office-muted-copy">Acércate para interactuar. Este NPC es visual y no tiene acceso a los módulos financieros.</p>}
              {isEditMode ? <div className="office-inline-actions"><button type="button" onClick={() => moveWorkerOrder(-1)}>↑ Orden</button><button type="button" onClick={() => moveWorkerOrder(1)}>↓ Orden</button><button type="button" className="danger" onClick={removeSelectedWorker}>Eliminar</button></div> : null}
            </section>
          ) : (
            <section className="office-empty-inspector"><span>◎</span><h3>Explora tu oficina</h3><p>Acércate a un personaje para abrir su ficha o activa el modo de edición para personalizar el campus.</p></section>
          )}

          {isEditMode ? (
            <>
              <section className="office-inspector-section compact-section">
                <div className="office-section-label"><span>02</span><h3>Personalización del espacio</h3></div>
                <div className="office-form-grid office-theme-grid">
                  <label>Suelo<input type="color" value={config.theme.floor} onChange={(event) => setConfig((previous) => ({ ...previous, theme: { ...previous.theme, floor: event.target.value } }))} /></label>
                  <label>Paredes<input type="color" value={config.theme.wall} onChange={(event) => setConfig((previous) => ({ ...previous, theme: { ...previous.theme, wall: event.target.value } }))} /></label>
                  <label>Marca<input type="color" value={config.theme.accent} onChange={(event) => setConfig((previous) => ({ ...previous, theme: { ...previous.theme, accent: event.target.value } }))} /></label>
                </div>
                <div className="office-tool-row"><button type="button" onClick={addWorker}>+ Añadir trabajador</button><button type="button" onClick={addFurniture}>+ Añadir mueble</button></div>
              </section>

              <section className="office-inspector-section compact-section">
                <div className="office-section-label"><span>03</span><h3>Mobiliario seleccionado</h3></div>
                {selectedFurniture ? <div className="office-form-grid"><label>Nombre<input value={selectedFurniture.label} onChange={(event) => updateFurniture(selectedFurniture.id, { label: event.target.value })} /></label><label>Tipo<select value={selectedFurniture.kind} onChange={(event) => updateFurniture(selectedFurniture.id, { kind: event.target.value as FurnitureKind })}>{(['reception', 'desk', 'boardroom', 'lounge', 'plant', 'screen', 'server'] as FurnitureKind[]).map((kind) => <option value={kind} key={kind}>{kind}</option>)}</select></label><label>Color<input type="color" value={selectedFurniture.color} onChange={(event) => updateFurniture(selectedFurniture.id, { color: event.target.value })} /></label><label>Giro<input type="number" value={selectedFurniture.rotation} onChange={(event) => updateFurniture(selectedFurniture.id, { rotation: Number(event.target.value) || 0 })} /></label><button type="button" className="office-delete-wide" onClick={removeFurniture}>Eliminar mueble</button></div> : <p className="office-muted-copy">Selecciona y arrastra una mesa, pantalla o planta dentro de la oficina.</p>}
              </section>

              <section className="office-inspector-section compact-section">
                <div className="office-section-label"><span>04</span><h3>Habitaciones</h3></div>
                <div className="office-room-list">{config.rooms.map((room) => <button type="button" key={room.id} className={selectedRoomId === room.id ? 'active' : ''} onClick={() => setSelectedRoomId(room.id)}><i style={{ backgroundColor: room.color }} />{room.label}<span>→</span></button>)}</div>
                {selectedRoom ? <div className="office-form-grid office-room-form"><label>Ancho<input type="number" min="10" max="60" value={selectedRoom.w} onChange={(event) => updateRoom(selectedRoom.id, { w: clamp(Number(event.target.value) || 10, 10, 60) })} /></label><label>Alto<input type="number" min="8" max="50" value={selectedRoom.h} onChange={(event) => updateRoom(selectedRoom.id, { h: clamp(Number(event.target.value) || 8, 8, 50) })} /></label><label>Color<input type="color" value={selectedRoom.color} onChange={(event) => updateRoom(selectedRoom.id, { color: event.target.value })} /></label></div> : null}
              </section>
            </>
          ) : (
            <section className="office-inspector-section office-stats-section"><div className="office-section-label"><span>JAC</span><h3>Resumen del campus</h3></div><div className="office-stat-grid"><div><strong>{config.workers.length.toString().padStart(2, '0')}</strong><span>NPC activos</span></div><div><strong>06</strong><span>Estancias</span></div><div><strong>01</strong><span>Director</span></div></div><div className="office-feature-list"><p><i /> Oficina personalizable</p><p><i /> Datos de trading aislados</p><p><i /> Acceso de administrador único</p></div></section>
          )}

          <div className="office-inspector-footer"><span>{statusMessage}</span><button type="button" onClick={toggleAmbientSound}>{config.ambientSound ? '◉ Ambiente activo' : '○ Ambiente apagado'}</button></div>
        </aside>
      </main>

      <footer className="office-footer"><span>JESÚS ANGUITA CAPITAL · Private trading office</span><span>Los personajes son NPC visuales y no tienen acceso a tus datos financieros.</span></footer>
    </div>
  )
}

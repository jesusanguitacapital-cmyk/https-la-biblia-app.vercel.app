import { useCallback, useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import * as THREE from 'three'
import type { LayoutObject, LayoutWorker, OfficeLayout, OfficeZone } from './layout'

export type SceneCell = { gx: number; gy: number }
export type SceneTarget = { kind: 'object' | 'worker' | 'wall'; id: string } | null

interface OfficeScene3DProps {
  layout: OfficeLayout
  editing: boolean
  selectedId: string | null
  selectedWorkerId: string | null
  previewCell: SceneCell | null
  frame: number
  playerMoving: boolean
  onPointerDown: (cell: SceneCell, target: SceneTarget) => void
  onPointerMove: (cell: SceneCell) => void
  onPointerUp: (cell: SceneCell) => void
  onPointerCancel: () => void
}

const palette = {
  floorA: 0xc98d55,
  floorB: 0xe7bd7b,
  floorEdge: 0x7d432b,
  wall: 0x1d263b,
  wallTrim: 0x9b5b32,
  window: 0x3a78a6,
  windowLight: 0x9bd6ef,
  desk: 0xa8632c,
  deskTop: 0xc8873f,
  chair: 0x26354c,
  chairAccent: 0x405d76,
  monitor: 0x202c3b,
  screen: 0x1d5960,
  screenLine: 0x5fe0bb,
  keyboard: 0xb9c6c6,
  plant: 0x4c8a4b,
  pot: 0xb46034,
  gold: 0xf0be3c,
  ink: 0x111827,
  player: 0x52d3b5,
}

const worldCell = (gx: number, gy: number, layout: OfficeLayout) => ({
  x: gx - layout.grid.w / 2,
  z: gy - layout.grid.h / 2,
})

const material = (color: number, options?: { transparent?: boolean; opacity?: number; roughness?: number }) => new THREE.MeshStandardMaterial({
  color,
  roughness: options?.roughness ?? .76,
  transparent: options?.transparent ?? false,
  opacity: options?.opacity ?? 1,
})

const box = (size: [number, number, number], color: number, position: [number, number, number], cast = true) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color))
  mesh.position.set(...position)
  mesh.castShadow = cast
  mesh.receiveShadow = true
  return mesh
}

const mark = (object: THREE.Object3D, target: SceneTarget) => {
  object.traverse((child) => { child.userData.target = target })
  return object
}

const disposeGroup = (group: THREE.Group) => {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
      if (child instanceof THREE.Mesh) child.geometry.dispose()
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      materials.forEach((current) => {
        if (current.map) current.map.dispose()
        current.dispose()
      })
    }
  })
  group.clear()
}

const addLabel = (root: THREE.Group, text: string, color: string, position: [number, number, number], width = 1.5) => {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const context = canvas.getContext('2d')
  if (!context) return
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = 'rgba(10, 15, 25, .92)'
  context.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 18)
  context.fill()
  context.strokeStyle = color
  context.lineWidth = 5
  context.stroke()
  context.fillStyle = '#fff'
  context.font = 'bold 34px Trebuchet MS, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text.slice(0, 24), canvas.width / 2, canvas.height / 2 + 1)
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false }))
  sprite.position.set(...position)
  sprite.scale.set(width, width * .19, 1)
  sprite.renderOrder = 20
  root.add(sprite)
}

const addOfficeSign = (root: THREE.Group, zone: OfficeZone, position: [number, number, number], width = 2.2) => {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 192
  const context = canvas.getContext('2d')
  if (!context) return
  context.fillStyle = 'rgba(12, 19, 34, .96)'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.strokeStyle = zone.color ?? '#f0be3c'
  context.lineWidth = 12
  context.strokeRect(8, 8, canvas.width - 16, canvas.height - 16)
  context.fillStyle = '#fff'
  context.font = 'bold 43px Trebuchet MS, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(zone.label.slice(0, 24), canvas.width / 2, 72)
  context.fillStyle = '#b9c9d8'
  context.font = 'bold 25px Trebuchet MS, sans-serif'
  context.fillText((zone.subtitle || 'Oficina especializada').slice(0, 30), canvas.width / 2, 132)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const frame = box([width + .12, width * .27, .08], 0x121a2a, [position[0], position[1], position[2] + .045], false)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, width * .25), new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }))
  sign.position.set(...position)
  sign.renderOrder = 21
  root.add(frame, sign)
}

const makeWallTarget = (root: THREE.Group, side: 'back' | 'left', segment: OfficeLayout['walls']['ne'][number], index: number, layout: OfficeLayout) => {
  const isBack = side === 'back'
  const offset = isBack ? segment.gx ?? index : segment.gy ?? index
  const x = isBack ? offset + .5 - layout.grid.w / 2 : -layout.grid.w / 2 - .02
  const z = isBack ? layout.grid.h / 2 + .02 : offset + .5 - layout.grid.h / 2
  const target = new THREE.Mesh(
    new THREE.PlaneGeometry(isBack ? .94 : .12, isBack ? 2.95 : 2.95),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: .001, side: THREE.DoubleSide, depthWrite: false }),
  )
  target.position.set(x, 1.8, z)
  if (!isBack) target.rotation.y = Math.PI / 2
  target.userData.target = { kind: 'wall', id: segment.id ?? `${isBack ? 'ne' : 'nw'}-${index}` } satisfies SceneTarget
  root.add(target)
}

const makeWindow = (root: THREE.Group, side: 'back' | 'left', segment: OfficeLayout['walls']['ne'][number], index: number, layout: OfficeLayout) => {
  const isBack = side === 'back'
  const offset = isBack ? segment.gx ?? index : segment.gy ?? index
  const x = isBack ? offset + .5 - layout.grid.w / 2 : -layout.grid.w / 2 + .14
  const z = isBack ? layout.grid.h / 2 - .14 : offset + .5 - layout.grid.h / 2
  const frameColor = segment.color ? new THREE.Color(segment.color).getHex() : palette.window
  const panel = box(isBack ? [.7, 2.05, .06] : [.06, 2.05, .7], frameColor, [x, 2.4, z], false)
  panel.material = material(frameColor, { roughness: .25 })
  const light = box(isBack ? [.58, 1.72, .07] : [.07, 1.72, .58], palette.windowLight, [isBack ? x : x + .04, 2.4, isBack ? z - .04 : z], false)
  light.material = material(palette.windowLight, { roughness: .2 })
  const group = new THREE.Group()
  group.add(panel, light)
  mark(group, { kind: 'wall', id: segment.id ?? `${isBack ? 'ne' : 'nw'}-${index}` })
  root.add(group)
}

const makeDoor = (root: THREE.Group, segment: OfficeLayout['walls']['ne'][number], index: number, layout: OfficeLayout) => {
  const offset = segment.gy ?? index
  const x = -layout.grid.w / 2 + .13
  const z = offset + .5 - layout.grid.h / 2
  const group = new THREE.Group()
  group.add(box([.08, 2.55, .82], segment.color ? new THREE.Color(segment.color).getHex() : 0x754421, [x, 1.28, z], false))
  group.add(box([.035, 2.25, .65], 0x9a6a40, [x + .05, 1.28, z], false))
  group.add(box([.06, .08, .08], palette.gold, [x + .1, 1.28, z - .3], false))
  mark(group, { kind: 'wall', id: segment.id ?? `nw-${index}` })
  root.add(group)
}

const addGlassPanel = (root: THREE.Group, size: [number, number, number], color: number, position: [number, number, number], opacity = .68) => {
  const panel = box(size, color, position, false)
  panel.material = material(color, { transparent: opacity < .995, opacity, roughness: .32 })
  panel.castShadow = false
  root.add(panel)
  return panel
}

const makeInteriorWindow = (root: THREE.Group, position: [number, number, number], horizontal = true) => {
  const frameColor = 0x3c6179
  const glassColor = 0xb9e8ef
  const frameSize: [number, number, number] = horizontal ? [1.16, .86, .06] : [.06, .86, 1.16]
  const glassSize: [number, number, number] = horizontal ? [.96, .65, .025] : [.025, .65, .96]
  addGlassPanel(root, frameSize, frameColor, position)
  addGlassPanel(root, glassSize, glassColor, [position[0], position[1], position[2] + (horizontal ? -.04 : -.02)])
  const crossA = horizontal ? [.035, .7, .07] : [.07, .7, .035]
  const crossB = horizontal ? [1.02, .035, .07] : [.07, .035, 1.02]
  root.add(box(crossA as [number, number, number], frameColor, position, false), box(crossB as [number, number, number], frameColor, position, false))
}

const makeSubOffice = (root: THREE.Group, zone: OfficeZone, layout: OfficeLayout) => {
  const width = Math.max(3, zone.w ?? 4)
  const depth = Math.max(3, zone.h ?? 3)
  const rotation = [0, 90, 180, 270].includes(Number(zone.rotation)) ? Number(zone.rotation) : 0
  const footprintWidth = rotation % 180 ? depth : width
  const footprintDepth = rotation % 180 ? width : depth
  const center = worldCell(zone.gx + footprintWidth / 2, zone.gy + footprintDepth / 2, layout)
  const roomColor = new THREE.Color(zone.color ?? '#d6a64f').getHex()
  const wallColor = new THREE.Color(zone.wallColor ?? zone.color ?? '#d6a64f').getHex()
  const roomDark = new THREE.Color(zone.color ?? '#d6a64f').multiplyScalar(.42).getHex()
  const wallHeight = 1.78
  const doorWidth = 1.05
  const wallOpacity = Math.max(.18, Math.min(1, zone.wallOpacity ?? .84))
  const doorSide = zone.doorSide ?? 'front'
  const doorPosition = Math.max(0, Math.min(100, zone.doorPosition ?? 50)) / 100
  const group = new THREE.Group()
  group.position.set(center.x, 0, center.z)
  group.rotation.y = THREE.MathUtils.degToRad(rotation)
  root.add(group)

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(width - .24, depth - .24), new THREE.MeshBasicMaterial({ color: roomColor, transparent: true, opacity: .13, side: THREE.DoubleSide }))
  rug.rotation.x = -Math.PI / 2
  rug.position.set(0, .012, 0)
  group.add(rug)

  const addWall = (side: 'front' | 'back' | 'left' | 'right') => {
    const horizontal = side === 'front' || side === 'back'
    const length = horizontal ? width : depth
    const wallCoordinate = side === 'front' ? depth / 2 : side === 'back' ? -depth / 2 : side === 'right' ? width / 2 : -width / 2
    const doorOnThisSide = side === doorSide
    const doorCenter = -length / 2 + doorWidth / 2 + (length - doorWidth) * doorPosition
    const addPanel = (start: number, end: number) => {
      if (end - start <= .05) return
      const centerPoint = (start + end) / 2
      addGlassPanel(group, horizontal ? [end - start, wallHeight, .1] : [.1, wallHeight, end - start], wallColor, horizontal ? [centerPoint, wallHeight / 2, wallCoordinate] : [wallCoordinate, wallHeight / 2, centerPoint], wallOpacity)
    }
    if (doorOnThisSide) {
      addPanel(-length / 2, doorCenter - doorWidth / 2)
      addPanel(doorCenter + doorWidth / 2, length / 2)
      const doorGroup = new THREE.Group()
      const horizontalDoor = horizontal
      const doorPoint: [number, number, number] = horizontalDoor ? [doorCenter, wallHeight / 2 - .02, wallCoordinate] : [wallCoordinate, wallHeight / 2 - .02, doorCenter]
      const panel = box(horizontalDoor ? [doorWidth - .12, wallHeight - .16, .045] : [.045, wallHeight - .16, doorWidth - .12], 0x7b4b31, doorPoint, false)
      panel.material = material(0x7b4b31, { transparent: true, opacity: .9, roughness: .55 })
      doorGroup.add(panel)
      const postA: [number, number, number] = horizontalDoor ? [doorCenter - doorWidth / 2, wallHeight / 2, wallCoordinate] : [wallCoordinate, wallHeight / 2, doorCenter - doorWidth / 2]
      const postB: [number, number, number] = horizontalDoor ? [doorCenter + doorWidth / 2, wallHeight / 2, wallCoordinate] : [wallCoordinate, wallHeight / 2, doorCenter + doorWidth / 2]
      doorGroup.add(box([.08, wallHeight, .08], roomDark, postA, false), box([.08, wallHeight, .08], roomDark, postB, false))
      const handle: [number, number, number] = horizontalDoor ? [doorCenter - .28, 1.02, wallCoordinate + (side === 'front' ? .08 : -.08)] : [wallCoordinate + (side === 'right' ? .08 : -.08), 1.02, doorCenter - .28]
      doorGroup.add(box([.05, .06, .05], palette.gold, handle, false))
      group.add(doorGroup)
    } else addPanel(-length / 2, length / 2)
  }

  addWall('front'); addWall('back'); addWall('left'); addWall('right')
  const trim = roomDark
  group.add(
    box([width + .16, .12, .14], trim, [0, .16, -depth / 2], false),
    box([width + .16, .12, .14], trim, [0, .16, depth / 2], false),
    box([.14, wallHeight + .12, .14], trim, [-width / 2, (wallHeight + .12) / 2, -depth / 2], false),
    box([.14, wallHeight + .12, .14], trim, [width / 2, (wallHeight + .12) / 2, -depth / 2], false),
    box([.14, wallHeight + .12, .14], trim, [-width / 2, (wallHeight + .12) / 2, depth / 2], false),
    box([.14, wallHeight + .12, .14], trim, [width / 2, (wallHeight + .12) / 2, depth / 2], false),
    box([width + .16, .12, .14], trim, [0, wallHeight + .08, -depth / 2], false),
    box([width + .16, .12, .14], trim, [0, wallHeight + .08, depth / 2], false),
  )
  if (zone.showWindows) {
    makeInteriorWindow(group, [-width * .22, 1.35, -depth / 2 - .055])
    makeInteriorWindow(group, [width * .22, 1.35, -depth / 2 - .055])
  }

  for (let step = 0; step < 3; step += 1) {
    group.add(box([1.24 - step * .08, .12 + step * .05, .26], roomColor, [0, .06 + step * .05, depth / 2 + .18 + step * .22], false))
  }

  const deskZ = -depth / 2 + .98
  group.add(box([1.52, .14, .68], palette.deskTop, [0, .92, deskZ]), box([.1, .88, .1], palette.desk, [-.62, .46, deskZ - .2]), box([.1, .88, .1], palette.desk, [.62, .46, deskZ - .2]))
  group.add(box([.48, .34, .06], palette.monitor, [0, 1.28, deskZ + .06]), box([.07, .24, .07], palette.monitor, [0, 1.1, deskZ + .06]), box([.32, .04, .2], palette.monitor, [0, .96, deskZ + .06]))
  group.add(box([.62, .08, .62], palette.chair, [0, .5, deskZ + .72]), box([.52, .68, .1], palette.chairAccent, [0, .88, deskZ + .86]))
  const plant = makePlantModel(zone.color)
  plant.position.set(width / 2 - .55, 0, depth / 2 - .55)
  group.add(plant)
  group.add(box([.07, .66, .07], palette.gold, [-width / 2 + .55, .4, depth / 2 - .58], false), box([.34, .18, .28], palette.gold, [-width / 2 + .55, .78, depth / 2 - .58], false))
  addOfficeSign(group, zone, [0, 2.44, depth / 2 - .1], 2.28)
}

const makeAvatar = (worker: LayoutWorker, seated: boolean, frame: number) => {
  const group = new THREE.Group()
  const skin = new THREE.Color(worker.skin)
  const hair = new THREE.Color(worker.hair)
  const shirt = new THREE.Color(worker.shirt)
  const legOffset = worker.activity === 'walk' && frame % 2 ? .05 : 0
  group.add(box([.42, .34, .34], skin.getHex(), [0, 1.58, 0]))
  group.add(box([.48, .16, .43], hair.getHex(), [0, 1.84, 0]))
  group.add(box([.62, .68, .38], shirt.getHex(), [0, 1.12, 0]))
  group.add(box([.14, .5, .15], skin.getHex(), [-.36, 1.18, 0]), box([.14, .5, .15], skin.getHex(), [.36, 1.18, 0]))
  const legY = seated ? .7 : .52
  group.add(box([.18, .52, .2], 0x29364e, [-.14 - legOffset, legY, 0]), box([.18, .52, .2], 0x29364e, [.14 + legOffset, legY, 0]))
  if (worker.face === 'glasses') group.add(box([.3, .035, .025], 0x1d273b, [0, 1.59, -.2], false))
  if (worker.face === 'beard') group.add(box([.18, .11, .04], hair.getHex(), [0, 1.48, -.2], false))
  if (worker.outfit === 'jacket') group.add(box([.035, .5, .42], 0xe7c47e, [0, 1.13, -.2], false))
  if (worker.outfit === 'hoodie') group.add(box([.34, .05, .04], new THREE.Color(worker.accent).getHex(), [0, 1.26, -.21], false))
  return group
}

const makeWorkstation = (desk: LayoutObject, chair: LayoutObject | undefined, worker: LayoutWorker | undefined, layout: OfficeLayout, frame: number) => {
  const group = new THREE.Group()
  const center = worldCell(desk.gx + 1, desk.gy + .5, layout)
  group.position.set(center.x, 0, center.z)
  group.rotation.y = THREE.MathUtils.degToRad(desk.rotation)
  group.userData.kind = 'workstation'
  const deskColor = desk.color ? new THREE.Color(desk.color).getHex() : palette.desk
  group.add(box([1.98, .16, .92], deskColor === palette.desk ? palette.deskTop : deskColor, [0, 1.02, 0]))
  group.add(box([.11, 1.02, .11], palette.desk, [-.82, .5, -.34]), box([.11, 1.02, .11], palette.desk, [.82, .5, -.34]))
  group.add(box([.11, 1.02, .11], palette.desk, [-.82, .5, .34]), box([.11, 1.02, .11], palette.desk, [.82, .5, .34]))
  group.add(box([.7, .1, .62], palette.chair, [0, .6, -1.02]), box([.58, .78, .12], palette.chairAccent, [0, 1.02, -1.16]))
  group.add(box([.09, .34, .09], palette.chair, [0, .32, -1.02]))
  group.add(box([.72, .05, .72], palette.chair, [0, .12, -1.02]))
  const monitor = box([.54, .42, .08], palette.monitor, [.38, 1.38, .08])
  const screen = box([.42, .28, .02], palette.screen, [.38, 1.4, .035], false)
  const graph = box([.24, .025, .012], palette.screenLine, [.38, 1.43, .018], false)
  graph.rotation.z = -.22
  group.add(monitor, screen, graph, box([.08, .27, .08], palette.monitor, [.38, 1.15, .08]), box([.46, .06, .22], palette.monitor, [.38, 1.02, .08]))
  group.add(box([.43, .035, .2], palette.keyboard, [-.28, 1.12, -.18], false), box([.07, .03, .07], palette.gold, [-.02, 1.12, -.18], false))
  if (worker) {
    const avatar = makeAvatar(worker, true, frame)
    avatar.position.set(0, -.05, -1.05)
    group.add(avatar)
    avatar.traverse((child) => { child.userData.target = { kind: 'worker', id: worker.id } satisfies SceneTarget })
  }
  if (chair) group.userData.chairId = chair.id
  if (worker) group.userData.workerId = worker.id
  group.traverse((child) => {
    if (!child.userData.target) child.userData.target = { kind: 'object', id: desk.id } satisfies SceneTarget
  })
  return group
}

const makePlantModel = (color?: string) => {
  const group = new THREE.Group()
  group.add(box([.42, .32, .42], color ? new THREE.Color(color).getHex() : palette.pot, [0, .16, 0]))
  group.add(box([.09, .76, .09], palette.pot, [0, .7, 0]))
  for (const [x, y, z, scale] of [[-.25, 1.05, 0, 1], [.25, 1.08, .02, 1], [-.05, 1.35, 0, 1], [.12, 1.22, -.2, 1]] as Array<[number, number, number, number]>) {
    const leaf = box([.42 * scale, .08, .2 * scale], palette.plant, [x, y, z])
    leaf.rotation.z = x < 0 ? -.4 : .4
    group.add(leaf)
  }
  return group
}

const makePlant = (object: LayoutObject, layout: OfficeLayout) => {
  const group = makePlantModel(object.color)
  const point = worldCell(object.gx + .5, object.gy + .5, layout)
  group.position.set(point.x, 0, point.z)
  return group
}

const makeObject = (object: LayoutObject, layout: OfficeLayout) => {
  const point = worldCell(object.gx + .5, object.gy + .5, layout)
  const group = new THREE.Group()
  group.position.set(point.x, 0, point.z)
  group.rotation.y = THREE.MathUtils.degToRad(object.rotation)
  switch (object.type) {
    case 'plant': return makePlant(object, layout)
    case 'sofa': group.add(box([2.7, .42, .7], 0x405875, [0, .36, 0]), box([2.7, .75, .16], 0x536a87, [0, .8, -.25])); break
    case 'coffee_table': group.add(box([1.5, .1, .7], palette.deskTop, [0, .62, 0]), box([.1, .6, .1], palette.desk, [0, .3, 0])); break
    case 'water_cooler': group.add(box([.45, .8, .45], 0xd7e4de, [0, .4, 0]), box([.4, .28, .4], 0x5ca4c4, [0, .98, 0])); break
    case 'bookshelf': group.add(box([.8, 2.55, .28], 0x754421, [0, 1.3, 0])); for (let row = 0; row < 4; row += 1) group.add(box([.62, .05, .03], 0x9a6a40, [0, .54 + row * .5, -.16])); break
    case 'lamp': group.add(box([.08, .75, .08], palette.gold, [0, .4, 0]), box([.4, .23, .35], palette.gold, [0, .85, 0])); break
    case 'screen': group.add(box([1.1, .64, .06], palette.monitor, [0, 1.5, 0]), box([.06, .7, .06], palette.monitor, [0, 1.12, 0]), box([.7, .05, .25], palette.monitor, [0, .78, 0])); break
    default: group.add(box([.7, .4, .7], palette.deskTop, [0, .2, 0])); break
  }
  return group
}

const makeTextTexture = (text: string) => {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = '#141628'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.strokeStyle = '#f0be3c'
  context.lineWidth = 14
  context.strokeRect(12, 12, canvas.width - 24, canvas.height - 24)
  context.fillStyle = '#fff'
  context.font = 'bold 78px Trebuchet MS, sans-serif'
  context.textAlign = 'center'
  context.fillText('JESÚS ANGUITA', 512, 120)
  context.fillStyle = '#f0be3c'
  context.font = 'bold 67px Trebuchet MS, sans-serif'
  context.fillText(text || 'CAPITAL', 512, 198)
  return new THREE.CanvasTexture(canvas)
}

export default function OfficeScene3D({ layout, editing, selectedId, selectedWorkerId, previewCell, frame, playerMoving, onPointerDown, onPointerMove, onPointerUp, onPointerCancel }: OfficeScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const rootRef = useRef<THREE.Group | null>(null)
  const roomRef = useRef<THREE.Group | null>(null)
  const cameraState = useRef({ angle: -Math.PI / 4, zoom: 1, panX: 0, panZ: 0 })
  const raycasterRef = useRef(new THREE.Raycaster())
  const pointerRef = useRef(new THREE.Vector2())
  const groundRef = useRef<THREE.Mesh | null>(null)
  const draggingCameraRef = useRef(false)
  const lastPointerRef = useRef({ x: 0, y: 0 })
  const gridSizeRef = useRef({ w: layout.grid.w, h: layout.grid.h })
  gridSizeRef.current = { w: layout.grid.w, h: layout.grid.h }

  const updateCamera = useCallback(() => {
    const camera = cameraRef.current
    const container = containerRef.current
    if (!camera || !container) return
    const aspect = Math.max(.5, container.clientWidth / Math.max(1, container.clientHeight))
    const size = Math.max(gridSizeRef.current.w, gridSizeRef.current.h) * 1.13 / cameraState.current.zoom
    camera.left = -size * aspect / 2
    camera.right = size * aspect / 2
    camera.top = size / 2
    camera.bottom = -size / 2
    camera.near = .1
    camera.far = 100
    const distance = 28
    const angle = cameraState.current.angle
    camera.position.set(Math.cos(angle) * distance + cameraState.current.panX, 22, Math.sin(angle) * distance + cameraState.current.panZ)
    camera.lookAt(cameraState.current.panX, 0, cameraState.current.panZ)
    camera.updateProjectionMatrix()
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x2d4d70)
    const camera = new THREE.OrthographicCamera()
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    container.prepend(renderer.domElement)
    const root = new THREE.Group()
    const room = new THREE.Group()
    scene.add(root)
    root.add(room)
    scene.add(new THREE.HemisphereLight(0xffefd2, 0x16243d, 2.1))
    const keyLight = new THREE.DirectionalLight(0xffd9a1, 3.2)
    keyLight.position.set(-7, 16, -10)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(2048, 2048)
    keyLight.shadow.camera.left = -14
    keyLight.shadow.camera.right = 14
    keyLight.shadow.camera.top = 14
    keyLight.shadow.camera.bottom = -14
    scene.add(keyLight)
    sceneRef.current = scene
    cameraRef.current = camera
    rendererRef.current = renderer
    rootRef.current = root
    roomRef.current = room
    const resize = () => { renderer.setSize(container.clientWidth, container.clientHeight, false); updateCamera() }
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    resize()
    let animation = 0
    const render = () => { renderer.render(scene, camera); animation = window.requestAnimationFrame(render) }
    render()
    return () => { window.cancelAnimationFrame(animation); observer.disconnect(); renderer.dispose(); scene.clear(); renderer.domElement.remove(); sceneRef.current = null; cameraRef.current = null; rendererRef.current = null; rootRef.current = null; roomRef.current = null }
  }, [updateCamera])

  useEffect(() => { updateCamera() }, [layout.grid.w, layout.grid.h, updateCamera])

  useEffect(() => {
    const room = roomRef.current
    if (!room) return
    disposeGroup(room)
    const floor = new THREE.Group()
    const wall = new THREE.Group()
    const furniture = new THREE.Group()
    const labels = new THREE.Group()
    const interactive = new THREE.Group()
    const floorWidth = layout.grid.w
    const floorDepth = layout.grid.h
    for (let gy = 0; gy < floorDepth; gy += 1) for (let gx = 0; gx < floorWidth; gx += 1) {
      const point = worldCell(gx + .5, gy + .5, layout)
      floor.add(box([.98, .08, .98], (gx + gy) % 2 ? palette.floorA : palette.floorB, [point.x, -.04, point.z], false))
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(floorWidth, floorDepth), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }))
    ground.rotation.x = -Math.PI / 2
    ground.userData.kind = 'ground'
    groundRef.current = ground
    floor.add(ground)
    wall.add(box([floorWidth + .3, 3.8, .25], palette.wall, [0, 1.9, floorDepth / 2], false))
    wall.add(box([.25, 3.8, floorDepth + .3], palette.wall, [-floorWidth / 2, 1.9, 0], false))
    wall.add(box([floorWidth + .45, .16, .3], palette.wallTrim, [0, 3.84, floorDepth / 2], false))
    wall.add(box([.3, .16, floorDepth + .45], palette.wallTrim, [-floorWidth / 2, 3.84, 0], false))
    layout.walls.ne.forEach((segment, index) => {
      if (segment.kind === 'window') makeWindow(wall, 'back', segment, index, layout)
      else makeWallTarget(wall, 'back', segment, index, layout)
    })
    layout.walls.nw.forEach((segment, index) => {
      if (segment.kind === 'window') makeWindow(wall, 'left', segment, index, layout)
      else if (segment.kind === 'door') makeDoor(wall, segment, index, layout)
      else makeWallTarget(wall, 'left', segment, index, layout)
    })
    const sign = layout.objects.find((object) => object.type === 'sign_logo')
    if (sign) {
      const texture = makeTextTexture('CAPITAL')
      if (texture) { const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.12), new THREE.MeshBasicMaterial({ map: texture, transparent: true })); signMesh.position.set(sign.gx - floorWidth / 2 + 2, 2.55, floorDepth / 2 - .16); signMesh.rotation.y = Math.PI; wall.add(signMesh) }
    }
    layout.zones.forEach((zone) => makeSubOffice(wall, zone, layout))
    const desks = layout.objects.filter((object) => object.type === 'desk')
    const mountedIds = new Set(layout.objects.filter((object) => object.mount).map((object) => object.id))
    const groupedIds = new Set<string>()
    for (const desk of desks) {
      const chair = layout.objects.find((object) => object.id === `chair_${desk.id.replace('desk_', '')}` || (object.type === 'chair' && object.gx === desk.gx && object.gy === desk.gy - 1))
      const worker = layout.workers.find((item) => item.chairId === chair?.id || (chair && item.gx === chair.gx && item.gy === chair.gy))
      const station = makeWorkstation(desk, chair, worker, layout, frame)
      furniture.add(station)
      groupedIds.add(desk.id); if (chair) groupedIds.add(chair.id)
      layout.objects.filter((object) => object.mount === desk.id).forEach((object) => groupedIds.add(object.id))
      if (worker) { groupedIds.add(worker.id); addLabel(labels, worker.label, worker.accent, [station.position.x, 2.62, station.position.z - 1.05], 1.65) }
    }
    for (const object of layout.objects) {
      if (groupedIds.has(object.id) || mountedIds.has(object.id) || object.type === 'desk' || object.type === 'chair' || object.type === 'sign_logo') continue
      furniture.add(mark(makeObject(object, layout), { kind: 'object', id: object.id }))
    }
    const playerPoint = worldCell(layout.player.spawn[0] + .5, layout.player.spawn[1] + .5, layout)
    const playerWorker: LayoutWorker = { id: 'player', label: 'JESÚS', description: 'Director', gx: 0, gy: 0, chairId: '', skin: '#E2A883', hair: '#1D273B', shirt: '#52D3B5', accent: '#F0BE3C', activity: playerMoving ? 'walk' : 'idle_stand', face: 'classic', outfit: 'shirt', moduleId: 'strategies' }
    const player = makeAvatar(playerWorker, false, frame)
    player.position.set(playerPoint.x, 0, playerPoint.z)
    const playerGroup = mark(player, null)
    furniture.add(playerGroup)
    addLabel(labels, 'JESÚS', '#f0be3c', [playerPoint.x, 2.35, playerPoint.z], 1.1)
    if (editing && selectedWorkerId) {
      const worker = layout.workers.find((item) => item.id === selectedWorkerId)
      if (worker) { const point = worldCell(worker.gx + .5, worker.gy + .5, layout); const ring = new THREE.Mesh(new THREE.RingGeometry(.58, .65, 4), new THREE.MeshBasicMaterial({ color: 0x72e1bb, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(point.x, .06, point.z); furniture.add(ring) }
    }
    if (editing && selectedId) {
      const selected = layout.objects.find((object) => object.id === selectedId)
      if (selected) { const point = worldCell(selected.gx + .5, selected.gy + .5, layout); const ring = new THREE.Mesh(new THREE.RingGeometry(.62, .7, 4), new THREE.MeshBasicMaterial({ color: palette.gold, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(point.x, .07, point.z); furniture.add(ring) }
    }
    if (previewCell) { const point = worldCell(previewCell.gx + .5, previewCell.gy + .5, layout); const ring = new THREE.Mesh(new THREE.RingGeometry(.62, .68, 4), new THREE.MeshBasicMaterial({ color: 0x7be4b5, transparent: true, opacity: .8, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(point.x, .08, point.z); furniture.add(ring) }
    room.add(floor, wall, furniture, labels, interactive)
    updateCamera()
  }, [layout, editing, selectedId, selectedWorkerId, previewCell, frame, playerMoving, updateCamera])

  const cellFromEvent = (event: { clientX: number; clientY: number }) => {
    const container = containerRef.current
    const camera = cameraRef.current
    const ground = groundRef.current
    if (!container || !camera || !ground) return { gx: 0, gy: 0 }
    const rect = container.getBoundingClientRect()
    pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    pointerRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    raycasterRef.current.setFromCamera(pointerRef.current, camera)
    const hit = raycasterRef.current.intersectObject(ground, false)[0]
    const x = hit?.point.x ?? 0
    const z = hit?.point.z ?? 0
    return { gx: Math.max(0, Math.min(layout.grid.w - 1, Math.floor(x + layout.grid.w / 2))), gy: Math.max(0, Math.min(layout.grid.h - 1, Math.floor(z + layout.grid.h / 2))) }
  }

  const targetFromEvent = (event: { clientX: number; clientY: number }): SceneTarget => {
    const container = containerRef.current
    const camera = cameraRef.current
    const room = roomRef.current
    if (!container || !camera || !room) return null
    const rect = container.getBoundingClientRect()
    pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    pointerRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    raycasterRef.current.setFromCamera(pointerRef.current, camera)
    const hits = raycasterRef.current.intersectObject(room, true)
    return (hits.find((hit) => hit.object.userData.target)?.object.userData.target as SceneTarget) ?? null
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return
      if (event.key === '+' || event.key === '=') { cameraState.current.zoom = Math.min(1.7, cameraState.current.zoom * 1.12); updateCamera() }
      if (event.key === '-') { cameraState.current.zoom = Math.max(.65, cameraState.current.zoom / 1.12); updateCamera() }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [updateCamera])

  const onPointerDownInternal = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button === 1 || event.button === 2) { draggingCameraRef.current = true; lastPointerRef.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); return }
    onPointerDown(cellFromEvent(event), targetFromEvent(event))
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMoveInternal = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingCameraRef.current) { const dx = event.clientX - lastPointerRef.current.x; const dy = event.clientY - lastPointerRef.current.y; lastPointerRef.current = { x: event.clientX, y: event.clientY }; cameraState.current.panX -= dx * .025; cameraState.current.panZ += dy * .025; updateCamera(); return }
    onPointerMove(cellFromEvent(event))
  }
  const onPointerUpInternal = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingCameraRef.current) { draggingCameraRef.current = false; return }
    onPointerUp(cellFromEvent(event))
  }

  return <div ref={containerRef} className="office-scene-3d" onContextMenu={(event) => event.preventDefault()} onPointerDown={onPointerDownInternal} onPointerMove={onPointerMoveInternal} onPointerUp={onPointerUpInternal} onPointerCancel={() => { draggingCameraRef.current = false; onPointerCancel() }} aria-label="Habitación 3D isométrica de Jesús Anguita Capital">
    <div className="scene-camera-controls" aria-label="Controles de cámara" onPointerDown={(event) => event.stopPropagation()} onPointerMove={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}>
      <button type="button" title="Alejar" onClick={() => { cameraState.current.zoom = Math.max(.65, cameraState.current.zoom / 1.12); updateCamera() }}>−</button>
      <button type="button" title="Acercar" onClick={() => { cameraState.current.zoom = Math.min(1.7, cameraState.current.zoom * 1.12); updateCamera() }}>+</button>
      <button type="button" title="Restablecer vista" onClick={() => { cameraState.current = { angle: -Math.PI / 4, zoom: 1, panX: 0, panZ: 0 }; updateCamera() }}>⌂</button>
    </div>
  </div>
}

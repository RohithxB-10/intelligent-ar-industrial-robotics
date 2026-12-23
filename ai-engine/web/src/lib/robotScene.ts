import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { ComponentId, JointAxis, JointId } from '../data/components'
import { COMPONENT_DETAIL_BY_NAME, ROBOT_META } from '../data/components'
import type { DisassemblyVisuals } from './trainingEngine'
import { EMPTY_DISASSEMBLY_VISUALS } from './trainingEngine'
import type { CameraPreset } from '../types'
import type { ArSceneGuidance, GuidanceDirection } from './arRepairGuide'

interface MaterialSnapshot {
  material: THREE.MeshStandardMaterial
  origColor: THREE.Color
  origOpacity: number
  origTransparent: boolean
  origDepthWrite: boolean
  isShellMat: boolean
  isCableMat: boolean
}

interface PartMeta {
  partId: ComponentId
  detailName?: string
  boltIndex?: number
  isShell: boolean
  materials: MaterialSnapshot[]
}

interface JointRig {
  id: ComponentId
  node: THREE.Object3D
  restPosition: THREE.Vector3
  restQuaternion: THREE.Quaternion
  axisVector: THREE.Vector3 | null
  targetAngleRad: number
  currentAngleRad: number
  phaseOffset: number
  amplitude: number
}

interface RobotSceneCallbacks {
  onSelect: (id: ComponentId, detailName?: string) => void
  onMeasure: (distance: number | null) => void
  onVrChange?: (active: boolean, mode: 'webxr' | 'desktop') => void
}

const MODEL_URL = '/models/industrial_robot_detailed_xray.glb'

const PART_ORDER: ComponentId[] = ['BASE', 'J1', 'J2', 'J3', 'J4', 'J5', 'J6']
const PART_SET = new Set<string>(PART_ORDER)

const EXPLODE_OFFSETS: Record<ComponentId, [number, number, number]> = {
  BASE: [0, 0, 0],
  J1: [0, 0.16, 0],
  J2: [0.1, 0.14, 0],
  J3: [0, 0.18, 0],
  J4: [0.22, 0, 0],
  J5: [0.16, 0, 0],
  J6: [0.14, 0, 0],
}

const SIM_MOTION: Record<JointId, { amplitude: number; phase: number }> = {
  J1: { amplitude: 0.45, phase: 0 },
  J2: { amplitude: 0.16, phase: 0.6 },
  J3: { amplitude: 0.22, phase: 1.2 },
  J4: { amplitude: 0.4, phase: 1.8 },
  J5: { amplitude: 0.28, phase: 2.4 },
  J6: { amplitude: 0.65, phase: 0.4 },
}

const DEFAULT_TARGET = new THREE.Vector3(0.3, 0.72, 0)
const DEFAULT_SPHERICAL = { theta: 0.65, phi: 1.15, radius: 3.4 }

// Convert Blender Z-up coordinates [x, y, z] to glTF/Three.js Y-up (x, z, -y).
function blenderPointToThree([x, y, z]: [number, number, number]): THREE.Vector3 {
  if (ROBOT_META.robot.coordinate_system === 'Blender') {
    return new THREE.Vector3(x, z, -y)
  }
  return new THREE.Vector3(x, y, z)
}

function blenderAxisToThree(axis: JointAxis): THREE.Vector3 {
  if (ROBOT_META.robot.coordinate_system === 'Blender') {
    if (axis === 'X') return new THREE.Vector3(1, 0, 0)
    if (axis === 'Y') return new THREE.Vector3(0, 0, -1)
    return new THREE.Vector3(0, 1, 0)
  }
  if (axis === 'X') return new THREE.Vector3(1, 0, 0)
  if (axis === 'Y') return new THREE.Vector3(0, 1, 0)
  return new THREE.Vector3(0, 0, 1)
}

function resolveSemanticPartId(name: string, fallback: ComponentId): ComponentId {
  const match = name.match(/^(BASE|J[1-6])(?:_|$)/)
  return match ? (match[1] as ComponentId) : fallback
}

function resolveKnownDetailName(nodeName: string): string | undefined {
  if (!nodeName) return undefined
  if (COMPONENT_DETAIL_BY_NAME.has(nodeName)) return nodeName
  if (nodeName.startsWith('J5_conical_washer_')) return 'J5_conical_washers_5x'
  return undefined
}

const METALLIC_FINISHES: Record<
  string,
  { color?: string; metalness?: number; roughness?: number }
> = {
  Shell_Orange: { color: '#A5B0BD', metalness: 0.84, roughness: 0.27 },
  Shell_Base: { color: '#2C3542', metalness: 0.82, roughness: 0.38 },
  Shell_Flange: { color: '#DCE3EC', metalness: 0.94, roughness: 0.18 },
  Cable_Black: { color: '#111827', metalness: 0.12, roughness: 0.72 },
  Steel_Bright: { metalness: 0.92, roughness: 0.2 },
  Steel_Dark: { metalness: 0.88, roughness: 0.32 },
  Aluminium: { metalness: 0.88, roughness: 0.26 },
  Gear_Gold: { metalness: 0.9, roughness: 0.24 },
  Copper: { metalness: 0.92, roughness: 0.22 },
  Flange_Red: { metalness: 0.78, roughness: 0.26 },
  Motor_Blue: { metalness: 0.72, roughness: 0.3 },
}

function cloneMeshMaterials(mesh: THREE.Mesh): MaterialSnapshot[] {
  const rawList = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  const clonedList: THREE.MeshStandardMaterial[] = []
  const snapshots: MaterialSnapshot[] = []

  for (const raw of rawList) {
    const cloned =
      raw instanceof THREE.MeshStandardMaterial
        ? raw.clone()
        : new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.4, metalness: 0.4 })
    const finish = METALLIC_FINISHES[cloned.name]
    if (finish) {
      if (finish.color) cloned.color.set(finish.color)
      if (finish.metalness !== undefined) cloned.metalness = finish.metalness
      if (finish.roughness !== undefined) cloned.roughness = finish.roughness
    }
    clonedList.push(cloned)
    snapshots.push({
      material: cloned,
      origColor: cloned.color.clone(),
      origOpacity: cloned.opacity,
      origTransparent: cloned.transparent,
      origDepthWrite: cloned.depthWrite,
      isShellMat: cloned.name.startsWith('Shell_'),
      isCableMat: cloned.name.startsWith('Cable_'),
    })
  }

  mesh.material = clonedList.length === 1 ? clonedList[0] : clonedList
  return snapshots
}

function disposeObjectResources(root: THREE.Object3D) {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      object.geometry.dispose()
      const material = object.material
      if (Array.isArray(material)) material.forEach((item) => item.dispose())
      else material.dispose()
    }
  })
}

export class RobotScene {
  private container: HTMLElement
  private callbacks: RobotSceneCallbacks
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private xrRig: THREE.Group
  private robotRoot: THREE.Group
  private measureGroup: THREE.Group
  private axisGizmo: THREE.Group
  private arGuidanceGroup: THREE.Group
  private arGuidanceHalo!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
  private arGuidanceRing!: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
  private arGuidanceArrow!: THREE.ArrowHelper

  private partMeta = new Map<THREE.Mesh, PartMeta>()
  private partGroups = new Map<ComponentId, THREE.Mesh[]>()
  private detailGroups = new Map<string, THREE.Mesh[]>()
  private jointRigs: JointRig[] = []
  private allParts: THREE.Mesh[] = []

  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2()
  private xrControllers: THREE.Group[] = []
  private xrTempMatrix = new THREE.Matrix4()

  private selectedId: ComponentId = 'J3'
  private selectedDetail: string | null = null
  private disassembly: DisassemblyVisuals = EMPTY_DISASSEMBLY_VISUALS
  private activeBoltMaterials: THREE.MeshStandardMaterial[] = []
  private activeFaultMaterials: THREE.MeshStandardMaterial[] = []
  private arGuidance: ArSceneGuidance | null = null
  private xrayMode = true
  private vrWalkMode = false
  private xrSession: XRSession | null = null

  private spherical = { ...DEFAULT_SPHERICAL }
  private target = DEFAULT_TARGET.clone()
  private focusGoal: { target: THREE.Vector3; radius: number } | null = null

  private explodeTarget = 0
  private explodeCurrent = 0
  private simulating = false
  private simPhase = 0
  private simQuat = new THREE.Quaternion()

  private measureMode = false
  private measurePoints: THREE.Vector3[] = []

  private pressedKeys = new Set<string>()
  private pointerDown = false
  private panning = false
  private prevX = 0
  private prevY = 0
  private dragDistance = 0

  private resizeObserver: ResizeObserver
  private envTarget: THREE.WebGLRenderTarget
  private readonly mobile = window.matchMedia('(pointer: coarse)').matches
  private dirty = true
  private lastDraw = 0
  private restoreDetail = false
  private dragUntil = 0
  private disposed = false

  constructor(container: HTMLElement, callbacks: RobotSceneCallbacks) {
    this.container = container
    this.callbacks = callbacks

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.03, 50)
    this.xrRig = new THREE.Group()
    this.xrRig.add(this.camera)
    this.robotRoot = new THREE.Group()
    this.measureGroup = new THREE.Group()
    this.axisGizmo = this.createAxisGizmo()
    this.axisGizmo.visible = false
    this.arGuidanceGroup = this.createArGuidance()
    this.scene.add(
      this.xrRig,
      this.robotRoot,
      this.measureGroup,
      this.axisGizmo,
      this.arGuidanceGroup,
    )

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.mobile,
      alpha: true,
      preserveDrawingBuffer: !this.mobile,
    })
    this.renderer.xr.enabled = true
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1 : 2))
    this.renderer.shadowMap.enabled = !this.mobile
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.domElement.style.display = 'block'
    container.appendChild(this.renderer.domElement)

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.envTarget = pmrem.fromScene(room, 0.04)
    this.scene.environment = this.envTarget.texture
    this.scene.environmentIntensity = 0.85
    room.dispose()
    pmrem.dispose()

    this.setupLights()
    this.setupXrControllers()
    this.buildRobot()
    this.updateCameraPosition()
    this.resize()

    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(container)

    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown)
    this.renderer.domElement.addEventListener('dblclick', this.handleDoubleClick)
    window.addEventListener('pointermove', this.handlePointerMove)
    window.addEventListener('pointerup', this.handlePointerUp)
    window.addEventListener('keydown', this.handleKeyDown)
    window.addEventListener('keyup', this.handleKeyUp)
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu)
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false })

    this.renderer.setAnimationLoop(this.renderFrame)
  }

  setFieldActive(active: boolean) {
    this.dirty = true
    if (!this.disposed) this.renderer.setAnimationLoop(active ? null : this.renderFrame)
  }

  private createAxisGizmo(): THREE.Group {
    const group = new THREE.Group()
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.115, 0.004, 12, 48),
      new THREE.MeshBasicMaterial({ color: '#2563EB', transparent: true, opacity: 0.8 }),
    )
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0025, 0.0025, 0.24, 8),
      new THREE.MeshBasicMaterial({ color: '#38BDF8' }),
    )
    shaft.rotation.x = Math.PI / 2
    group.add(ring, shaft)
    return group
  }

  private createArGuidance(): THREE.Group {
    const group = new THREE.Group()
    group.visible = false
    group.renderOrder = 30

    const haloMaterial = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      depthTest: false,
    })
    this.arGuidanceHalo = new THREE.Mesh(new THREE.SphereGeometry(0.86, 24, 16), haloMaterial)
    this.arGuidanceHalo.renderOrder = 30

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: '#fecaca',
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      depthTest: false,
    })
    this.arGuidanceRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 10, 48), ringMaterial)
    this.arGuidanceRing.renderOrder = 31

    this.arGuidanceArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, 0),
      1.45,
      0xfca5a5,
      0.36,
      0.2,
    )
    this.arGuidanceArrow.renderOrder = 32
    group.add(this.arGuidanceHalo, this.arGuidanceRing, this.arGuidanceArrow)
    return group
  }

  private setupXrControllers() {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -4),
    ])
    const lineMat = new THREE.LineBasicMaterial({ color: '#38BDF8' })

    for (let index = 0; index < 2; index += 1) {
      const controller = this.renderer.xr.getController(index)
      const rayLine = new THREE.Line(lineGeo.clone(), lineMat.clone())
      rayLine.visible = false
      controller.add(rayLine)
      controller.addEventListener('selectstart', () => this.handleXrSelect(controller))
      this.xrRig.add(controller)
      this.xrControllers.push(controller)
    }

    lineGeo.dispose()
    lineMat.dispose()
  }

  private handleXrSelect(controller: THREE.Group) {
    this.xrTempMatrix.identity().extractRotation(controller.matrixWorld)
    this.raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld)
    this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(this.xrTempMatrix)
    const first = this.pickHit(this.raycaster.intersectObjects(this.allParts, false))
    if (!first) return
    const meta = this.partMeta.get(first.object as THREE.Mesh)
    if (meta) this.callbacks.onSelect(meta.partId, meta.detailName)
  }

  private setupLights() {
    const hemi = new THREE.HemisphereLight('#FFFFFF', '#E2E8F0', 1.25)
    this.scene.add(hemi)

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.4)
    keyLight.position.set(3.5, 6, 4.5)
    keyLight.castShadow = !this.mobile
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 20
    keyLight.shadow.camera.left = -3
    keyLight.shadow.camera.right = 3
    keyLight.shadow.camera.top = 3.5
    keyLight.shadow.camera.bottom = -1.5
    this.scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight('#DBEAFE', 0.6)
    fillLight.position.set(-3, 2.5, -2.5)
    this.scene.add(fillLight)

    const blueRim = new THREE.PointLight('#93C5FD', 0.9, 8)
    blueRim.position.set(0, 0.4, 1.5)
    this.scene.add(blueRim)

    const reachMeters = ROBOT_META.robot.reach_mm / 1000
    const ringGeo = new THREE.RingGeometry(0.84, 0.89, 64)
    const ringMat = new THREE.MeshBasicMaterial({ color: '#60A5FA', side: THREE.DoubleSide })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.008
    this.scene.add(ring)

    const outerRingGeo = new THREE.RingGeometry(reachMeters - 0.02, reachMeters, 72)
    const outerRingMat = new THREE.MeshBasicMaterial({ color: '#DBEAFE', side: THREE.DoubleSide })
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat)
    outerRing.rotation.x = -Math.PI / 2
    outerRing.position.y = 0.005
    this.scene.add(outerRing)

    if (this.mobile) return
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(reachMeters + 0.25, 64),
      new THREE.ShadowMaterial({ opacity: 0.18 }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = -0.002
    shadow.receiveShadow = true
    this.scene.add(shadow)
  }

  private buildRobot() {
    const dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath('/draco/')
    const loader = new GLTFLoader()
    loader.setDRACOLoader(dracoLoader)
    const jointMetaById = new Map(ROBOT_META.joints.map((joint) => [joint.id, joint]))

    loader.load(
      MODEL_URL,
      (gltf) => {
        dracoLoader.dispose()
        if (this.disposed) {
          disposeObjectResources(gltf.scene)
          return
        }

        const registerSubtree = (
          node: THREE.Object3D,
          currentPartId: ComponentId,
          inheritedDetailName?: string,
          inheritedBoltIndex?: number,
        ) => {
          const matchedDetail = resolveKnownDetailName(node.name)
          const nextDetailName = matchedDetail ?? inheritedDetailName
          const detailRecord = nextDetailName ? COMPONENT_DETAIL_BY_NAME.get(nextDetailName) : undefined
          const nextPartId = detailRecord?.joint ?? resolveSemanticPartId(node.name, currentPartId)

          let nextBoltIndex = matchedDetail ? undefined : inheritedBoltIndex
          if (!matchedDetail && inheritedDetailName && inheritedBoltIndex === undefined) {
            const boltMatch = node.name.match(/_(\d+)$/)
            if (boltMatch) nextBoltIndex = Number(boltMatch[1])
          }
          if (node.name.startsWith('J5_conical_washer_')) {
            const washerMatch = node.name.match(/_(\d+)$/)
            if (washerMatch) nextBoltIndex = Number(washerMatch[1])
          }

          if (PART_SET.has(node.name)) {
            const jointId = node.name as ComponentId
            const jointMeta = jointId === 'BASE' ? undefined : jointMetaById.get(jointId)
            const sim = jointId === 'BASE' ? undefined : SIM_MOTION[jointId]
            this.jointRigs.push({
              id: jointId,
              node,
              restPosition: node.position.clone(),
              restQuaternion: node.quaternion.clone(),
              axisVector: jointMeta ? blenderAxisToThree(jointMeta.axis) : null,
              targetAngleRad: 0,
              currentAngleRad: 0,
              phaseOffset: sim?.phase ?? 0,
              amplitude: sim?.amplitude ?? 0,
            })
          }

          if (node instanceof THREE.Mesh) {
            const materials = cloneMeshMaterials(node)
            const isShell = materials.some((m) => m.isShellMat)
            const detailName = isShell ? undefined : nextDetailName

            if (this.mobile) {
              for (const {material} of materials) material.forceSinglePass = true
            }
            node.castShadow = !isShell
            node.receiveShadow = true

            this.partMeta.set(node, {
              partId: nextPartId,
              detailName,
              boltIndex: isShell ? undefined : nextBoltIndex,
              isShell,
              materials,
            })

            const partGroup = this.partGroups.get(nextPartId) ?? []
            partGroup.push(node)
            this.partGroups.set(nextPartId, partGroup)

            if (detailName) {
              const detailGroup = this.detailGroups.get(detailName) ?? []
              detailGroup.push(node)
              this.detailGroups.set(detailName, detailGroup)
            }

            this.allParts.push(node)
          }

          for (const child of node.children) {
            registerSubtree(child, nextPartId, nextDetailName, nextBoltIndex)
          }
        }

        registerSubtree(gltf.scene, 'BASE')
        this.robotRoot.add(gltf.scene)
        this.applyAppearance()
      },
      undefined,
      (error) => {
        dracoLoader.dispose()
        console.error('Failed to load industrial_robot_detailed_xray.glb', error)
      },
    )
  }

  private resize = () => {
    this.dirty = true
    const width = this.container.clientWidth || 1
    const height = this.container.clientHeight || 1
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
  }

  private updateCameraPosition() {
    if (this.renderer.xr.isPresenting) return
    const { theta, phi, radius } = this.spherical
    this.camera.position.set(
      this.target.x + radius * Math.sin(phi) * Math.sin(theta),
      this.target.y + radius * Math.cos(phi),
      this.target.z + radius * Math.sin(phi) * Math.cos(theta),
    )
    this.camera.lookAt(this.target)
  }

  private handlePointerDown = (event: PointerEvent) => {
    this.pointerDown = true
    this.panning = event.button === 2 || event.shiftKey
    this.prevX = event.clientX
    this.prevY = event.clientY
    this.dragDistance = 0
    this.focusGoal = null
  }

  private handlePointerMove = (event: PointerEvent) => {
    if (!this.pointerDown) return
    this.dirty = true
    this.dragUntil = performance.now() + 110
    const dx = event.clientX - this.prevX
    const dy = event.clientY - this.prevY
    this.dragDistance += Math.abs(dx) + Math.abs(dy)
    this.prevX = event.clientX
    this.prevY = event.clientY

    if (this.panning) {
      this.target.y = Math.max(0.05, Math.min(2.2, this.target.y + dy * 0.003))
      this.target.x = Math.max(-1.5, Math.min(1.8, this.target.x - dx * 0.003))
    } else {
      this.spherical.theta -= dx * 0.007
      this.spherical.phi = Math.max(0.2, Math.min(1.52, this.spherical.phi - dy * 0.007))
    }
    this.updateCameraPosition()
  }

  private pickHit(hits: THREE.Intersection[]) {
    const visibleHits = hits.filter((hit) => hit.object.visible)
    if (!this.xrayMode) return visibleHits[0]
    // In X-Ray mode prioritize internal components behind translucent CAD shells.
    const internalHit = visibleHits.find(
      (hit) => !this.partMeta.get(hit.object as THREE.Mesh)?.isShell,
    )
    return internalHit ?? visibleHits[0]
  }

  private raycastPointer(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    return this.pickHit(this.raycaster.intersectObjects(this.allParts, false))
  }

  private handlePointerUp = (event: PointerEvent) => {
    const wasClick =
      this.pointerDown &&
      this.dragDistance < 6 &&
      event.target === this.renderer.domElement &&
      event.button === 0

    this.pointerDown = false
    if (!wasClick) return

    const first = this.raycastPointer(event.clientX, event.clientY)
    if (!first) return

    if (this.measureMode) {
      this.addMeasurePoint(first.point.clone())
      return
    }

    const meta = this.partMeta.get(first.object as THREE.Mesh)
    if (meta) this.callbacks.onSelect(meta.partId, meta.detailName)
  }

  private handleDoubleClick = (event: MouseEvent) => {
    const first = this.raycastPointer(event.clientX, event.clientY)
    if (!first) return
    const meta = this.partMeta.get(first.object as THREE.Mesh)
    if (!meta) return
    this.callbacks.onSelect(meta.partId, meta.detailName)
    if (meta.detailName) this.focusDetail(meta.detailName)
    else this.focusPart(meta.partId)
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    const tag = (event.target as HTMLElement | null)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    this.pressedKeys.add(event.key.toLowerCase())
  }

  private handleKeyUp = (event: KeyboardEvent) => {
    this.pressedKeys.delete(event.key.toLowerCase())
  }

  private applyKeyboardNavigation() {
    if (this.pressedKeys.size === 0 || this.renderer.xr.isPresenting) return
    const speed = this.vrWalkMode ? 0.032 : 0.022
    const forward = new THREE.Vector3()
    this.camera.getWorldDirection(forward)
    forward.y = 0
    if (forward.lengthSq() > 0) forward.normalize()
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()

    let moved = false
    if (this.pressedKeys.has('w') || this.pressedKeys.has('arrowup')) {
      this.spherical.radius = Math.max(0.25, this.spherical.radius - speed * 1.4)
      moved = true
    }
    if (this.pressedKeys.has('s') || this.pressedKeys.has('arrowdown')) {
      this.spherical.radius = Math.min(8.0, this.spherical.radius + speed * 1.4)
      moved = true
    }
    if (this.pressedKeys.has('a') || this.pressedKeys.has('arrowleft')) {
      this.target.addScaledVector(right, -speed)
      moved = true
    }
    if (this.pressedKeys.has('d') || this.pressedKeys.has('arrowright')) {
      this.target.addScaledVector(right, speed)
      moved = true
    }
    if (this.pressedKeys.has('e')) {
      this.target.y = Math.min(2.2, this.target.y + speed)
      moved = true
    }
    if (this.pressedKeys.has('q')) {
      this.target.y = Math.max(0.05, this.target.y - speed)
      moved = true
    }
    if (moved) this.focusGoal = null
  }

  private handleContextMenu = (event: MouseEvent) => {
    event.preventDefault()
  }

  private handleWheel = (event: WheelEvent) => {
    this.dirty = true
    event.preventDefault()
    this.spherical.radius = Math.max(
      0.25,
      Math.min(8.0, this.spherical.radius + event.deltaY * 0.0022),
    )
    this.updateCameraPosition()
  }

  private addMeasurePoint(point: THREE.Vector3) {
    this.dirty = true
    if (this.measurePoints.length >= 2) {
      this.clearMeasurement(false)
    }
    this.measurePoints.push(point)

    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#2563EB', depthTest: false }),
    )
    marker.position.copy(point)
    marker.renderOrder = 20
    this.measureGroup.add(marker)

    if (this.measurePoints.length === 2) {
      const [start, end] = this.measurePoints
      const geometry = new THREE.BufferGeometry().setFromPoints([start, end])
      const line = new THREE.Line(
        geometry,
        new THREE.LineBasicMaterial({ color: '#2563EB', depthTest: false }),
      )
      line.renderOrder = 20
      this.measureGroup.add(line)
      this.callbacks.onMeasure(start.distanceTo(end))
    }
  }

  private clearMeasurement(notify = true) {
    this.dirty = true
    for (const child of [...this.measureGroup.children]) {
      this.measureGroup.remove(child)
      if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
        child.geometry.dispose()
        const material = child.material
        if (Array.isArray(material)) material.forEach((item) => item.dispose())
        else material.dispose()
      }
    }
    this.measurePoints = []
    if (notify) this.callbacks.onMeasure(null)
  }

  private updateAxisGizmo() {
    const rig = this.jointRigs.find((r) => r.id === this.selectedId)
    const show =
      Boolean(rig?.axisVector) &&
      (this.xrayMode ||
        this.vrWalkMode ||
        this.xrSession !== null ||
        Math.abs(rig?.targetAngleRad ?? 0) > 0.001)
    this.axisGizmo.visible = show
    if (!show || !rig?.axisVector) return

    rig.node.getWorldPosition(this.axisGizmo.position)
    const worldQuat = new THREE.Quaternion()
    rig.node.getWorldQuaternion(worldQuat)
    const alignQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      rig.axisVector,
    )
    this.axisGizmo.quaternion.copy(worldQuat).multiply(alignQuat)
  }

  private directionVector(direction: GuidanceDirection) {
    if (direction === 'outward') return new THREE.Vector3(1, 0, 0)
    if (direction === 'upward') return new THREE.Vector3(0, 1, 0)
    if (direction === 'inward') return new THREE.Vector3(-1, 0, 0)
    return new THREE.Vector3(0.65, 0.75, 0)
  }

  private updateArGuidance() {
    const guidance = this.arGuidance
    if (!guidance || !guidance.active) {
      this.arGuidanceGroup.visible = false
      return
    }

    const targetMeshes =
      (guidance.targetDetail ? this.detailGroups.get(guidance.targetDetail) : undefined) ??
      this.partGroups.get(guidance.componentId)
    if (!targetMeshes || targetMeshes.length === 0) {
      this.arGuidanceGroup.visible = false
      return
    }

    this.robotRoot.updateMatrixWorld(true)
    const box = new THREE.Box3()
    for (const mesh of targetMeshes) {
      if (mesh.visible) box.expandByObject(mesh)
    }
    if (box.isEmpty()) {
      this.arGuidanceGroup.visible = false
      return
    }
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    const radius = THREE.MathUtils.clamp(sphere.radius, 0.07, 0.44)
    this.arGuidanceGroup.visible = true
    this.arGuidanceGroup.position.copy(sphere.center)
    // Keep the ring and arrow legible as a camera-facing AR callout.
    this.arGuidanceGroup.quaternion.copy(this.camera.quaternion)
    this.arGuidanceGroup.scale.setScalar(radius)
    this.arGuidanceArrow.setDirection(this.directionVector(guidance.direction).normalize())
  }

  private renderFrame = () => {
    if (this.disposed) return

    const mobile = this.mobile && !this.renderer.xr.isPresenting
    const now = performance.now()
    const elapsed = now - this.lastDraw
    if (mobile && !this.dirty) {
      const moving = this.simulating || this.focusGoal || this.pressedKeys.size ||
        Math.abs(this.explodeTarget - this.explodeCurrent) > 0.0001 ||
        this.jointRigs.some(r => Math.abs(r.targetAngleRad - r.currentAngleRad) > 0.0001)
      if (!moving) {
        if (this.restoreDetail && now >= this.dragUntil) this.dirty = true
        if (!this.dirty && !this.activeBoltMaterials.length && !this.activeFaultMaterials.length && !this.arGuidanceGroup.visible) return
        if (!this.dirty && elapsed < 65) return
      } else if (elapsed < 30) return
    }
    this.dirty = false
    this.lastDraw = now
    const tick = mobile ? Math.min(3, elapsed * 0.06) : 1
    const ease = (rate: number) => 1 - Math.pow(1 - rate, tick)
    this.explodeCurrent += (this.explodeTarget - this.explodeCurrent) * ease(0.1)
    if (this.simulating) this.simPhase += 0.018 * tick

    for (const rig of this.jointRigs) {
      const offset = EXPLODE_OFFSETS[rig.id]
      rig.node.position.set(
        rig.restPosition.x + offset[0] * this.explodeCurrent,
        rig.restPosition.y + offset[1] * this.explodeCurrent,
        rig.restPosition.z + offset[2] * this.explodeCurrent,
      )

      if (rig.axisVector) {
        if (this.simulating) {
          const angle = Math.sin(this.simPhase + rig.phaseOffset) * rig.amplitude
          this.simQuat.setFromAxisAngle(rig.axisVector, angle)
          rig.node.quaternion.copy(rig.restQuaternion).multiply(this.simQuat)
        } else {
          rig.currentAngleRad += (rig.targetAngleRad - rig.currentAngleRad) * ease(0.16)
          this.simQuat.setFromAxisAngle(rig.axisVector, rig.currentAngleRad)
          rig.node.quaternion.copy(rig.restQuaternion).multiply(this.simQuat)
        }
      }
    }

    this.applyKeyboardNavigation()

    if (this.focusGoal && !this.renderer.xr.isPresenting) {
      this.target.lerp(this.focusGoal.target, ease(0.14))
      this.spherical.radius += (this.focusGoal.radius - this.spherical.radius) * ease(0.14)
      if (
        this.target.distanceTo(this.focusGoal.target) < 0.005 &&
        Math.abs(this.focusGoal.radius - this.spherical.radius) < 0.01
      ) {
        this.target.copy(this.focusGoal.target)
        this.spherical.radius = this.focusGoal.radius
        this.focusGoal = null
      }
    }

    this.updateCameraPosition()
    this.updateAxisGizmo()
    this.updateArGuidance()

    if (this.activeBoltMaterials.length > 0) {
      const pulse = 0.72 + Math.sin(performance.now() * 0.008) * 0.35
      for (const mat of this.activeBoltMaterials) {
        mat.emissiveIntensity = pulse
      }
    }

    if (this.activeFaultMaterials.length > 0) {
      const pulse = 0.68 + Math.sin(performance.now() * 0.007) * 0.32
      for (const mat of this.activeFaultMaterials) {
        mat.emissiveIntensity = pulse
      }
    }

    if (this.arGuidanceGroup.visible) {
      const pulse = 0.78 + Math.sin(performance.now() * 0.006) * 0.22
      this.arGuidanceHalo.material.opacity = 0.1 + pulse * 0.12
      this.arGuidanceRing.material.opacity = 0.62 + pulse * 0.3
      this.arGuidanceRing.scale.setScalar(0.92 + pulse * 0.12)
      this.arGuidanceRing.rotation.z += 0.018
    }

    // Skip small hardware only during a drag. Restore every mesh before picking.
    this.restoreDetail = mobile && now < this.dragUntil && !this.measureMode && !this.arGuidance
    const skipped: THREE.Mesh[] = []
    if (this.restoreDetail) {
      for (const mesh of this.allParts) {
        const meta = this.partMeta.get(mesh)
        if (!mesh.visible || !meta?.detailName || meta.detailName === this.selectedDetail) continue
        if (meta.boltIndex !== undefined || COMPONENT_DETAIL_BY_NAME.get(meta.detailName)?.fastener) {
          skipped.push(mesh)
          mesh.visible = false
        }
      }
    }
    try { this.renderer.render(this.scene, this.camera) }
    finally { for (const mesh of skipped) mesh.visible = true }
  }

  private applyAppearance() {
    this.dirty = true
    const removed = new Set(this.disassembly.removedDetails)
    this.activeBoltMaterials = []
    this.activeFaultMaterials = []

    for (const mesh of this.allParts) {
      const meta = this.partMeta.get(mesh)
      if (!meta) continue

      const boltState = meta.detailName ? this.disassembly.boltStates[meta.detailName] : undefined
      const isRemovedPart = meta.detailName !== undefined && removed.has(meta.detailName)
      const isRemovedBolt =
        boltState !== undefined &&
        meta.boltIndex !== undefined &&
        boltState.hiddenIndices.includes(meta.boltIndex)
      mesh.visible = !isRemovedPart && !isRemovedBolt

      const isActiveBolt =
        boltState !== undefined &&
        meta.boltIndex !== undefined &&
        boltState.activeIndex === meta.boltIndex

      const isSelectedJoint = meta.partId === this.selectedId
      const isSelectedDetail =
        this.selectedDetail !== null && meta.detailName === this.selectedDetail
      const isFaultTarget =
        this.arGuidance?.active &&
        (this.arGuidance.targetDetail
          ? meta.detailName === this.arGuidance.targetDetail
          : meta.partId === this.arGuidance.componentId)

      for (const snap of meta.materials) {
        const mat = snap.material
        const nextTransparent = this.xrayMode ? snap.origTransparent : false
        if (mat.transparent !== nextTransparent) {
          mat.transparent = nextTransparent
          mat.needsUpdate = true
        }

        if (this.xrayMode) {
          if (snap.isShellMat) {
            mat.opacity = this.selectedDetail
              ? 0.14
              : isSelectedJoint
                ? Math.max(snap.origOpacity, 0.34)
                : snap.origOpacity
            mat.depthWrite = false
          } else {
            mat.opacity = snap.origOpacity
            mat.depthWrite = !snap.isCableMat
          }
        } else {
          mat.opacity = 1
          mat.depthWrite = true
        }

        if (isActiveBolt) {
          mat.color.setHex(0xfbbf24)
          mat.emissive.setHex(0xd97706)
          mat.emissiveIntensity = 0.95
          this.activeBoltMaterials.push(mat)
        } else if (isFaultTarget) {
          mat.color.setHex(0xf87171)
          mat.emissive.setHex(0xdc2626)
          mat.emissiveIntensity = 0.8
          this.activeFaultMaterials.push(mat)
        } else if (isSelectedDetail) {
          mat.color.setHex(0x38bdf8)
          mat.emissive.setHex(0x0284c7)
          mat.emissiveIntensity = 0.85
        } else if (!this.selectedDetail && isSelectedJoint && meta.isShell) {
          mat.color.setHex(0x93c5fd)
          mat.emissive.setHex(0x2563eb)
          mat.emissiveIntensity = this.xrayMode ? 0.35 : 0.55
        } else {
          mat.color.copy(snap.origColor)
          mat.emissive.setHex(0x000000)
          mat.emissiveIntensity = 0
        }
      }
    }
  }

  setDisassembly(visuals: DisassemblyVisuals) {
    this.disassembly = visuals
    this.applyAppearance()
  }

  setArGuidance(guidance: ArSceneGuidance | null) {
    this.arGuidance = guidance
    this.applyAppearance()
    this.updateArGuidance()
  }

  setSelected(id: ComponentId, detailName: string | null = null) {
    this.selectedId = id
    this.selectedDetail = detailName
    this.applyAppearance()
  }

  setXray(active: boolean) {
    this.xrayMode = active
    this.applyAppearance()
  }

  setExploded(exploded: boolean) {
    this.dirty = true
    this.explodeTarget = exploded ? 1 : 0
  }

  setSimulating(simulating: boolean) {
    this.dirty = true
    this.simulating = simulating
  }

  setJointAngle(id: JointId, degrees: number) {
    this.dirty = true
    const rig = this.jointRigs.find((r) => r.id === id)
    if (rig) rig.targetAngleRad = THREE.MathUtils.degToRad(degrees)
  }

  resetJointAngles() {
    this.dirty = true
    for (const rig of this.jointRigs) rig.targetAngleRad = 0
  }

  setMeasureMode(active: boolean) {
    this.measureMode = active
    if (!active) this.clearMeasurement()
  }

  async toggleVr(): Promise<'xr-started' | 'xr-ended' | 'desktop-vr' | 'desktop-exit'> {
    this.dirty = true
    if (this.xrSession) {
      await this.xrSession.end()
      return 'xr-ended'
    }

    const xr = navigator.xr
    if (xr) {
      try {
        const supported = await xr.isSessionSupported('immersive-vr')
        if (supported) {
          const session = await xr.requestSession('immersive-vr', {
            optionalFeatures: ['local-floor', 'bounded-floor'],
          })
          this.xrSession = session
          this.xrRig.position.set(0.25, 0, 1.8)
          for (const controller of this.xrControllers) {
            const ray = controller.children[0]
            if (ray) ray.visible = true
          }
          session.addEventListener('end', () => {
            this.xrSession = null
            this.xrRig.position.set(0, 0, 0)
            for (const controller of this.xrControllers) {
              const ray = controller.children[0]
              if (ray) ray.visible = false
            }
            this.updateCameraPosition()
            this.callbacks.onVrChange?.(false, 'webxr')
          })
          await this.renderer.xr.setSession(session)
          this.callbacks.onVrChange?.(true, 'webxr')
          return 'xr-started'
        }
      } catch {
        // Fall through to desktop VR spatial walk mode.
      }
    }

    this.vrWalkMode = !this.vrWalkMode
    if (this.vrWalkMode) {
      this.focusGoal = {
        target: new THREE.Vector3(0.25, 0.85, 0),
        radius: 2.0,
      }
    } else {
      this.resetView()
    }
    this.callbacks.onVrChange?.(this.vrWalkMode, 'desktop')
    return this.vrWalkMode ? 'desktop-vr' : 'desktop-exit'
  }

  resetView() {
    this.dirty = true
    this.spherical = { ...DEFAULT_SPHERICAL }
    this.target.copy(DEFAULT_TARGET)
    this.focusGoal = null
    this.updateCameraPosition()
  }

  applyPreset(preset: CameraPreset) {
    this.dirty = true
    this.focusGoal = null
    const joint = (id: ComponentId) => ROBOT_META.joints.find((j) => j.id === id)
    if (preset === 'front') {
      this.spherical = { ...DEFAULT_SPHERICAL }
      this.target.copy(DEFAULT_TARGET)
    } else if (preset === 'elbow') {
      const j3 = joint('J3')
      this.spherical = { theta: 0.85, phi: 1.08, radius: 1.9 }
      this.target.copy(j3 ? blenderPointToThree(j3.pivot) : new THREE.Vector3(0.15, 1.145, 0))
    } else if (preset === 'wrist') {
      const j5 = joint('J5')
      this.spherical = { theta: 0.55, phi: 1.05, radius: 1.35 }
      this.target.copy(j5 ? blenderPointToThree(j5.pivot) : new THREE.Vector3(0.945, 1.26, 0))
    } else {
      this.spherical = { theta: 0.75, phi: 1.22, radius: 2.0 }
      this.target.set(0, 0.18, 0)
    }
    this.updateCameraPosition()
  }

  private focusMeshes(
    meshes: THREE.Mesh[] | undefined,
    multiplier: number,
    minRadius: number,
    maxRadius: number,
  ) {
    if (!meshes || meshes.length === 0) return
    this.robotRoot.updateMatrixWorld(true)
    const box = new THREE.Box3()
    for (const mesh of meshes) box.expandByObject(mesh)
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    this.focusGoal = {
      target: sphere.center.clone(),
      radius: THREE.MathUtils.clamp(sphere.radius * multiplier, minRadius, maxRadius),
    }
  }

  focusPart(id: ComponentId) {
    this.focusMeshes(this.partGroups.get(id), 4.2, 0.85, 3.6)
  }

  focusDetail(detailName: string) {
    this.focusMeshes(this.detailGroups.get(detailName), 5.2, 0.28, 1.35)
  }

  captureFrame(video: HTMLVideoElement | null): string {
    this.renderer.render(this.scene, this.camera)
    const source = this.renderer.domElement
    const width = source.width
    const height = source.height
    const output = document.createElement('canvas')
    output.width = width
    output.height = height
    const ctx = output.getContext('2d')
    if (!ctx) return source.toDataURL('image/png')

    const gradient = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      0,
      width * 0.5,
      height * 0.42,
      Math.max(width, height) * 0.7,
    )
    gradient.addColorStop(0, '#FFFFFF')
    gradient.addColorStop(0.58, '#DCE8F8')
    gradient.addColorStop(1, '#C8D8EE')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)

    if (video && video.readyState >= 2 && video.videoWidth > 0) {
      const videoRatio = video.videoWidth / video.videoHeight
      const canvasRatio = width / height
      let sx = 0
      let sy = 0
      let sw = video.videoWidth
      let sh = video.videoHeight
      if (videoRatio > canvasRatio) {
        sw = video.videoHeight * canvasRatio
        sx = (video.videoWidth - sw) / 2
      } else {
        sh = video.videoWidth / canvasRatio
        sy = (video.videoHeight - sh) / 2
      }
      ctx.save()
      ctx.globalAlpha = 0.55
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height)
      ctx.restore()
    }

    ctx.drawImage(source, 0, 0, width, height)
    return output.toDataURL('image/png')
  }

  dispose() {
    this.disposed = true
    this.renderer.setAnimationLoop(null)
    if (this.xrSession) void this.xrSession.end().catch(() => undefined)
    this.resizeObserver.disconnect()
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown)
    this.renderer.domElement.removeEventListener('dblclick', this.handleDoubleClick)
    window.removeEventListener('pointermove', this.handlePointerMove)
    window.removeEventListener('pointerup', this.handlePointerUp)
    window.removeEventListener('keydown', this.handleKeyDown)
    window.removeEventListener('keyup', this.handleKeyUp)
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu)
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel)

    disposeObjectResources(this.scene)
    this.scene.environment = null
    this.envTarget.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.partMeta.clear()
    this.partGroups.clear()
    this.detailGroups.clear()
    this.activeBoltMaterials = []
    this.activeFaultMaterials = []
    this.jointRigs = []
    this.allParts = []
    this.clearMeasurement(false)
  }
}

export { PART_ORDER }

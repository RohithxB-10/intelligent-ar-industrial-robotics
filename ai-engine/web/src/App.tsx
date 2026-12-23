import { TRAINING_SCENARIOS, type TrainingScenario } from './data/training'
import { guideFrame } from './lib/troubleshoot'
import { openAsk } from './components/AskAI'
import { useEffect, useReducer, useRef, useState } from 'react'
import type { ArStep } from './lib/arWorkflow'
import { arWorkflowReducer, INITIAL_WORKFLOW } from './lib/arWorkflow'
import { createArRepairGuide, type ArSceneGuidance } from './lib/arRepairGuide'
import { inspectImageDataUrl } from './lib/visionInspection'
import type { DisassemblyVisuals } from './lib/trainingEngine'
import { EMPTY_DISASSEMBLY_VISUALS } from './lib/trainingEngine'
import type { ComponentId, JointId, RobotComponent } from './data/components'
import {
  COMPONENT_DETAIL_BY_NAME,
  formatJointAngle,
  INITIAL_COMPONENTS,
  INITIAL_JOINT_ANGLES,
} from './data/components'
import type { CameraPreset, InspectorTab, WorkspaceMode } from './types'
import { cn } from './lib/cn'
import { parseCommand } from './lib/commandParser'
import { useToast } from './hooks/useToast'
import { useMediaStream } from './hooks/useMediaStream'
import { RobotCanvas } from './components/RobotCanvas'
import type { RobotCanvasHandle } from './components/RobotCanvas'
import { Header } from './components/Header'
import { RobotTree } from './components/RobotTree'
import { InspectorPanel } from './components/InspectorPanel'
import { ArCameraHud } from './components/ArCameraHud'
import { ArWorkflowPanel } from './components/ArWorkflowPanel'
import { ArVisionOverlay } from './components/ArVisionOverlay'
import { TrainingPanel } from './components/TrainingPanel'
import { CommandBar } from './components/CommandBar'
import { ActionDock } from './components/ActionDock'
import { MobileDrawer } from './components/MobileDrawer'
import { MobileInspectorSheet } from './components/MobileInspectorSheet'
import { Toast } from './components/Toast'
import {
  BookIcon,
  CameraIcon,
  CubeIcon,
  LayersIcon,
  PlayIcon,
  RulerIcon,
} from './components/icons'

export default function App() {
  const [components, setComponents] = useState<RobotComponent[]>(INITIAL_COMPONENTS)
  const [selectedId, setSelectedId] = useState<ComponentId>('J3')
  const [selectedDetail, setSelectedDetail] = useState<string | null>(null)
  const [disassembly, setDisassembly] = useState<DisassemblyVisuals>(EMPTY_DISASSEMBLY_VISUALS)
  const [activeTab, setActiveTab] = useState<InspectorTab>('overview')
  const [mode, setMode] = useState<WorkspaceMode>('live')
  const [exploded, setExploded] = useState(false)
  const [xray, setXray] = useState(true)
  const [simulating, setSimulating] = useState(false)
  const [vrActive, setVrActive] = useState(false)
  const [vrMode, setVrMode] = useState<'webxr' | 'desktop'>('desktop')
  const [jointAngles, setJointAngles] = useState<Record<JointId, number>>(INITIAL_JOINT_ANGLES)
  const [measureMode, setMeasureMode] = useState(false)
  const [measurement, setMeasurement] = useState<number | null>(null)
  const [mobileTreeOpen, setMobileTreeOpen] = useState(false)
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)
  const [workflow, dispatch] = useReducer(arWorkflowReducer, INITIAL_WORKFLOW)

  const viewportRef = useRef<RobotCanvasHandle>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const { toast, showToast } = useToast()
  const {
    stream,
    active: cameraActive,
    error: cameraError,
    start: startCamera,
    stop: stopCamera,
  } = useMediaStream()

  const displayedComponents = components.map((component) =>
    component.id === 'BASE'
      ? component
      : { ...component, angle: formatJointAngle(jointAngles[component.id]) },
  )

  const selectedComponent =
    displayedComponents.find((component) => component.id === selectedId) ??
    displayedComponents[3]
  const repairGuide = createArRepairGuide(selectedComponent, workflow.issueType)
  const activeRepairStep = repairGuide.steps[
    Math.min(workflow.repairStep, repairGuide.steps.length - 1)
  ]
  const [guide,setGuide]=useState<{scenario:TrainingScenario;index:number}|null>(null)
  const frame=guide && guideFrame(guide.scenario,guide.index)
  useEffect(()=>{
    const start=(event:Event)=>{
      const scenario=TRAINING_SCENARIOS.find(s=>s.id===(event as CustomEvent).detail)
      if(!scenario) return
      setMode('live')
      setMobileSheetOpen(false)
      setMeasureMode(false)
      setSimulating(false)
      setGuide({scenario,index:0})
    }
    window.addEventListener('robot-guide',start)
    return ()=>window.removeEventListener('robot-guide',start)
  },[])
  useEffect(()=>{
    if(!guide) return
    const f=guideFrame(guide.scenario,guide.index)
    setSelectedId(guide.scenario.joint)
    setSelectedDetail(f.detail)
    setXray(true)
    setExploded(f.explode)
    setDisassembly(f.visuals)
    setJointAngles(f.jog ? {...INITIAL_JOINT_ANGLES,[f.jog.joint]:f.jog.degrees} : {...INITIAL_JOINT_ANGLES})
    const token=requestAnimationFrame(()=>viewportRef.current?.focusDetail(f.detail))
    return ()=>cancelAnimationFrame(token)
  },[guide])
  const stopGuide=()=>{
    setGuide(null)
    setExploded(false)
    setDisassembly(EMPTY_DISASSEMBLY_VISUALS)
    setJointAngles({...INITIAL_JOINT_ANGLES})
    setSelectedDetail(null)
    viewportRef.current?.resetView()
  }
  const arGuidance: ArSceneGuidance | null =
    guide && frame ? {active:true,componentId:guide.scenario.joint,targetDetail:frame.detail,direction:'inward',label:frame.title} :
    mode === 'camera' && workflow.step >= 2 && !workflow.fixed
      ? {
          active: true,
          componentId: selectedId,
          targetDetail:
            workflow.step === 3 ? activeRepairStep?.targetDetail : repairGuide.faultDetail,
          direction: workflow.step === 3 ? activeRepairStep?.direction ?? 'inward' : 'inward',
          label:
            workflow.step === 3
              ? activeRepairStep?.title ?? 'Inspect selected joint'
              : `Inspect ${selectedComponent.treeName}`,
        }
      : null

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.srcObject = stream
    if (stream) void video.play().catch(() => undefined)
  }, [stream])

  useEffect(() => {
    if (mode !== 'camera') stopCamera()
  }, [mode, stopCamera])

  useEffect(() => {
    if (!measureMode) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMeasureMode(false)
        setMeasurement(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [measureMode])

  const handleModeChange = (next: WorkspaceMode) => {
    if (guide) stopGuide()
    if (next === 'simulation') setSimulating(true)
    if (next !== 'simulation' && mode === 'simulation') setSimulating(false)
    setMode(next)
  }

  const handleToggleCamera = async () => {
    if (cameraActive) {
      stopCamera()
      return
    }
    const ok = await startCamera()
    if (!ok) showToast('Camera unavailable — using the simulated AR feed')
  }

  const analyzeIssueFrame = async (dataUrl: string) => {
    dispatch({ type: 'SET_VISION_ANALYZING' })
    try {
      const finding = await inspectImageDataUrl(dataUrl)
      dispatch({ type: 'SET_VISION_RESULT', finding })
      showToast(
        finding
          ? `Vision found a ${finding.confidence}% visual candidate — confirm it before repair`
          : 'Vision found no strong visual candidate — using the selected joint guide',
      )
    } catch {
      dispatch({ type: 'SET_VISION_ERROR' })
      showToast('Could not analyse this image — using the selected joint guide')
    }
  }

  const handleCapture = () => {
    const dataUrl = viewportRef.current?.captureFrame(
      cameraActive ? videoRef.current : null,
    )
    if (!dataUrl) {
      showToast('Capture unavailable in this browser')
      return
    }
    dispatch({ type: 'SET_CAPTURED', dataUrl })
    showToast('AR frame captured and attached')
    void analyzeIssueFrame(dataUrl)
  }

  const handleUploadIssue = (dataUrl: string) => {
    dispatch({ type: 'SET_CAPTURED', dataUrl })
    showToast('Issue photo attached')
    void analyzeIssueFrame(dataUrl)
  }

  const handleUploadVerify = (dataUrl: string) => {
    dispatch({ type: 'SET_VERIFY', dataUrl })
    showToast('Post-fix photo attached')
  }

  const handleMarkFixed = () => {
    const target = components.find((component) => component.id === selectedId)
    if (!target) return
    const nextDue = new Date()
    nextDue.setDate(nextDue.getDate() + 90)
    setComponents((current) =>
      current.map((component) =>
        component.id === target.id
          ? {
              ...component,
              status: 'NOMINAL',
              health: Math.max(component.health, 95),
              lastInsp: new Date().toISOString().slice(0, 10),
              nextDue: nextDue.toISOString().slice(0, 10),
            }
          : component,
      ),
    )
    dispatch({ type: 'MARK_FIXED' })
    showToast(`${target.treeName} marked resolved · NOMINAL`)
  }

  const handleWorkflowNext = () => {
    if (workflow.step === 3 && workflow.repairStep < repairGuide.steps.length - 1) {
      dispatch({ type: 'NEXT_REPAIR_STEP', total: repairGuide.steps.length })
      return
    }
    if (workflow.step < 4) {
      dispatch({ type: 'NEXT' })
      return
    }
    if (!workflow.fixed) handleMarkFixed()
  }

  const handleWorkflowBack = () => {
    if (workflow.step === 3 && workflow.repairStep > 0) {
      dispatch({ type: 'PREVIOUS_REPAIR_STEP' })
      return
    }
    dispatch({ type: 'BACK' })
  }

  const handleResetWorkflow = () => {
    dispatch({ type: 'RESET' })
    showToast('New AR issue report started')
  }

  const handleSelect = (id: ComponentId, detailName?: string) => {
    setSelectedId(id)
    setSelectedDetail(detailName ?? null)
    if (detailName) {
      setActiveTab('interior')
      showToast(`Selected ${detailName}`)
    }
    if (measureMode) {
      setMeasureMode(false)
      setMeasurement(null)
    }
  }

  const handleSelectDetail = (detailName: string) => {
    setSelectedDetail(detailName)
    if (!xray) setXray(true)
    viewportRef.current?.focusDetail(detailName)
    showToast(`Inspecting ${detailName}`)
  }

  const handleJointAngleChange = (id: JointId, degrees: number) => {
    if (simulating) setSimulating(false)
    setJointAngles((current) => ({ ...current, [id]: degrees }))
  }

  const handleResetPose = () => {
    setJointAngles(INITIAL_JOINT_ANGLES)
    showToast('Joint angles reset to calibrated zero')
  }

  const handlePreset = (preset: CameraPreset) => {
    setSelectedDetail(null)
    if (preset === 'elbow') setSelectedId('J3')
    if (preset === 'wrist') setSelectedId('J5')
    if (preset === 'base') setSelectedId('BASE')
    viewportRef.current?.applyPreset(preset)
  }

  const handleInspect = () => {
    if (selectedDetail) {
      viewportRef.current?.focusDetail(selectedDetail)
    } else {
      viewportRef.current?.focusPart(selectedId)
    }
    showToast(`Inspecting ${selectedDetail ?? selectedComponent.treeName}`)
  }

  const handleResetView = () => {
    setSelectedDetail(null)
    viewportRef.current?.resetView()
    showToast('Camera view reset')
  }

  const handleToggleExplode = () => {
    const next = !exploded
    setExploded(next)
    showToast(next ? 'Exploded view on' : 'Exploded view off')
  }

  const handleToggleXray = () => {
    const next = !xray
    setXray(next)
    if (!next) setSelectedDetail(null)
    showToast(next ? 'X-Ray cutaway on · interior components visible' : 'X-Ray cutaway off')
  }

  const handleToggleSimulate = () => {
    const next = !simulating
    setSimulating(next)
    showToast(next ? 'Kinematic simulation running' : 'Simulation paused')
  }

  const handleToggleVr = async () => {
    const result = await viewportRef.current?.toggleVr()
    if (result === 'xr-started') {
      showToast('WebXR VR session started · point controller & trigger to inspect')
    } else if (result === 'xr-ended') {
      showToast('WebXR VR session ended')
    } else if (result === 'desktop-vr') {
      showToast('VR Walk active · WASD/QE to fly inside, dbl-click part to focus')
    } else {
      showToast('VR Walk exited')
    }
  }

  const handleToggleMeasure = () => {
    const next = !measureMode
    setMeasureMode(next)
    if (next) {
      showToast('Measure: tap two points on the robot')
    } else {
      setMeasurement(null)
      showToast('Measure tool off')
    }
  }

  const handleManual = () => {
    if (mode === 'camera') setMode('live')
    setActiveTab('specs')
    if (window.matchMedia('(max-width: 1279px)').matches) setMobileSheetOpen(true)
    showToast('Service manual opened on the Specs tab')
  }

  const handleTrainingFocus = (detailName: string) => {
    const record = COMPONENT_DETAIL_BY_NAME.get(detailName)
    if (record) setSelectedId(record.joint)
    setSelectedDetail(detailName)
    setXray(true)
    viewportRef.current?.focusDetail(detailName)
  }

  const handleTrainingJog = (id: JointId, degrees: number) => {
    setSimulating(false)
    setJointAngles((current) => ({ ...current, [id]: degrees }))
  }

  const handleTrainingResetJoints = () => {
    setSimulating(false)
    setJointAngles({ ...INITIAL_JOINT_ANGLES })
  }

  const handleOpenTrainingCamera = () => {
    handleModeChange('camera')
    showToast('AR repair workflow ready')
  }

  const handleCommand = (raw: string) => {
    const command = parseCommand(raw, components)
    switch (command.kind) {
      case 'explode':
        handleToggleExplode()
        break
      case 'xray':
        handleToggleXray()
        break
      case 'vr':
        void handleToggleVr()
        break
      case 'reset':
        handleResetView()
        break
      case 'simulate':
        handleToggleSimulate()
        break
      case 'measure':
        handleToggleMeasure()
        break
      case 'manual':
        handleManual()
        break
      case 'mode':
        handleModeChange(command.mode)
        showToast(`Switched to ${command.mode} mode`)
        break
      case 'select': {
        setSelectedId(command.id)
        setSelectedDetail(null)
        const target = components.find((component) => component.id === command.id)
        if (target) showToast(`Selected ${target.treeName}`)
        break
      }
      case 'unknown':
        showToast(`Unknown command: "${raw}"`)
        break
    }
  }

  const handleMobileCamera = () => {
    handleModeChange(mode === 'camera' ? 'live' : 'camera')
  }

  const openMobileInspector = () => setMobileSheetOpen(true)

  const cameraStatus = cameraActive
    ? 'LIVE CAMERA AR · ACTIVE'
    : cameraError || 'AR SPATIAL FEED · DRAG TO MOVE'

  const sheetLabel =
    mode === 'camera'
      ? 'AR repair flow'
      : mode === 'training'
        ? 'Learning mode · fault lab'
        : 'Joint inspector'

  const mobilePanel =
    mode === 'camera' ? (
      <ArWorkflowPanel
        component={selectedComponent}
        guide={repairGuide}
        state={workflow}
        onStepChange={(step: ArStep) => dispatch({ type: 'SET_STEP', step })}
        onIssueTypeChange={(issueType) => dispatch({ type: 'SET_ISSUE_TYPE', issueType })}
        onRepairStepChange={(step) => dispatch({ type: 'SET_REPAIR_STEP', step })}
        onCapture={handleCapture}
        onUploadIssue={handleUploadIssue}
        onUploadVerify={handleUploadVerify}
        onReset={handleResetWorkflow}
        onNext={handleWorkflowNext}
        onBack={handleWorkflowBack}
      />
    ) : mode === 'training' ? (
      <TrainingPanel
        onFocusDetail={handleTrainingFocus}
        onExplodeChange={setExploded}
        onDisassemblyChange={setDisassembly}
        onJog={handleTrainingJog}
        onResetJoints={handleTrainingResetJoints}
        onOpenCamera={handleOpenTrainingCamera}
        onNotify={showToast}
      />
    ) : (
      <InspectorPanel
        component={selectedComponent}
        activeTab={activeTab}
        xray={xray}
        selectedDetail={selectedDetail}
        jointAngle={selectedComponent.id === 'BASE' ? 0 : jointAngles[selectedComponent.id]}
        onTabChange={setActiveTab}
        onToggleXray={handleToggleXray}
        onSelectDetail={handleSelectDetail}
        onJointAngleChange={handleJointAngleChange}
        onResetPose={handleResetPose}
      />
    )

  return (
    <div className="page-backdrop relative flex min-h-[100dvh] flex-col overflow-x-hidden font-sans text-ink-light antialiased lg:h-[100dvh] lg:overflow-hidden lg:p-4">
      <div className="studio-bg relative flex min-h-[100dvh] flex-1 flex-col overflow-x-hidden lg:h-full lg:min-h-0 lg:overflow-hidden lg:rounded-[28px] lg:border lg:border-[#e4e1d8] lg:shadow-[0_24px_70px_rgba(23,23,23,0.09)]">
      <video
        ref={videoRef}
        id="ar-video-feed"
        autoPlay
        playsInline
        muted
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 z-0 h-full w-full object-cover opacity-40',
          cameraActive && mode === 'camera' ? 'block' : 'hidden',
        )}
      />

      <Header
        onFieldChange={(active) => {
          if (active) stopCamera()
          viewportRef.current?.setFieldActive(active)
        }}
        mode={mode}
        onModeChange={handleModeChange}
      />

      <main className="pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col justify-between gap-4 p-3 lg:p-0">
        <div className="pointer-events-auto flex items-center justify-between gap-2 xl:hidden">
          <button
            type="button"
            onClick={() => setMobileTreeOpen(true)}
            className="btn-creative flex-1 cursor-pointer whitespace-nowrap px-1 py-2 text-label-md text-ink-light"
          >
            Robot Structure
          </button>
          <button
            type="button"
            onClick={handleMobileCamera}
            className={cn(
              'btn-creative inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-1 py-2 text-label-md',
              mode === 'camera'
                ? 'btn-creative-active'
                : 'text-ink-light',
            )}
          >
            <CameraIcon className={cn('h-3.5 w-3.5', mode === 'camera' ? 'text-white' : 'text-amber-accent')} />
            AR Camera
          </button>
          <button
            type="button"
            onClick={openMobileInspector}
            className="btn-creative btn-creative-active flex-1 cursor-pointer whitespace-nowrap px-1 py-2 text-label-md"
          >
            {mode === 'camera'
              ? 'Repair Flow'
              : mode === 'training'
                ? 'Fault Labs'
                : 'Inspect Joint'}
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-4 xl:grid-cols-[268px_minmax(0,1fr)_324px] xl:gap-0">
          <aside className="pointer-events-auto hidden min-h-0 flex-col gap-4 self-stretch overflow-y-auto border-obsidian-border bg-[#fbfaf6] p-5 xl:flex xl:border-r xl:py-6">
            <div className="flex items-center justify-between border-b border-obsidian-border pb-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                Robot Structure
              </h2>
              <CubeIcon className="h-4 w-4 text-ink-muted" />
            </div>
            <RobotTree
              components={displayedComponents}
              selectedId={selectedId}
              onSelect={handleSelect}
            />
            <div className="mt-auto rounded-xl border border-obsidian-border bg-white p-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                Selected joint
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-body-sm font-semibold text-ink-light">
                  {selectedComponent.treeName}
                </span>
                <span className="rounded-full bg-amber-tint px-2 py-0.5 font-mono text-[10px] text-amber-accent">
                  {selectedComponent.id}
                </span>
              </div>
              <div className="mt-1 text-[12px] text-ink-muted">
                {selectedComponent.type} · {selectedComponent.angle}
              </div>
            </div>
          </aside>

          <div className="pointer-events-none relative flex min-h-[430px] p-2 lg:min-h-[520px] xl:min-h-0 xl:p-5">
            <div className="viewport-surface pointer-events-auto relative h-full w-full overflow-hidden rounded-[24px] border border-[#e3e0d7]">
              <div className="hairline-grid pointer-events-none absolute inset-0 opacity-70" />

              {guide && frame && <div className="guide-card">
                <div><small>3D TRAINING · {guide.scenario.joint} · {frame.phase.toUpperCase()} · {guide.index+1}/{frame.total}</small>
                  <button onClick={stopGuide} aria-label="Exit walkthrough">×</button></div>
                <strong>{frame.title}</strong>
                <p>{frame.note}</p>
                <div><button disabled={!guide.index} onClick={()=>setGuide({...guide,index:guide.index-1})}>Back</button>
                <button onClick={()=>viewportRef.current?.focusDetail(frame.detail)}>Focus</button>
                {guide.index+1===frame.total ? <button onClick={stopGuide}>Finish</button> :
                <button onClick={()=>setGuide({...guide,index:guide.index+1})}>Next step →</button>}</div>
              </div>}
              {!guide && mode !== 'camera' && !vrActive && (
                <button type="button" className="ask-launch ask-chip-3d"
                  onClick={() => openAsk({id:selectedId, detail:selectedDetail})}>Ask AI</button>
              )}
              <RobotCanvas
                ref={viewportRef}
                selectedId={selectedId}
                selectedDetail={selectedDetail}
                disassembly={disassembly}
                xray={xray}
                exploded={exploded}
                simulating={simulating}
                measureMode={measureMode}
                arGuidance={arGuidance}
                jointAngles={jointAngles}
                onSelect={handleSelect}
                onMeasure={setMeasurement}
                onVrChange={(active, nextMode) => {
                  setVrActive(active)
                  setVrMode(nextMode)
                }}
              />

              {mode !== 'camera' && (
                <div className="pointer-events-none absolute left-4 top-4 z-20 hidden items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted sm:flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-accent" />
                  {vrActive
                    ? vrMode === 'webxr'
                      ? 'WebXR VR active'
                      : 'VR Spatial Walk'
                    : xray
                      ? 'X-Ray Interior View'
                      : 'Spatial viewport'}
                </div>
              )}

              {mode === 'camera' && (
                <ArCameraHud
                  cameraActive={cameraActive}
                  statusText={cameraStatus}
                  onToggleCamera={handleToggleCamera}
                  onCapture={handleCapture}
                  onPreset={handlePreset}
                />
              )}

              {mode === 'camera' && (
                <ArVisionOverlay
                  finding={workflow.visionFinding}
                  status={workflow.visionStatus}
                  guidance={arGuidance}
                />
              )}

              {mode === 'simulation' && (
                <div className="glass-panel pointer-events-none absolute left-1/2 top-4 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 font-mono text-mono-sm">
                  <PlayIcon className="h-3 w-3 text-amber-accent" />
                  <span className="text-ink-light">SIMULATION MODE</span>
                  <span className={simulating ? 'text-status-ok' : 'text-status-warn'}>
                    {simulating ? '· RUNNING' : '· PAUSED'}
                  </span>
                </div>
              )}

              {measureMode && (
                <div className="glass-panel pointer-events-none absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 font-mono text-mono-sm">
                  <RulerIcon className="h-3.5 w-3.5 text-amber-accent" />
                  {measurement === null ? (
                    <span className="text-ink-light">MEASURE · TAP TWO POINTS</span>
                  ) : (
                    <>
                      <span className="text-ink-muted">DISTANCE</span>
                      <span className="text-amber-accent">{measurement.toFixed(2)} m</span>
                      <span className="text-ink-muted">· ESC TO CLEAR</span>
                    </>
                  )}
                </div>
              )}

              <div
                className={cn(
                  'glass-panel pointer-events-none absolute right-4 z-20 hidden items-center gap-2 rounded-full px-3.5 py-1.5 sm:flex lg:right-5',
                  mode === 'camera' ? 'top-24' : 'top-4',
                )}
              >
                <span className="h-2 w-2 rounded-full bg-amber-accent" />
                <span className="text-body-sm font-medium text-ink-light">
                  {selectedComponent.treeName} · {selectedComponent.angle}
                </span>
              </div>

              <div className="pointer-events-none absolute bottom-4 left-4 z-20 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted/80 lg:block">
                Drag to orbit · WASD/QE to fly · Dbl-click part to focus · Scroll to zoom
              </div>
            </div>
          </div>

          <aside className="pointer-events-auto hidden min-h-0 flex-col gap-3.5 self-stretch overflow-y-auto border-obsidian-border bg-white p-5 xl:flex xl:border-l xl:py-6">
            {mobilePanel}
          </aside>
        </div>

        <div className="pointer-events-auto flex shrink-0 flex-col items-center gap-2.5 border-t border-obsidian-border bg-[#fbfaf6] px-3 py-3 xl:px-6">
          <CommandBar onSubmit={handleCommand} />
          <ActionDock
            exploded={exploded}
            xray={xray}
            measureMode={measureMode}
            onInspect={handleInspect}
            onReset={handleResetView}
            onToggleExplode={handleToggleExplode}
            onToggleXray={handleToggleXray}
            onToggleMeasure={handleToggleMeasure}
          />
        </div>
      </main>
      </div>

      <MobileDrawer open={mobileTreeOpen} onClose={() => setMobileTreeOpen(false)}>
        <RobotTree
          components={displayedComponents}
          selectedId={selectedId}
          onSelect={(id) => {
            handleSelect(id)
            setMobileTreeOpen(false)
          }}
        />
        <div className="mt-auto border-t border-obsidian-border pt-3">
          <div className="mb-2 font-mono text-mono-sm uppercase tracking-[0.18em] text-ink-muted">
            Workspace mode
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'live', label: 'Live', Icon: PlayIcon },
                { id: 'camera', label: 'AR Camera', Icon: CameraIcon },
                { id: 'training', label: 'Training', Icon: BookIcon },
                { id: 'simulation', label: 'Simulation', Icon: LayersIcon },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  handleModeChange(id)
                  setMobileTreeOpen(false)
                  showToast(`Switched to ${label} mode`)
                }}
                className={cn(
                  'btn-creative inline-flex cursor-pointer items-center justify-center gap-1.5 px-2 py-2.5 text-label-md',
                  mode === id
                    ? 'btn-creative-active'
                    : 'text-ink-muted hover:text-amber-accent',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </MobileDrawer>

      <MobileInspectorSheet
        open={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        label={sheetLabel}
      >
        {mobilePanel}
      </MobileInspectorSheet>

      {toast && <Toast key={toast.id} message={toast.message} />}
    </div>
  )
}

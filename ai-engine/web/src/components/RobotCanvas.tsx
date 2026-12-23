import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import type { ComponentId, JointId } from '../data/components'
import type { DisassemblyVisuals } from '../lib/trainingEngine'
import type { CameraPreset } from '../types'
import type { ArSceneGuidance } from '../lib/arRepairGuide'
import { RobotScene } from '../lib/robotScene'

export interface RobotCanvasHandle {
  setFieldActive: (active: boolean) => void
  resetView: () => void
  focusPart: (id: ComponentId) => void
  focusDetail: (detailName: string) => void
  applyPreset: (preset: CameraPreset) => void
  toggleVr: () => Promise<'xr-started' | 'xr-ended' | 'desktop-vr' | 'desktop-exit'>
  captureFrame: (video: HTMLVideoElement | null) => string
}

interface RobotCanvasProps {
  selectedId: ComponentId
  selectedDetail: string | null
  disassembly: DisassemblyVisuals
  xray: boolean
  exploded: boolean
  simulating: boolean
  measureMode: boolean
  arGuidance: ArSceneGuidance | null
  jointAngles: Record<JointId, number>
  onSelect: (id: ComponentId, detailName?: string) => void
  onMeasure: (distance: number | null) => void
  onVrChange?: (active: boolean, mode: 'webxr' | 'desktop') => void
}

export const RobotCanvas = forwardRef<RobotCanvasHandle, RobotCanvasProps>(
  function RobotCanvas(
    {
      selectedId,
      selectedDetail,
      disassembly,
      xray,
      exploded,
      simulating,
      measureMode,
      arGuidance,
      jointAngles,
      onSelect,
      onMeasure,
      onVrChange,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null)
    const sceneRef = useRef<RobotScene | null>(null)
    const selectRef = useRef(onSelect)
    const measureRef = useRef(onMeasure)
    const vrChangeRef = useRef(onVrChange)
    const selectedRef = useRef(selectedId)
    const detailRef = useRef(selectedDetail)

    useEffect(() => {
      selectRef.current = onSelect
    }, [onSelect])

    useEffect(() => {
      measureRef.current = onMeasure
    }, [onMeasure])

    useEffect(() => {
      vrChangeRef.current = onVrChange
    }, [onVrChange])

    useEffect(() => {
      selectedRef.current = selectedId
      detailRef.current = selectedDetail
    }, [selectedId, selectedDetail])

    useEffect(() => {
      const container = containerRef.current
      if (!container) return

      const scene = new RobotScene(container, {
        onSelect: (id, detailName) => selectRef.current(id, detailName),
        onMeasure: (distance) => measureRef.current(distance),
        onVrChange: (active, mode) => vrChangeRef.current?.(active, mode),
      })
      scene.setSelected(selectedRef.current, detailRef.current)
      sceneRef.current = scene

      return () => {
        scene.dispose()
        sceneRef.current = null
      }
    }, [])

    useEffect(() => {
      sceneRef.current?.setSelected(selectedId, selectedDetail)
    }, [selectedId, selectedDetail])

    useEffect(() => {
      sceneRef.current?.setDisassembly(disassembly)
    }, [disassembly])

    useEffect(() => {
      sceneRef.current?.setXray(xray)
    }, [xray])

    useEffect(() => {
      sceneRef.current?.setExploded(exploded)
    }, [exploded])

    useEffect(() => {
      sceneRef.current?.setSimulating(simulating)
    }, [simulating])

    useEffect(() => {
      sceneRef.current?.setMeasureMode(measureMode)
    }, [measureMode])

    useEffect(() => {
      sceneRef.current?.setArGuidance(arGuidance)
    }, [arGuidance])

    useEffect(() => {
      const scene = sceneRef.current
      if (!scene) return
      for (const [id, angle] of Object.entries(jointAngles) as Array<[JointId, number]>) {
        scene.setJointAngle(id, angle)
      }
    }, [jointAngles])

    useImperativeHandle(
      ref,
      () => ({
        setFieldActive: (active) => sceneRef.current?.setFieldActive(active),
        resetView: () => sceneRef.current?.resetView(),
        focusPart: (id) => sceneRef.current?.focusPart(id),
        focusDetail: (detailName) => sceneRef.current?.focusDetail(detailName),
        applyPreset: (preset) => sceneRef.current?.applyPreset(preset),
        toggleVr: () =>
          sceneRef.current?.toggleVr() ?? Promise.resolve('desktop-exit' as const),
        captureFrame: (video) => sceneRef.current?.captureFrame(video) ?? '',
      }),
      [],
    )

    return (
      <div
        ref={containerRef}
        className="absolute inset-0 z-0 cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D robot viewport"
      />
    )
  },
)

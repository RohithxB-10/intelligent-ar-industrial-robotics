import { useCallback, useEffect, useRef, useState } from 'react'

export function useMediaStream() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState('')
  const streamRef = useRef<MediaStream | null>(null)

  const stop = useCallback(() => {
    const current = streamRef.current
    if (current) current.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setStream(null)
  }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('SIMULATED AR FEED (NO CAM)')
      return false
    }
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      streamRef.current = next
      setStream(next)
      setError('')
      return true
    } catch {
      setError('SIMULATED AR FEED (NO CAM)')
      return false
    }
  }, [])

  useEffect(() => {
    return () => {
      const current = streamRef.current
      if (current) current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [])

  return { stream, active: stream !== null, error, start, stop }
}

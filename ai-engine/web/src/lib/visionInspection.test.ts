import { describe, expect, it } from 'vitest'
import { inspectPixelFrame } from './visionInspection'

function solidFrame(width: number, height: number, colour: [number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = colour[0]
    data[i + 1] = colour[1]
    data[i + 2] = colour[2]
    data[i + 3] = 255
  }
  return { width, height, data }
}

describe('inspectPixelFrame', () => {
  it('does not report a candidate from a flat frame', () => {
    expect(inspectPixelFrame(solidFrame(64, 48, [110, 110, 110]))).toBeNull()
  })

  it('locates a warm high-contrast candidate', () => {
    const frame = solidFrame(64, 48, [110, 110, 110])
    for (let y = 16; y < 28; y += 1) {
      for (let x = 36; x < 48; x += 1) {
        const index = (y * frame.width + x) * 4
        frame.data[index] = 230
        frame.data[index + 1] = 45
        frame.data[index + 2] = 25
      }
    }
    const finding = inspectPixelFrame(frame)
    expect(finding?.confidence).toBeGreaterThan(42)
    expect(finding?.hotspot.x).toBeGreaterThan(0.45)
    expect(finding?.hotspot.y).toBeGreaterThan(0.2)
  })
})

export interface VisionHotspot {
  /** Normalized coordinates, so the result can be drawn over any camera size. */
  x: number
  y: number
  width: number
  height: number
}

export interface VisionFinding {
  hotspot: VisionHotspot
  confidence: number
  contrastScore: number
  colourScore: number
  summary: string
}

export interface PixelFrame {
  width: number
  height: number
  data: Uint8ClampedArray
}

interface CellScore {
  column: number
  row: number
  score: number
  contrast: number
  colour: number
}

const GRID_COLUMNS = 16
const GRID_ROWS = 12

function luminance(red: number, green: number, blue: number) {
  return red * 0.2126 + green * 0.7152 + blue * 0.0722
}

/**
 * Finds the most visually unusual area in an image using local edge energy and
 * warm-colour evidence. It is intentionally a small, on-device CV primitive:
 * it identifies a candidate for technician review, not a safety diagnosis.
 */
export function inspectPixelFrame(frame: PixelFrame): VisionFinding | null {
  const { width, height, data } = frame
  if (width < 8 || height < 8 || data.length < width * height * 4) return null

  const cellWidth = width / GRID_COLUMNS
  const cellHeight = height / GRID_ROWS
  const cells: CellScore[] = []

  let totalContrast = 0
  let totalColour = 0

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let column = 0; column < GRID_COLUMNS; column += 1) {
      const startX = Math.floor(column * cellWidth)
      const endX = Math.max(startX + 1, Math.floor((column + 1) * cellWidth))
      const startY = Math.floor(row * cellHeight)
      const endY = Math.max(startY + 1, Math.floor((row + 1) * cellHeight))
      let contrastSum = 0
      let colourSum = 0
      let samples = 0

      for (let y = startY; y < endY; y += 2) {
        for (let x = startX; x < endX; x += 2) {
          const index = (y * width + x) * 4
          const red = data[index]
          const green = data[index + 1]
          const blue = data[index + 2]
          const here = luminance(red, green, blue)

          if (x + 2 < width) {
            const right = (y * width + x + 2) * 4
            contrastSum += Math.abs(here - luminance(data[right], data[right + 1], data[right + 2]))
          }
          if (y + 2 < height) {
            const below = ((y + 2) * width + x) * 4
            contrastSum += Math.abs(here - luminance(data[below], data[below + 1], data[below + 2]))
          }

          // Oxidation, oil staining and exposed copper frequently shift warmer
          // than a neutral painted/metal surface. Keep this only as evidence.
          colourSum += Math.max(0, red - green * 1.08, red - blue * 1.18) / 255
          samples += 1
        }
      }

      const contrast = contrastSum / Math.max(1, samples * 2 * 255)
      const colour = colourSum / Math.max(1, samples)
      totalContrast += contrast
      totalColour += colour
      cells.push({ column, row, contrast, colour, score: 0 })
    }
  }

  const averageContrast = totalContrast / cells.length
  const averageColour = totalColour / cells.length
  for (const cell of cells) {
    const contrastLift = Math.max(0, cell.contrast - averageContrast)
    const colourLift = Math.max(0, cell.colour - averageColour)
    cell.score = contrastLift * 0.72 + colourLift * 0.28
  }

  const best = cells.reduce((winner, cell) => (cell.score > winner.score ? cell : winner))
  if (best.score < 0.012) return null

  const confidence = Math.round(Math.min(96, 42 + best.score * 420))
  return {
    hotspot: {
      x: Math.max(0, (best.column - 0.45) / GRID_COLUMNS),
      y: Math.max(0, (best.row - 0.45) / GRID_ROWS),
      width: Math.min(1, 1.9 / GRID_COLUMNS),
      height: Math.min(1, 1.9 / GRID_ROWS),
    },
    confidence,
    contrastScore: Math.round(best.contrast * 100),
    colourScore: Math.round(best.colour * 100),
    summary: 'Visual anomaly candidate found — confirm before servicing.',
  }
}

export async function inspectImageDataUrl(dataUrl: string): Promise<VisionFinding | null> {
  if (!dataUrl) return null
  const image = new Image()
  image.decoding = 'async'
  image.src = dataUrl
  await image.decode()

  const longestSide = 320
  const scale = Math.min(1, longestSide / Math.max(image.naturalWidth, image.naturalHeight))
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  context.drawImage(image, 0, 0, width, height)
  const pixels = context.getImageData(0, 0, width, height)
  return inspectPixelFrame(pixels)
}

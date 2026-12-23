const PLAIN_LANGUAGE: Array<[RegExp, string]> = [
  [/lockout[- ]tagout|\bLOTO\b/gi, 'safety lock'],
  [/manual reduced speed/gi, 'slow manual mode'],
  [/torque per ABB[^.,;]*/gi, 'use the tightening setting in the ABB manual'],
  [/torque values?/gi, 'tightening settings'],
  [/\btorque\b/gi, 'tighten to the manual setting'],
  [/root cause/gi, 'what is wrong'],
  [/diagnostics?/gi, 'checks'],
  [/end[- ]effector/gi, 'tool'],
  [/\bO-ring\b/gi, 'rubber seal'],
  [/\bdowel pins?\b/gi, 'alignment pins'],
  [/\bflange\b/gi, 'mounting plate'],
  [/\bTCP\b/gi, 'tool-tip position'],
  [/\brunout\b/gi, 'wobble'],
  [/\bjog\b/gi, 'move slowly'],
  [/\barmhouse\b/gi, 'arm body'],
  [/\bgearbox\b/gi, 'gear case'],
  [/\bresolver\b/gi, 'position sensor'],
  [/\bpinion\b/gi, 'small gear'],
  [/\bbacklash\b/gi, 'looseness'],
  [/\bfretting\b/gi, 'rubbing wear'],
  [/\bmating face\b/gi, 'joining surface'],
  [/\bclamp load\b/gi, 'holding force'],
  [/\bclamping\b/gi, 'holding tight'],
  [/\bbore\b/gi, 'hole'],
  [/\bradial\b/gi, 'sideways'],
  [/\beccentric\b/gi, 'off-centre'],
  [/\bcross pattern\b/gi, 'star pattern (opposite sides)'],
  [/\bfasteners?\b/gi, 'screws or bolts'],
]

/** Turns source-manual language into the words shown in beginner training mode. */
export function toBeginnerText(text: string): string {
  return PLAIN_LANGUAGE.reduce((plainText, [pattern, replacement]) => {
    return plainText.replace(pattern, replacement)
  }, text)
}

export function beginnerDifficulty(difficulty: 'Foundation' | 'Intermediate' | 'Advanced') {
  if (difficulty === 'Foundation') return 'Start here'
  if (difficulty === 'Intermediate') return 'Next level'
  return 'Challenge'
}

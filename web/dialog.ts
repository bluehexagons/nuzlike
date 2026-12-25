export interface DialogLayout {
  boxX: number
  boxY: number
  boxWidth: number
  boxHeight: number
  borderWidth: number
  fontSize: number
  lineSize: number
  textX: number
  textY: number
  maxTextWidth: number
  moreX: number
  moreY: number
  moreSize: number
}

export interface ChoiceBoxLayout {
  boxX: number
  boxY: number
  boxWidth: number
  boxHeight: number
  borderWidth: number
  fontSize: number
  rowHeight: number
  paddingY: number
  textX: number
  arrowX: number
  arrowWidth: number
  arrowHeight: number
}

export function wrapDialogText(
  allText: string,
  maxWidth: number,
  measureText: (text: string) => number,
): string[] {
  const lines: string[] = []
  const paragraphs = allText.split('\n')

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim()
    if (trimmed.length === 0) {
      lines.push('')
      continue
    }

    let current = ''
    for (const match of trimmed.matchAll(/[^ -]+[ -]*|-+[ ]*/g)) {
      const token = match[0]
      const candidate = current + token
      if (current.length > 0 && measureText(candidate.trimEnd()) > maxWidth) {
        lines.push(current.trimEnd())
        current = token.trimStart()
      } else {
        current = candidate
      }
    }
    if (current.length > 0) {
      lines.push(current.trimEnd())
    }
  }

  return lines.length > 0 ? lines : ['']
}

export function computeDialogLayout(
  cameraWidth: number,
  cameraHeight: number,
  tileSize: number,
): DialogLayout {
  const borderWidth = Math.max(2, Math.round(tileSize * 0.1))
  const margin = Math.round(tileSize * 0.1)
  const boxHeight = Math.round(tileSize * 2.5)
  const boxY = cameraHeight * tileSize - boxHeight - margin
  const fontSize = Math.floor(tileSize * 0.7)
  const lineSize = Math.floor(tileSize * 0.75)
  return {
    boxX: margin,
    boxY,
    boxWidth: cameraWidth * tileSize - margin * 2,
    boxHeight,
    borderWidth,
    fontSize,
    lineSize,
    textX: tileSize,
    textY: boxY + margin,
    maxTextWidth: (cameraWidth - 2) * tileSize,
    moreX: Math.round((cameraWidth - 0.5) * tileSize),
    moreY: Math.round((cameraHeight - 0.5) * tileSize),
    moreSize: Math.max(4, Math.round(tileSize * 0.2)),
  }
}

export function computeChoiceBoxLayout(
  cameraWidth: number,
  cameraHeight: number,
  tileSize: number,
  maxLabelWidth: number,
  choiceCount: number,
): ChoiceBoxLayout {
  const dialog = computeDialogLayout(cameraWidth, cameraHeight, tileSize)
  const paddingX = Math.round(tileSize * 0.3)
  const paddingY = Math.round(tileSize * 0.2)
  const arrowWidth = Math.round(tileSize * 0.24)
  const arrowHeight = Math.round(tileSize * 0.3)
  const arrowGap = Math.round(tileSize * 0.2)
  const marginAboveDialog = Math.round(tileSize * 0.2)
  const rowHeight = dialog.lineSize
  const boxWidth = Math.ceil(paddingX * 2 + arrowWidth + arrowGap + maxLabelWidth)
  const boxHeight = paddingY * 2 + choiceCount * rowHeight
  const boxX = Math.max(dialog.boxX, dialog.boxX + dialog.boxWidth - boxWidth)
  const boxY = Math.max(dialog.boxX, dialog.boxY - marginAboveDialog - boxHeight)
  return {
    boxX,
    boxY,
    boxWidth,
    boxHeight,
    borderWidth: dialog.borderWidth,
    fontSize: dialog.fontSize,
    rowHeight,
    paddingY,
    textX: boxX + paddingX + arrowWidth + arrowGap,
    arrowX: boxX + paddingX,
    arrowWidth,
    arrowHeight,
  }
}

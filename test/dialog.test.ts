import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { computeChoiceBoxLayout, computeDialogLayout, wrapDialogText } from '../web/dialog.ts'

const monospaceMeasure = (text: string) => text.length * 10

describe('wrapDialogText', () => {
  it('wraps words to stay within maxWidth', () => {
    const lines = wrapDialogText(
      'A Budmole pokes its leaf-shaped ears out of the soil.',
      180,
      monospaceMeasure,
    )
    assert.deepEqual(lines, ['A Budmole pokes', 'its leaf-shaped', 'ears out of the', 'soil.'])
    for (const line of lines) {
      assert.ok(monospaceMeasure(line) <= 180)
    }
  })

  it('fits a trailing word when only its trailing space exceeds maxWidth', () => {
    const lines = wrapDialogText('hello world next', 110, monospaceMeasure)
    assert.deepEqual(lines, ['hello world', 'next'])
  })

  it('preserves explicit newlines and blank lines', () => {
    const lines = wrapDialogText('Line one.\n\nLine three.', 200, monospaceMeasure)
    assert.deepEqual(lines, ['Line one.', '', 'Line three.'])
  })

  it('handles leading spaces, consecutive spaces, and hyphens without dropping text', () => {
    const lines = wrapDialogText('   hello   ---  world', 100, monospaceMeasure)
    assert.deepEqual(lines, ['hello   ---', 'world'])
  })

  it('does not insert an empty line before a single overlong word', () => {
    const lines = wrapDialogText('supercalifragilistic next', 80, monospaceMeasure)
    assert.deepEqual(lines, ['supercalifragilistic', 'next'])
  })

  it('returns a single empty line for empty input', () => {
    assert.deepEqual(wrapDialogText('', 100, monospaceMeasure), [''])
  })
})

describe('dialog and choice box geometry', () => {
  for (const tileSize of [48, 52, 60, 72, 96]) {
    for (const choiceCount of [1, 2, 4]) {
      it(`keeps choice box aligned and non-overlapping at tileSize=${tileSize}, choices=${choiceCount}`, () => {
        const cameraWidth = 21
        const cameraHeight = 14
        const dialog = computeDialogLayout(cameraWidth, cameraHeight, tileSize)
        const maxLabelWidth = tileSize * 2.5
        const choice = computeChoiceBoxLayout(
          cameraWidth,
          cameraHeight,
          tileSize,
          maxLabelWidth,
          choiceCount,
        )

        assert.equal(choice.borderWidth, dialog.borderWidth)
        assert.ok(choice.borderWidth >= 2)
        assert.ok(choice.arrowX + choice.arrowWidth < choice.textX, 'arrow must clear label text')
        assert.ok(
          choice.textX + maxLabelWidth < choice.boxX + choice.boxWidth,
          'label must fit inside box',
        )
        assert.ok(choice.boxX >= dialog.boxX, 'choice box stays inside left margin')
        assert.equal(
          choice.boxX + choice.boxWidth,
          dialog.boxX + dialog.boxWidth,
          'choice box right edge aligns with dialog box',
        )
        assert.ok(
          choice.boxY + choice.boxHeight + choice.borderWidth <= dialog.boxY,
          'choice box sits above dialog box without overlapping border',
        )
      })
    }
  }
})

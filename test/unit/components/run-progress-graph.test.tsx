// The read-only BPMN viewer. happy-dom has no SVG layout (bpmn-js needs `SVGTransformList.consolidate`), so drawing,
// the text badges, the watermark and the click on an open step are checked in real browsers (test/browser,
// "draws the run progress graph…"). Here: a diagram it cannot read is reported once, never thrown.
import { render, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import RunProgressGraph from '../../../src/presentation/components/RunProgressGraph'

describe('RunProgressGraph', () => {
  it('reports a diagram it cannot read', async () => {
    const onError = vi.fn()
    render(<RunProgressGraph xml="not xml" steps={[]} title="Progress" onError={onError} />)
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
  })
})

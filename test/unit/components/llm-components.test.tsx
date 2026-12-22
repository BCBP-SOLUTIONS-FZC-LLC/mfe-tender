import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EligibilityNotice, GapReportList, QualityNotice, SourceList, TierBadge } from '../../../src/presentation/components/llm'

describe('LLM components', () => {
  it('words every degradation notice, and the raw codes under Details', () => {
    const notices = ['lexical_only', 'dense_only', 'fused_order', 'raw_query', 'raw_instruction', 'platform_default', 'truncated', 'other'] as const
    render(<QualityNotice notices={notices} details="rerank / fused_order" />)
    expect(screen.getByText('Ran with reduced quality')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(8)
    expect(screen.getByText('rerank / fused_order')).toBeInTheDocument()
  })

  it('shows the clamp notice only when the request was clamped, with or without a reason', () => {
    const base = { state: 'GENERATABLE', requestedMode: 'automation', effectiveMode: 'assistance' } as const
    const { rerender, container } = render(<EligibilityNotice eligibility={{ ...base, clamped: false }} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<EligibilityNotice eligibility={{ ...base, clamped: true, clampReason: 'your plan' }} />)
    expect(screen.getByRole('status').textContent).toContain('your plan')
    rerender(<EligibilityNotice eligibility={{ ...base, clamped: true }} />)
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('shows each tier, and names the lowest section when given', () => {
    const { rerender } = render(<TierBadge tier="SUPPORTED" />)
    expect(screen.getByText('Supported')).toBeInTheDocument()
    rerender(<TierBadge tier="PARTIAL" />)
    expect(screen.getByText('Partly supported')).toBeInTheDocument()
    rerender(<TierBadge tier="INSUFFICIENT" lowest="3.2 Method" />)
    expect(screen.getByText('Insufficient evidence — lowest: 3.2 Method')).toBeInTheDocument()
    rerender(<TierBadge tier="NOT_COMPUTED" />)
    expect(screen.getByText('Not graded')).toBeInTheDocument()
  })

  it('lists sources with whatever locators are known', () => {
    render(<SourceList sources={[{ document: 'RFP.pdf', version: 'v3' }, { document: 'Addendum.pdf', version: 'v1', page: 4, clause: '2.1', excerpt: 'text' }]} />)
    expect(screen.getByText('RFP.pdf v3')).toBeInTheDocument()
    expect(screen.getByText('Addendum.pdf v1')).toBeInTheDocument()
    expect(screen.getByText('page 4, 2.1')).toBeInTheDocument()
  })

  it('says there are no sources, and shows a document with no version as its name', () => {
    const { rerender } = render(<SourceList sources={[]} />)
    expect(screen.getByText('No source recorded.')).toBeInTheDocument()
    rerender(<SourceList sources={[{ document: 'Notes.txt' }]} />)
    expect(screen.getByText('Notes.txt')).toBeInTheDocument()
  })

  it('words a gap report in every part, and says when nothing is missing', () => {
    const { rerender } = render(<GapReportList report={{ missingRoles: ['Bill of quantities'], unresolvedEntities: ['a standard'], emptyCollections: ['History'], blocking: true }} />)
    expect(screen.getByText('Missing documents: Bill of quantities')).toBeInTheDocument()
    expect(screen.getByText('Referenced but not identified: a standard')).toBeInTheDocument()
    expect(screen.getByText('History is empty')).toBeInTheDocument()
    rerender(<GapReportList report={{ missingRoles: [], unresolvedEntities: [], emptyCollections: [], blocking: false }} />)
    expect(screen.getByText('Not blocking')).toBeInTheDocument()
  })
})

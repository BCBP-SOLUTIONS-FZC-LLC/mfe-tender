// The read-only progress graph: bpmn-js's NavigatedViewer (pan and zoom, never the modeler) drawing the pinned
// version's BPMN with each step's state. Loaded as a lazy chunk by the Stages page. The bpmn.io watermark the viewer
// adds is left as it is (its licence forbids removing or covering it). Colour is never the only cue: each marked step
// carries a text badge.
import { useEffect, useRef } from 'react'
import NavigatedViewer from 'bpmn-js/lib/NavigatedViewer'
import 'bpmn-js/dist/assets/diagram-js.css'
import './RunProgressGraph.css'

export type GraphStep = { elementId: string; state: string; label: string; clickable: boolean }

type Props = {
  xml: string
  steps: GraphStep[]
  /** Accessible name of the graph. */
  title: string
  onStepClick?: (elementId: string) => void
  onError?: () => void
}

export default function RunProgressGraph({ xml, steps, title, onStepClick, onError }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef({ onStepClick, onError })
  useEffect(() => {
    latest.current = { onStepClick, onError }
  })

  useEffect(() => {
    const container = host.current
    if (!container) return
    let viewer: NavigatedViewer | undefined
    let cancelled = false
    try {
      viewer = new NavigatedViewer({ container })
      const v = viewer
      v.importXML(xml)
        .then(() => {
          if (cancelled) return
          const canvas = v.get<{ zoom(mode: string): void; addMarker(id: string, cls: string): void }>('canvas')
          const overlays = v.get<{ add(id: string, type: string, o: { position: { top: number; left: number }; html: HTMLElement }): void }>('overlays')
          const known = new Set(v.get<{ getAll(): { id: string }[] }>('elementRegistry').getAll().map((e) => e.id))
          for (const step of steps) {
            if (!known.has(step.elementId)) continue
            canvas.addMarker(step.elementId, `run-step-${step.state}`)
            if (step.clickable) canvas.addMarker(step.elementId, 'run-step-open')
            const badge = document.createElement('span')
            badge.className = 'run-step-badge'
            badge.textContent = step.label
            overlays.add(step.elementId, 'run-step', { position: { top: -22, left: 0 }, html: badge })
          }
          canvas.zoom('fit-viewport')
          v.get<{ on(e: string, cb: (ev: { element: { id: string } }) => void): void }>('eventBus').on('element.click', (ev) => {
            const step = steps.find((s) => s.elementId === ev.element.id)
            if (step?.clickable) latest.current.onStepClick?.(step.elementId)
          })
        })
        .catch(() => {
          if (!cancelled) latest.current.onError?.()
        })
    } catch {
      latest.current.onError?.()
    }
    return () => {
      cancelled = true
      viewer?.destroy()
    }
  }, [xml, steps])

  return <div ref={host} className="run-graph" role="img" aria-label={title} />
}

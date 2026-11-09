import { useMemo, useState } from 'react'
import {
  Badge,
  DataTable,
  EvidenceBadge,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
} from '../../components/tender/ui'
import { MOCK_DOCUMENTS } from '../../mocks/tenders'

export default function DocumentsPage() {
  const [docs, setDocs] = useState(MOCK_DOCUMENTS)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [activeRole, setActiveRole] = useState<string | 'all'>('all')

  const byRole = useMemo(() => {
    const map = new Map<string, typeof docs>()
    for (const doc of docs) {
      const list = map.get(doc.role) ?? []
      list.push(doc)
      map.set(doc.role, list)
    }
    return [...map.entries()]
  }, [docs])

  const visible = activeRole === 'all' ? docs : docs.filter((d) => d.role === activeRole)
  const addendum = docs.find((d) => d.impacts?.length)
  const parseAvg = Math.round(
    docs.reduce((sum, d) => sum + (d.parseStatus === 'Indexed' || d.parseStatus === 'Translated' ? 100 : d.parseStatus === 'Parsing' ? 90 : 20), 0) /
      Math.max(docs.length, 1),
  )

  function simulateUpload() {
    setUploadProgress(0)
    setMessage('Direct cloud upload started…')
    let p = 0
    const timer = window.setInterval(() => {
      p += 20
      setUploadProgress(p)
      if (p >= 100) {
        window.clearInterval(timer)
        setDocs((prev) => [
          {
            id: `doc-${Date.now()}`,
            name: 'New-upload.pdf',
            role: 'Client Documents',
            version: 'v1',
            parseStatus: 'Queued',
            language: 'English',
            translationAvailable: false,
            evidenceStatus: 'Pending',
            sha256: 'f4e291aa…',
          },
          ...prev,
        ])
        setMessage('Upload complete. SHA-256 Verified ✓')
        setUploadProgress(null)
      }
    }, 200)
  }

  function replaceQuarantined(id: string) {
    setDocs((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              parseStatus: 'Queued',
              evidenceStatus: 'Pending',
              version: `v${Number(d.version.replace(/\D/g, '') || 1) + 1}`,
              name: d.name.replace(/(\.\w+)$/, '-replaced$1'),
            }
          : d,
      ),
    )
    setMessage(`Quarantined file ${id} replaced and re-queued for parsing.`)
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Documents & Addenda"
        subtitle="Repository by role with parsing, translation and quarantine replacement."
        actions={<PrimaryButton onClick={simulateUpload}>Upload / Drag & drop</PrimaryButton>}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-4">
          <Panel title="Document repository">
            <ul className="m-0 mb-3 flex flex-wrap gap-2 p-0 list-none">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveRole('all')}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
                    activeRole === 'all'
                      ? 'bg-aura-primary-soft text-aura-primary'
                      : 'bg-aura-hover text-aura-muted'
                  }`}
                >
                  All ({docs.length})
                </button>
              </li>
              {byRole.map(([role, list]) => (
                <li key={role}>
                  <button
                    type="button"
                    onClick={() => setActiveRole(role)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
                      activeRole === role
                        ? 'bg-aura-primary-soft text-aura-primary'
                        : 'bg-aura-hover text-aura-muted'
                    }`}
                  >
                    {role} ({list.length})
                  </button>
                </li>
              ))}
            </ul>
            <DataTable headers={['Name', 'Version', 'Language', 'Status', 'Evidence', '']}>
              {visible.map((doc) => (
                <tr key={doc.id} className="border-b border-aura-border/70 last:border-0">
                  <td className="px-2 py-3 font-medium">{doc.name}</td>
                  <td className="px-2 py-3">{doc.version}</td>
                  <td className="px-2 py-3">{doc.language}</td>
                  <td className="px-2 py-3">
                    <Badge
                      tone={
                        doc.parseStatus === 'Indexed' || doc.parseStatus === 'Translated'
                          ? 'green'
                          : doc.parseStatus === 'Quarantined' || doc.parseStatus === 'Failed'
                            ? 'red'
                            : 'amber'
                      }
                    >
                      {doc.parseStatus === 'Parsing' ? 'Processing' : doc.parseStatus}
                    </Badge>
                  </td>
                  <td className="px-2 py-3">
                    <EvidenceBadge status={doc.evidenceStatus} />
                  </td>
                  <td className="px-2 py-3">
                    {doc.parseStatus === 'Quarantined' ? (
                      <SecondaryButton onClick={() => replaceQuarantined(doc.id)}>
                        Replace
                      </SecondaryButton>
                    ) : doc.translationAvailable ? (
                      <SecondaryButton onClick={() => setMessage(`Translation viewer opened for ${doc.name}.`)}>
                        Translate
                      </SecondaryButton>
                    ) : (
                      <SecondaryButton onClick={() => setMessage(`Version comparison for ${doc.name}.`)}>
                        Compare
                      </SecondaryButton>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Parsing Status">
            <ProgressBar value={uploadProgress ?? parseAvg} />
            <p className="mt-2 text-sm font-medium">{uploadProgress ?? parseAvg}%</p>
          </Panel>
          <Panel title="Language Support">
            <ul className="m-0 space-y-1 p-0 list-none text-sm">
              <li>✓ English</li>
              <li>✓ Arabic</li>
              <li>✓ French</li>
            </ul>
          </Panel>
          <Panel title="Integrity">
            <p className="m-0 text-sm font-medium text-emerald-700">SHA-256 Verified ✓</p>
          </Panel>
          {addendum ? (
            <Panel title="Impact Assessment">
              <p className="m-0 text-sm font-medium">Addendum #4 affects:</p>
              <ul className="mt-2 m-0 list-disc space-y-1 pl-5 text-sm">
                {(addendum.impacts ?? []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  )
}

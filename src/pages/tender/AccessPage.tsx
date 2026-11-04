import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Badge,
  DataTable,
  Field,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  RestrictionBadge,
  SecondaryButton,
  Select,
  TextArea,
  TextInput,
  formatWhen,
} from '../../components/tender/ui'
import { MOCK_ACCESS } from '../../mocks/tenders'
import type { AccessGrant, TenderDetail } from '../../types/tender'

export default function AccessPage() {
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [restricted, setRestricted] = useState(tender.restricted)
  const [confirmRestrict, setConfirmRestrict] = useState(false)
  const [restrictReason, setRestrictReason] = useState('')
  const [grants, setGrants] = useState(MOCK_ACCESS)
  const [user, setUser] = useState('')
  const [level, setLevel] = useState<AccessGrant['level']>('View')
  const [reason, setReason] = useState('')
  const [expiresAt, setExpiresAt] = useState('2026-12-31')
  const [message, setMessage] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Restriction & Access"
        subtitle="High-security restriction controls and access grants."
      />

      {message ? <MessageBanner tone="warning">{message}</MessageBanner> : null}

      <Panel title="Restriction Status">
        <div className="flex flex-wrap items-center gap-3">
          <RestrictionBadge restricted={restricted} />
          {restricted ? (
            <span className="text-lg font-bold tracking-wide text-red-700">RESTRICTED</span>
          ) : null}
        </div>
        {restricted ? (
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-aura-muted">Applied On</dt>
              <dd className="m-0 mt-0.5">
                {tender.restrictedAt ? formatWhen(tender.restrictedAt) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-aura-muted">Applied By</dt>
              <dd className="m-0 mt-0.5">{tender.restrictedBy ?? '—'}</dd>
            </div>
          </dl>
        ) : (
          <div className="mt-3">
            <PrimaryButton onClick={() => setConfirmRestrict(true)}>Mark restricted…</PrimaryButton>
          </div>
        )}
        {restricted ? (
          <p className="mt-3 text-xs text-aura-muted">
            Restriction cannot be reversed once confirmed.
          </p>
        ) : null}
      </Panel>

      {confirmRestrict ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-950">
          <p className="m-0 text-base font-semibold">Restrict Tender?</p>
          <p className="mt-1 text-sm">This action cannot be reversed.</p>
          <div className="mt-3">
            <Field label="Reason (Required)">
              <TextArea value={restrictReason} onChange={setRestrictReason} rows={2} />
            </Field>
          </div>
          <div className="mt-3 flex gap-2">
            <PrimaryButton
              onClick={() => {
                if (!restrictReason.trim()) {
                  setMessage('Restriction reason is required.')
                  return
                }
                setRestricted(true)
                setConfirmRestrict(false)
                setMessage(`Tender marked restricted: ${restrictReason.trim()}`)
              }}
            >
              Confirm
            </PrimaryButton>
            <SecondaryButton onClick={() => setConfirmRestrict(false)}>Cancel</SecondaryButton>
          </div>
        </div>
      ) : null}

      <Panel title="Access Grants">
        <DataTable headers={['User', 'Access', 'Expires', 'Grantor', 'Status', '']}>
          {grants.map((g) => (
            <tr key={g.id} className="border-b border-aura-border/70 last:border-0">
              <td className="px-2 py-3">{g.user}</td>
              <td className="px-2 py-3">
                <Badge tone={g.level === 'Approve' ? 'pink' : 'neutral'}>{g.level}</Badge>
              </td>
              <td className="px-2 py-3 text-xs">{g.expiresAt}</td>
              <td className="px-2 py-3 text-xs">{g.grantor}</td>
              <td className="px-2 py-3">
                {g.revoked ? <Badge tone="red">Revoked</Badge> : <Badge tone="green">Active</Badge>}
              </td>
              <td className="px-2 py-3">
                <div className="flex flex-wrap gap-1">
                  {!g.revoked ? (
                    <>
                      <SecondaryButton
                        onClick={() => {
                          const next = window.prompt('Modify expiry', g.expiresAt)
                          if (!next) return
                          setGrants((prev) =>
                            prev.map((row) => (row.id === g.id ? { ...row, expiresAt: next } : row)),
                          )
                          setMessage(`Expiry updated for ${g.user}.`)
                        }}
                      >
                        Modify Expiry
                      </SecondaryButton>
                      <SecondaryButton
                        onClick={() => {
                          setGrants((prev) =>
                            prev.map((row) => (row.id === g.id ? { ...row, revoked: true } : row)),
                          )
                          setMessage(`Revoked access for ${g.user}.`)
                        }}
                      >
                        Revoke
                      </SecondaryButton>
                    </>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      <Panel title="Add Grant">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="User">
            <TextInput value={user} onChange={setUser} placeholder="email@example.com" />
          </Field>
          <Field label="Level">
            <Select value={level} onChange={(v) => setLevel(v as AccessGrant['level'])}>
              <option>View</option>
              <option>Edit</option>
              <option>Approve</option>
            </Select>
          </Field>
          <Field label="Expiry">
            <TextInput value={expiresAt} onChange={setExpiresAt} />
          </Field>
          <Field label="Reason">
            <TextArea value={reason} onChange={setReason} rows={2} />
          </Field>
        </div>
        <div className="mt-3">
          <PrimaryButton
            onClick={() => {
              if (!user.trim() || !reason.trim()) {
                setMessage('User and reason are required.')
                return
              }
              setGrants((prev) => [
                {
                  id: `acc-${Date.now()}`,
                  user: user.trim(),
                  level,
                  grantor: 'Tender Admin',
                  reason: reason.trim(),
                  expiresAt,
                },
                ...prev,
              ])
              setUser('')
              setReason('')
              setMessage('Grant added.')
            }}
          >
            Add Grant
          </PrimaryButton>
        </div>
      </Panel>
    </div>
  )
}

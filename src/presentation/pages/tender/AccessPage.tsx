import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useRouteTemplate, useStepUp, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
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
} from '../../../components/tender/ui'
import { tenderRepository } from '../../../app/composition'
import { listGrants, planAccessGrant, restrictTender } from '../../../application/tender'
import { DeleteOnly, UpdateOnly } from '../../../hooks/useTenderAccess'
import { useEditableList } from '../../../hooks/useTenderData'
import { useDraft } from '../../../hooks/useDraft'
import { newId, useActorName } from '../../../hooks/useActor'
import { recordAction, recordStepUpRequired } from '../../../metrics'
import { APP_ID } from '../../../i18n'
import type { AccessGrant, TenderDetail } from '../../../types/tender'

export default function AccessPage() {
  useRouteTemplate('/t/:slug/tenders/:tenderId/access')
  const t = useT(APP_ID)
  const stepUp = useStepUp()
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [restricted, setRestricted] = useState(tender.restricted)
  const [confirmRestrict, setConfirmRestrict] = useState(false)
  const [restrictReason, setRestrictReason] = useDraft('access.restrictReason', '')
  const [grants, setGrants] = useEditableList('access.grants', () => listGrants(tenderRepository))
  const [user, setUser] = useDraft('access.grantUser', '')
  const [level, setLevel] = useState<AccessGrant['level']>('View')
  const [reason, setReason] = useDraft('access.grantReason', '')
  const [expiresAt, setExpiresAt] = useState('2026-12-31')
  const [message, setMessage] = useState<string | null>(null)
  const [expiryEdit, setExpiryEdit] = useState<{ id: string; value: string } | null>(null)
  const actor = useActorName()

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('access.title')}
        subtitle={t('access.subtitle')}
      />

      {message ? <MessageBanner tone="warning">{message}</MessageBanner> : null}

      <Panel title={t('access.statusPanel')}>
        <div className="flex flex-wrap items-center gap-3">
          <RestrictionBadge restricted={restricted} />
          {restricted ? (
            <span className="text-lg font-bold tracking-wide text-red-700">{t('access.restricted')}</span>
          ) : null}
        </div>
        {restricted ? (
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-aura-muted">{t('access.appliedOn')}</dt>
              <dd className="m-0 mt-0.5">
                {tender.restrictedAt ? formatWhen(tender.restrictedAt) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-aura-muted">{t('access.appliedBy')}</dt>
              <dd className="m-0 mt-0.5">{tender.restrictedBy ?? '—'}</dd>
            </div>
          </dl>
        ) : (
          <div className="mt-3">
          <UpdateOnly>
            <PrimaryButton onClick={() => setConfirmRestrict(true)}>{t('access.markRestricted')}</PrimaryButton>
          </UpdateOnly>
          </div>
        )}
        {restricted ? (
          <p className="mt-3 text-xs text-aura-muted">
            {t('access.irreversibleNote')}
          </p>
        ) : null}
      </Panel>

      {confirmRestrict ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-950">
          <p className="m-0 text-base font-semibold">{t('access.confirmTitle')}</p>
          <p className="mt-1 text-sm">{t('access.confirmWarning')}</p>
          <div className="mt-3">
            <Field label={t('access.reasonRequiredLabel')}>
              <TextArea value={restrictReason} onChange={setRestrictReason} rows={2} />
            </Field>
          </div>
          <div className="mt-3 flex gap-2">
            <PrimaryButton
              onClick={() => {
                if (stepUp.needed) {
                  recordStepUpRequired('access_restrict')
                  void stepUp.reauthenticate()
                  return
                }
                const decision = restrictTender(tenderRepository, tender.id, {
                  reason: restrictReason,
                  actor,
                  at: new Date().toISOString(),
                })
                if (!decision.ok) {
                  recordAction('access_restrict', 'failure')
                  setMessage(t('access.reasonRequired'))
                  return
                }
                recordAction('access_restrict', 'success')
                setRestricted(true)
                setConfirmRestrict(false)
                setMessage(t('access.markedRestricted', { reason: decision.reason }))
              }}
            >
              {t('access.confirm')}
            </PrimaryButton>
            <SecondaryButton onClick={() => setConfirmRestrict(false)}>{t('access.cancel')}</SecondaryButton>
          </div>
        </div>
      ) : null}

      <Panel title={t('access.grantsPanel')}>
        <DataTable
          headers={[
            t('access.colUser'),
            t('access.colAccess'),
            t('access.colExpires'),
            t('access.colGrantor'),
            t('access.colStatus'),
            '',
          ]}
        >
          {grants.map((g) => (
            <tr key={g.id} className="border-b border-aura-border/70 last:border-0">
              <td className="px-2 py-3">{g.user}</td>
              <td className="px-2 py-3">
                <Badge tone={g.level === 'Approve' ? 'pink' : 'neutral'}>{g.level}</Badge>
              </td>
              <td className="px-2 py-3 text-xs">
                {expiryEdit?.id === g.id ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <TextInput
                      type="date"
                      label={t('access.newExpiry', { user: g.user })}
                      value={expiryEdit.value}
                      onChange={(value) => setExpiryEdit({ id: g.id, value })}
                    />
                    <SecondaryButton
                      disabled={!expiryEdit.value}
                      onClick={() => {
                        setGrants((prev) =>
                          prev.map((row) => (row.id === g.id ? { ...row, expiresAt: expiryEdit.value } : row)),
                        )
                        setExpiryEdit(null)
                        setMessage(t('access.expiryUpdated', { user: g.user }))
                      }}
                    >
                      {t('access.save')}
                    </SecondaryButton>
                    <SecondaryButton onClick={() => setExpiryEdit(null)}>{t('access.cancel')}</SecondaryButton>
                  </div>
                ) : (
                  g.expiresAt
                )}
              </td>
              <td className="px-2 py-3 text-xs">{g.grantor}</td>
              <td className="px-2 py-3">
                {g.revoked ? (
                  <Badge tone="red">{t('access.revoked')}</Badge>
                ) : (
                  <Badge tone="green">{t('access.active')}</Badge>
                )}
              </td>
              <td className="px-2 py-3">
                <div className="flex flex-wrap gap-1">
                  {!g.revoked ? (
                    <UpdateOnly>
                      <SecondaryButton onClick={() => setExpiryEdit({ id: g.id, value: g.expiresAt })}>
                        {t('access.modifyExpiry')}
                      </SecondaryButton>
                      <DeleteOnly>
                      <SecondaryButton
                        onClick={() => {
                          recordAction('access_revoke', 'success')
                          setGrants((prev) =>
                            prev.map((row) => (row.id === g.id ? { ...row, revoked: true } : row)),
                          )
                          setMessage(t('access.revokedFor', { user: g.user }))
                        }}
                      >
                        {t('access.revoke')}
                      </SecondaryButton>
                      </DeleteOnly>
                    </UpdateOnly>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      <Panel title={t('access.addGrantPanel')}>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t('access.user')}>
            <TextInput value={user} onChange={setUser} placeholder={t('access.userPlaceholder')} />
          </Field>
          <Field label={t('access.level')}>
            <Select value={level} onChange={(v) => setLevel(v as AccessGrant['level'])}>
              <option value="View">{t('access.levelView')}</option>
              <option value="Edit">{t('access.levelEdit')}</option>
              <option value="Approve">{t('access.levelApprove')}</option>
            </Select>
          </Field>
          <Field label={t('access.expiry')}>
            <TextInput type="date" value={expiresAt} onChange={setExpiresAt} />
          </Field>
          <Field label={t('access.reason')}>
            <TextArea value={reason} onChange={setReason} rows={2} />
          </Field>
        </div>
        <div className="mt-3">
        <UpdateOnly>
          <PrimaryButton
            onClick={() => {
              const decision = planAccessGrant(user, reason)
              if (!decision.ok) {
                recordAction('access_grant', 'failure')
                setMessage(t('access.userReasonRequired'))
                return
              }
              recordAction('access_grant', 'success')
              setGrants((prev) => [
                {
                  id: newId('acc'),
                  user: decision.user,
                  level,
                  grantor: actor,
                  reason: decision.reason,
                  expiresAt,
                },
                ...prev,
              ])
              setUser('')
              setReason('')
              setMessage(t('access.grantAdded'))
            }}
          >
            {t('access.addGrant')}
          </PrimaryButton>
        </UpdateOnly>
        </div>
      </Panel>
    </div>
  )
}

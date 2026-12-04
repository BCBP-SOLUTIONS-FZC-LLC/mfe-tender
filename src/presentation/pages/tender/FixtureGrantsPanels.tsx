import { useState } from 'react'
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { Badge, DataTable, Field, PrimaryButton, SecondaryButton, Select, TextArea, TextInput, formatDate, Panel } from '../../components/ui'
import { listGrants, planAccessGrant, planGrantExpiry } from '../../../application/use-cases/tender'
import { addCalendarDays, todayCalendarDate } from '../../../shared/utilities/dates'
import { DeleteOnly, UpdateOnly } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'
import { useDraft } from '../../../shared/hooks/useDraft'
import { newId, useActorName } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import type { AccessGrant } from '../../../domain/entities/tender'
import { tr } from '../../components/styles'
import type { GrantsPanelProps } from './grants-panel'

/** Days a new grant lasts unless the grantor picks another expiry. */
const DEFAULT_GRANT_DAYS = 90
/** The stored expiry of a grant with no end date. */
const NEVER = 'Never'

/** The grants of the fixture repository, edited in SDK storage (LLD §15 item 25: until IAM's routes are switched on). */
export default function FixtureGrantsPanels({ freshLogin, notify }: GrantsPanelProps) {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  const t = useT(APP_ID)
  const [grants, setGrants] = useEditableList('access.grants', () => listGrants(tenderRepository))
  const [user, setUser] = useDraft('access.grantUser', '')
  const [level, setLevel] = useState<AccessGrant['level']>('View')
  const [reason, setReason] = useDraft('access.grantReason', '')
  const [today] = useState(() => todayCalendarDate())
  const [expiresAt, setExpiresAt] = useState(() => addCalendarDays(today, DEFAULT_GRANT_DAYS))
  const [expiryEdit, setExpiryEdit] = useState<{ id: string; value: string } | null>(null)
  const actor = useActorName()
  const setMessage = notify

  function levelLabel(value: AccessGrant['level']): string {
    if (value === 'Approve') return t('access.levelApprove')
    if (value === 'Edit') return t('access.levelEdit')
    return t('access.levelView')
  }

  return (
    <>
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
            <tr key={g.id} className={tr}>
              <td className="px-2 py-3">{g.user}</td>
              <td className="px-2 py-3">
                <Badge tone={g.level === 'Approve' ? 'pink' : 'neutral'}>{levelLabel(g.level)}</Badge>
              </td>
              <td className="px-2 py-3 text-xs">
                {expiryEdit?.id === g.id ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <TextInput
                      type="date"
                      min={today}
                      label={t('access.newExpiry', { user: g.user })}
                      value={expiryEdit.value}
                      onChange={(value) => setExpiryEdit({ id: g.id, value })}
                    />
                    <SecondaryButton
                      disabled={!expiryEdit.value}
                      onClick={() => {
                        const change = planGrantExpiry(expiryEdit.value, today)
                        if (!change.ok) {
                          setMessage(t('access.expiryInvalid'))
                          return
                        }
                        if (!freshLogin('access_grant')) return
                        setGrants((prev) =>
                          prev.map((row) => (row.id === g.id ? { ...row, expiresAt: change.expiresAt } : row)),
                        )
                        setExpiryEdit(null)
                        setMessage(t('access.expiryUpdated', { user: g.user }))
                      }}
                    >
                      {t('access.save')}
                    </SecondaryButton>
                    <SecondaryButton onClick={() => setExpiryEdit(null)}>{t('access.cancel')}</SecondaryButton>
                  </div>
                ) : g.expiresAt === NEVER ? (
                  t('access.never')
                ) : (
                  formatDate(g.expiresAt)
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
                      <SecondaryButton onClick={() => setExpiryEdit({ id: g.id, value: g.expiresAt === NEVER ? '' : g.expiresAt })}>
                        {t('access.modifyExpiry')}
                      </SecondaryButton>
                      <DeleteOnly>
                      <SecondaryButton
                        onClick={() => {
                          if (!freshLogin('access_revoke')) return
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
            <TextInput type="date" min={today} value={expiresAt} onChange={setExpiresAt} />
          </Field>
          <Field label={t('access.reason')}>
            <TextArea value={reason} onChange={setReason} rows={2} />
          </Field>
        </div>
        <div className="mt-3">
        <UpdateOnly>
          <PrimaryButton
            onClick={() => {
              const decision = planAccessGrant({ user, reason, level, expiresAt, grantor: actor, today })
              if (!decision.ok) {
                recordAction('access_grant', 'failure')
                setMessage(decision.failure === 'expiry-invalid' ? t('access.expiryInvalid') : t('access.userReasonRequired'))
                return
              }
              if (!freshLogin('access_grant')) return
              recordAction('access_grant', 'success')
              setGrants((prev) => [{ id: newId('acc'), ...decision.grant }, ...prev])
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
    </>
  )
}

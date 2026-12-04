import { useState } from 'react'
import { useHasPermission, useReadOnly, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { Badge, DataTable, Field, MessageBanner, Panel, PrimaryButton, SecondaryButton, Select, TextArea, TextInput, formatDate } from '../../components/ui'
import { accessFailure, type AccessFailure } from '../../../application/queries/access-failure'
import { planGrantExpiry } from '../../../application/use-cases/tender'
import { todayCalendarDate } from '../../../shared/utilities/dates'
import { ManageAccessOnly } from '../../features/tender/useTenderAccess'
import { useTenderAccessPort, useTenderTelemetry } from '../../features/tender/services'
import { useTenderGrants } from '../../features/tender/useTenderGrants'
import { useDraft } from '../../../shared/hooks/useDraft'
import { APP_ID } from '../../../shared/constants/app'
import type { AccessGrant } from '../../../domain/entities/tender'
import type { TenderAccessPort } from '../../../domain/repositories/tender-access-port'
import { tr } from '../../components/styles'
import type { GrantsPanelProps } from './grants-panel'

const NEVER = 'Never'

/** The grants as IAM's Tender ACL routes serve them (LLD §15 item 25). Needs the live access port. */
export default function LiveGrantsPanels(props: GrantsPanelProps) {
  const access = useTenderAccessPort()
  return access ? <Panels access={access} {...props} /> : null
}

function Panels({ access, tenderId, freshLogin, notify }: GrantsPanelProps & { access: TenderAccessPort }) {
  const t = useT(APP_ID)
  const { recordAction } = useTenderTelemetry()
  const mayManage = useHasPermission('manage', 'tender-access')
  const readOnly = useReadOnly()
  const canManage = mayManage && !readOnly
  const { grants, members, failure, grant, revoke } = useTenderGrants(access, tenderId, canManage)
  const [userId, setUserId] = useState('')
  const [level, setLevel] = useState<AccessGrant['level']>('View')
  const [expiresAt, setExpiresAt] = useState('')
  const [reason, setReason] = useDraft('access.grantReason', '')
  const [today] = useState(() => todayCalendarDate())

  const levelLabel = (value: AccessGrant['level']) => (value === 'Approve' ? t('access.levelApprove') : value === 'Edit' ? t('access.levelEdit') : t('access.levelView'))

  function failed(action: 'access_grant' | 'access_revoke', error: unknown) {
    recordAction(action, 'failure')
    const kind: AccessFailure = accessFailure(error, action === 'access_grant' ? 'grant' : 'revoke')
    notify(
      kind === 'already-has-access' ? t('access.alreadyHasAccess')
      : kind === 'changed' ? t('access.changed')
      : kind === 'not-active-member' ? t('access.notActiveMember')
      : kind === 'invalid-expiry' ? t('access.expiryInvalid')
      : kind === 'forbidden' ? t('access.forbidden')
      : t('access.unavailable'),
    )
  }

  async function addGrant() {
    if (!userId) return notify(t('access.memberRequired'))
    if (expiresAt && !planGrantExpiry(expiresAt, today).ok) return notify(t('access.expiryInvalid'))
    if (!freshLogin('access_grant')) return
    try {
      await grant({ userId, level, ...(expiresAt ? { expiresAt } : {}), ...(reason.trim() ? { reason: reason.trim() } : {}) })
      recordAction('access_grant', 'success')
      setUserId('')
      setReason('')
      notify(t('access.grantAdded'))
    } catch (error) {
      failed('access_grant', error)
    }
  }

  async function revokeGrant(g: AccessGrant) {
    if (g.userId === undefined || g.recordVersion === undefined || !freshLogin('access_revoke')) return
    try {
      await revoke({ userId: g.userId, recordVersion: g.recordVersion })
      recordAction('access_revoke', 'success')
      notify(t('access.revokedFor', { user: g.user }))
    } catch (error) {
      failed('access_revoke', error)
    }
  }

  return (
    <>
      <Panel title={t('access.grantsPanel')}>
        {failure ? <MessageBanner tone="warning">{t('access.grantsUnavailable')}</MessageBanner> : null}
        {grants?.length === 0 ? <p className="m-0 text-sm text-aura-muted">{t('access.noGrants')}</p> : null}
        <DataTable headers={[t('access.colUser'), t('access.colAccess'), t('access.colExpires'), t('access.colGrantor'), t('access.colStatus'), '']}>
          {(grants ?? []).map((g) => {
            const expired = g.expiresAt !== NEVER && g.expiresAt < today
            return (
              <tr key={g.id} className={tr}>
                <td className="px-2 py-3">{g.user}</td>
                <td className="px-2 py-3">
                  <Badge tone={g.level === 'Approve' ? 'pink' : 'neutral'}>{levelLabel(g.level)}</Badge>
                </td>
                <td className="px-2 py-3 text-xs">{g.expiresAt === NEVER ? t('access.never') : formatDate(g.expiresAt)}</td>
                <td className="px-2 py-3 text-xs">{g.grantor}</td>
                <td className="px-2 py-3">{expired ? <Badge tone="red">{t('access.expired')}</Badge> : <Badge tone="green">{t('access.active')}</Badge>}</td>
                <td className="px-2 py-3">
                  <ManageAccessOnly>
                    <SecondaryButton onClick={() => void revokeGrant(g)}>{t('access.revoke')}</SecondaryButton>
                  </ManageAccessOnly>
                </td>
              </tr>
            )
          })}
        </DataTable>
      </Panel>

      <Panel title={t('access.addGrantPanel')}>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t('access.member')}>
            <Select value={userId} onChange={setUserId}>
              <option value="">{t('access.memberPlaceholder')}</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('access.level')}>
            <Select value={level} onChange={(v) => setLevel(v as AccessGrant['level'])}>
              <option value="View">{t('access.levelView')}</option>
              <option value="Edit">{t('access.levelEdit')}</option>
              <option value="Approve">{t('access.levelApprove')}</option>
            </Select>
          </Field>
          <Field label={t('access.expiryOptional')}>
            <TextInput type="date" min={today} value={expiresAt} onChange={setExpiresAt} />
          </Field>
          <Field label={t('access.reasonOptional')}>
            <TextArea value={reason} onChange={setReason} rows={2} />
          </Field>
        </div>
        <div className="mt-3">
          <ManageAccessOnly>
            <PrimaryButton onClick={() => void addGrant()}>{t('access.addGrant')}</PrimaryButton>
          </ManageAccessOnly>
        </div>
      </Panel>
    </>
  )
}

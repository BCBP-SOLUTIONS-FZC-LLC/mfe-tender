import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { Badge, DataTable, Panel, formatWhen } from '../../components/ui'
import { isAbsence, llmFailure } from '../../features/tender/llm-errors'
import { useLlm } from '../../features/tender/services'
import { useLlmRead } from '../../features/tender/useTenderData'
import { ReadGrantDiagnosisOnly } from '../../features/tender/useTenderAccess'
import { tr } from '../../components/styles'
import { APP_ID } from '../../../shared/constants/app'

/**
 * C16, the AI access diagnosis (LLM spec C16): the last grants R&G projected on this restricted tender's collection
 * (P-1 to find it, P-3 to read it). Always labelled a diagnostic: IAM's Tender ACL is the source of truth, and edits
 * go through it above, never here. A 403 hides the panel; no collection means nothing to show.
 */
export default function AiAccessDiagnosis({ tenderId }: { tenderId: string }) {
  return (
    <ReadGrantDiagnosisOnly>
      <Diagnosis tenderId={tenderId} />
    </ReadGrantDiagnosisOnly>
  )
}

function Diagnosis({ tenderId }: { tenderId: string }) {
  const t = useT(APP_ID)
  const llm = useLlm()
  const { data, error, loading } = useLlmRead('llm_grants', async (signal) => {
    const collection = await llm.collectionForTender(tenderId, signal)
    return collection ? await llm.collectionGrants(collection.id, signal) : null
  }, [tenderId])

  if (loading) return null
  if (error) {
    // 403 FORBIDDEN: the role may not read this. 404: no collection to diagnose. Either way, nothing to show.
    if (isAbsence(error)) return null
    return (
      <Panel title={t('access.aiTitle')}>
        <p role="alert" className="m-0 text-sm text-aura-muted">
          {llmFailure(error, t).text}
        </p>
      </Panel>
    )
  }
  if (!data) return null

  return (
    <Panel title={t('access.aiTitle')} actions={<Badge tone="neutral">{t('access.aiDiagnostic')}</Badge>}>
      <p className="m-0 mb-3 text-xs text-aura-muted">
        {data.asOf ? t('access.aiFreshness', { asOf: formatWhen(data.asOf), seconds: data.boundSeconds }) : t('access.aiNotProjected')}
      </p>
      {data.entries.length === 0 ? (
        <p className="m-0 text-sm text-aura-muted">{t('access.aiNone')}</p>
      ) : (
        <DataTable headers={[t('access.aiColSubject'), t('access.aiColLevel'), t('access.aiColSource'), t('access.aiColProjected'), t('access.aiColExpires')]}>
          {data.entries.map((e) => (
            <tr key={`${e.subjectType}-${e.subjectId}`} className={tr}>
              <td className="px-2 py-3">{e.subjectId}</td>
              <td className="px-2 py-3">{e.level === 'generate' ? t('access.aiLevelGenerate') : e.level === 'answer' ? t('access.aiLevelAnswer') : e.level}</td>
              <td className="px-2 py-3">{e.source}</td>
              <td className="px-2 py-3">{formatWhen(e.projectedAt)}</td>
              <td className="px-2 py-3">{e.expiresAt ? formatWhen(e.expiresAt) : t('access.aiNoExpiry')}</td>
            </tr>
          ))}
        </DataTable>
      )}
      <p className="mt-3 mb-0 text-xs text-aura-muted">{t('access.aiEditHint')}</p>
    </Panel>
  )
}

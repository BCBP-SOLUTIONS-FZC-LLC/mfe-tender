import { useEffect, useMemo, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes, useInRouterContext } from 'react-router-dom'
import { slugFromPath } from '@bcbp-solutions-fzc-llc/frontend-sdk/auth'
import { tryGetConfig } from '@bcbp-solutions-fzc-llc/frontend-sdk/config'
import TenderLayout from '../layouts/TenderLayout'
import TenderWorkspaceLayout from '../layouts/TenderWorkspaceLayout'
import IntakeInboxPage from '../../presentation/pages/IntakeInboxPage'
import TenderListPage from '../../presentation/pages/TenderListPage'
import AccessPage from '../../presentation/pages/tender/AccessPage'
import ActivityPage from '../../presentation/pages/tender/ActivityPage'
import ClarificationsPage from '../../presentation/pages/tender/ClarificationsPage'
import DecisionsPage from '../../presentation/pages/tender/DecisionsPage'
import DeliverablesPage from '../../presentation/pages/tender/DeliverablesPage'
import DocumentsPage from '../../presentation/pages/tender/DocumentsPage'
import GapsPage from '../../presentation/pages/tender/GapsPage'
import KeyInformationPage from '../../presentation/pages/tender/KeyInformationPage'
import RiskBidPage from '../../presentation/pages/tender/RiskBidPage'
import StageActivityPage from '../../presentation/pages/tender/StageActivityPage'
import StageRunPage from '../../presentation/pages/tender/StageRunPage'
import StagesPage from '../../presentation/pages/tender/StagesPage'
import SubmissionPage from '../../presentation/pages/tender/SubmissionPage'
import TenderOverviewPage from '../../presentation/pages/tender/TenderOverviewPage'
import { TenderServicesProvider } from '../../presentation/features/tender/services'
import { WorkflowServicesProvider } from '../../presentation/features/workflow/services'
import { isRetryableRead } from '../../application/queries/read-failure'
import { tenderServices, workflowServices, type WorkflowServices } from '../providers/composition'
import '../../infrastructure/configuration/messages'
import '../../index.css'

/**
 * `./App`'s props stay optional and unchanged for the shell's sake, but the remote draws no user menu or sign-out any
 * more: web-shell's frame owns both (LLD §15 item 17), so these two are accepted and ignored.
 */
export type TenderAppProps = {
  /** Ignored: the shell's header shows the user. */
  userLabel?: string
  /** Ignored: the shell's user menu signs out. */
  onLogout?: () => void
}

/** One QueryClient per mount of ./App, never at module level, cleared on unmount (ADR 0007). */
function useQueryClient() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: isRetryableRead, refetchOnWindowFocus: false, staleTime: 15_000 } } }))
  useEffect(() => () => client.clear(), [client])
  return client
}

/**
 * The routes under /tenders. `workflow` lets a test mount the real routes over other Workflow adapters (a fake backend);
 * `./App` never passes it, so its props stay `userLabel` and `onLogout`.
 */
export function TenderRoutes({ workflow = workflowServices }: TenderAppProps & { workflow?: WorkflowServices }) {
  const queryClient = useQueryClient()
  const basePath = useMemo(() => workspaceBasename(window.location.pathname), [])
  // The shell registers /t/:slug/tenders. Each page names its own template (useRouteTemplate).
  // Pages and layouts take their adapters from TenderServicesProvider, never from composition.ts.
  return (
    <TenderServicesProvider services={tenderServices}>
      <QueryClientProvider client={queryClient}>
        <WorkflowServicesProvider services={{ ...workflow, workspace: basePath || 'standalone', basePath }}>
          <Routes>
            <Route element={<TenderLayout />}>
              <Route index element={<TenderListPage />} />
              <Route path="intake" element={<IntakeInboxPage />} />
              <Route path=":tenderId" element={<TenderWorkspaceLayout />}>
                <Route index element={<TenderOverviewPage />} />
                <Route path="documents" element={<DocumentsPage />} />
                <Route path="key-information" element={<KeyInformationPage />} />
                <Route path="risk" element={<RiskBidPage />} />
                <Route path="stages" element={<StagesPage />} />
                <Route path="stages/:stageKey" element={<StageRunPage />} />
                <Route path="stages/:stageKey/activity" element={<StageActivityPage />} />
                <Route path="deliverables" element={<DeliverablesPage />} />
                <Route path="gaps" element={<GapsPage />} />
                <Route path="clarifications" element={<ClarificationsPage />} />
                <Route path="decisions" element={<DecisionsPage />} />
                <Route path="submission" element={<SubmissionPage />} />
                <Route path="access" element={<AccessPage />} />
                <Route path="activity" element={<ActivityPage />} />
              </Route>
            </Route>
          </Routes>
        </WorkflowServicesProvider>
      </QueryClientProvider>
    </TenderServicesProvider>
  )
}

/** The shell's router basename for `pathname`: '<workspacePathPrefix><slug>', or '' outside a workspace. */
export function workspaceBasename(pathname: string): string {
  const auth = tryGetConfig()?.auth
  const slug = auth && slugFromPath(pathname, auth)
  return slug ? `${auth.workspacePathPrefix}${slug}` : ''
}

export default function App(props: TenderAppProps) {
  if (useInRouterContext()) {
    return <TenderRoutes {...props} />
  }

  // The SDK does not share react-router-dom, so the remote runs its own router under the shell's
  // workspace prefix, worked out as the shell does (bootstrap.tsx). Standalone there is no slug
  // until the page is opened under /t/<slug>/.
  const basename = workspaceBasename(window.location.pathname)
  return (
    <BrowserRouter {...(basename ? { basename } : {})}>
      <Routes>
        <Route path="/tenders/*" element={<TenderRoutes {...props} />} />
        <Route path="*" element={<Navigate to="/tenders" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

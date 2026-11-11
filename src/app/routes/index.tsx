import { useCallback } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useInRouterContext } from 'react-router-dom'
import { slugFromPath } from '@bcbp-solutions-fzc-llc/frontend-sdk/auth'
import { tryGetConfig } from '@bcbp-solutions-fzc-llc/frontend-sdk/config'
import { useCurrentUser, useSignOut } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import AppShellLayout, { defaultLogout } from '../layouts/AppShellLayout'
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
import StagesPage from '../../presentation/pages/tender/StagesPage'
import SubmissionPage from '../../presentation/pages/tender/SubmissionPage'
import TenderOverviewPage from '../../presentation/pages/tender/TenderOverviewPage'
import { TenderServicesProvider } from '../../presentation/features/tender/services'
import { tenderServices } from '../providers/composition'
import '../../infrastructure/configuration/messages'
import '../../index.css'

export type TenderAppProps = {
  userLabel?: string
  onLogout?: () => void
}

function TenderRoutes({ userLabel, onLogout }: TenderAppProps) {
  // The shell registers /t/:slug/tenders. Each page names its own template (useRouteTemplate).
  // Pages and layouts take their adapters from TenderServicesProvider, never from composition.ts.
  return (
    <TenderServicesProvider services={tenderServices}>
      <Routes>
        <Route element={<AppShellLayout userLabel={userLabel} onLogout={onLogout} />}>
          <Route index element={<TenderListPage />} />
          <Route path="intake" element={<IntakeInboxPage />} />
          <Route path=":tenderId" element={<TenderWorkspaceLayout />}>
            <Route index element={<TenderOverviewPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="key-information" element={<KeyInformationPage />} />
            <Route path="risk" element={<RiskBidPage />} />
            <Route path="stages" element={<StagesPage />} />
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
    </TenderServicesProvider>
  )
}

/** The shell's router basename for `pathname`: '<workspacePathPrefix><slug>', or '' outside a workspace. */
export function workspaceBasename(pathname: string): string {
  const auth = tryGetConfig()?.auth
  const slug = auth && slugFromPath(pathname, auth)
  return slug ? `${auth.workspacePathPrefix}${slug}` : ''
}

export default function App({ userLabel, onLogout }: TenderAppProps) {
  const user = useCurrentUser()
  const signOut = useSignOut()
  // Global sign-out (the identity provider's session ends too). useSignOut rejects when no shell
  // provides signOut (standalone); fall back to the shell's sign-in page then.
  const sdkLogout = useCallback(() => {
    signOut().catch(defaultLogout)
  }, [signOut])
  const props = { userLabel: userLabel ?? user?.email ?? user?.name, onLogout: onLogout ?? sdkLogout }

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

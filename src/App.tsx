import { BrowserRouter, Navigate, Route, Routes, useInRouterContext } from 'react-router-dom'
import AppShellLayout from './layouts/AppShellLayout'
import TenderWorkspaceLayout from './layouts/TenderWorkspaceLayout'
import IntakeInboxPage from './pages/IntakeInboxPage'
import TenderListPage from './pages/TenderListPage'
import AccessPage from './pages/tender/AccessPage'
import ActivityPage from './pages/tender/ActivityPage'
import ClarificationsPage from './pages/tender/ClarificationsPage'
import DecisionsPage from './pages/tender/DecisionsPage'
import DeliverablesPage from './pages/tender/DeliverablesPage'
import DocumentsPage from './pages/tender/DocumentsPage'
import GapsPage from './pages/tender/GapsPage'
import KeyInformationPage from './pages/tender/KeyInformationPage'
import RiskBidPage from './pages/tender/RiskBidPage'
import StagesPage from './pages/tender/StagesPage'
import SubmissionPage from './pages/tender/SubmissionPage'
import TenderOverviewPage from './pages/tender/TenderOverviewPage'
import './index.css'

export type TenderAppProps = {
  userLabel?: string
  onLogout?: () => void
}

function TenderRoutes({ userLabel, onLogout }: TenderAppProps) {
  return (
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
  )
}

export default function App(props: TenderAppProps) {
  if (useInRouterContext()) {
    return <TenderRoutes {...props} />
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/t/:slug/tenders/*" element={<TenderRoutes {...props} />} />
        <Route path="/" element={<Navigate to="/t/demo/tenders" replace />} />
        <Route path="*" element={<Navigate to="/t/demo/tenders" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

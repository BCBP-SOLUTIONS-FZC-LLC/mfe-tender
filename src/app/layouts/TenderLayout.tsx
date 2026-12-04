// The tenders area's page outlet. web-shell draws the one frame (sidebar or bar, header, user menu, theme, sign-out;
// LLD §15 item 17, as for mfe-admin), including the Tenders sub-menu (All tenders, Intake inbox), so this remote
// draws no navigation chrome, search, user menu, theme picker or sign-out of its own. Each routed page is in its own MFEErrorBoundary, so a throwing page is replaced while the shell's frame still
// works.
import { Outlet, useLocation } from 'react-router-dom'
import { MFEErrorBoundary } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { APP_ID } from '../../shared/constants/app'

export default function TenderLayout() {
  const { pathname } = useLocation()
  return (
    <div className="min-h-[calc(100dvh-var(--shell-header-height,0px))] bg-aura-canvas p-4 text-aura-text md:p-6">
      <main className="min-w-0">
        <MFEErrorBoundary mfe={APP_ID} resetKeys={[pathname]}>
          <Outlet />
        </MFEErrorBoundary>
      </main>
    </div>
  )
}

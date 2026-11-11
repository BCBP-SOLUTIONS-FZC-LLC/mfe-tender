// Starts the dist/ server for the whole run. Workers read its URL from BROWSER_APP_URL.
import { startServer } from './server'

export default async function globalSetup(): Promise<() => Promise<void>> {
  const server = await startServer()
  process.env.BROWSER_APP_URL = server.app
  return server.close
}

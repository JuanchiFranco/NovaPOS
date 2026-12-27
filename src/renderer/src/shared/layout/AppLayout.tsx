import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { AvisoCopiaExterna } from './AvisoCopiaExterna'
import { AvisoNumeracion } from './AvisoNumeracion'

export function AppLayout(): JSX.Element {
  return (
    <div className="flex h-full">
      <Sidebar />
      <div className="flex h-full flex-1 flex-col overflow-hidden">
        <Topbar />
        <AvisoNumeracion />
        <AvisoCopiaExterna />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

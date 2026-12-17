import { useState, useEffect } from 'react'
import { AuthProvider } from './context/AuthContext'
import { UserPickerDialog } from './components/UserPickerDialog'
import { WorkspacePage } from './pages/WorkspacePage'
import { LandingPage } from './pages/LandingPage'
import { isLandingPath } from './utils/route'
import { ErrorBoundary } from './components/ErrorBoundary'

export default function App() {
  const [isLanding, setIsLanding] = useState(() => isLandingPath())

  useEffect(() => {
    const handlePopState = () => {
      setIsLanding(isLandingPath())
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  return (
    <ErrorBoundary
      fallback={(error) => (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 text-slate-800">
          <div className="max-w-md w-full bg-white p-6 rounded-2xl shadow-sm border border-slate-200 text-center space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">页面发生错误</h2>
            <p className="text-sm text-slate-500">
              {error?.message || '文档渲染遇到意外错误，请尝试刷新页面。'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              刷新页面
            </button>
          </div>
        </div>
      )}
    >
      <AuthProvider>
        {isLanding ? <LandingPage /> : <WorkspacePage />}
        <UserPickerDialog />
      </AuthProvider>
    </ErrorBoundary>
  )
}

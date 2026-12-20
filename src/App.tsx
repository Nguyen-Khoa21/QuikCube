import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './components/AppShell'
import { FocusLayout } from './components/FocusLayout'
import { ComingSoon } from './screens/ComingSoon'
import { EnterColors } from './screens/EnterColors'
import { Home } from './screens/Home'
import { SettingsScreen } from './screens/SettingsScreen'
import { Solved } from './screens/Solved'
import { useThemeSync } from './theme/useThemeSync'

const GuidedSolve = lazy(() => import('./screens/GuidedSolve'))
const Scan = lazy(() => import('./screens/Scan'))

export const appRoutes = (
  <>
    <Route element={<AppShell />}>
      <Route index element={<Home />} />
      <Route path="timer" element={<ComingSoon kind="timer" />} />
      <Route path="history" element={<ComingSoon kind="history" />} />
      <Route path="settings" element={<SettingsScreen />} />
    </Route>
    <Route element={<FocusLayout />}>
      <Route path="scan" element={<Scan />} />
      <Route path="check" element={<EnterColors key="check" variant="check" />} />
      <Route path="enter" element={<EnterColors key="enter" />} />
      <Route path="solve" element={<GuidedSolve />} />
      <Route path="solved" element={<Solved />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </>
)

export default function App() {
  useThemeSync()
  return (
    <BrowserRouter>
      <Routes>{appRoutes}</Routes>
    </BrowserRouter>
  )
}

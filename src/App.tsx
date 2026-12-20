import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './components/AppShell'
import { ComingSoon } from './screens/ComingSoon'
import { Home } from './screens/Home'
import { SettingsScreen } from './screens/SettingsScreen'
import { useThemeSync } from './theme/useThemeSync'

export const appRoutes = (
  <>
    <Route element={<AppShell />}>
      <Route index element={<Home />} />
      <Route path="timer" element={<ComingSoon kind="timer" />} />
      <Route path="history" element={<ComingSoon kind="history" />} />
      <Route path="settings" element={<SettingsScreen />} />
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

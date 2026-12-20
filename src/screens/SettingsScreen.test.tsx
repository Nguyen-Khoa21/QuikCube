import { screen } from '@testing-library/react'
import { Route } from 'react-router'
import { describe, expect, it } from 'vitest'
import { SettingsScreen } from './SettingsScreen'
import { renderAt } from '../test/render'
import { useSettings } from '../store/settings-store'

describe('SettingsScreen', () => {
  it('changes theme and speed', async () => {
    const { user } = renderAt('/settings', <Route path="/settings" element={<SettingsScreen />} />)
    await user.click(screen.getByLabelText('Dark'))
    expect(useSettings.getState().themeMode).toBe('dark')
    await user.click(screen.getByLabelText('Fast'))
    expect(useSettings.getState().speed).toBe('fast')
  })

  it('picks the camera used for scanning', async () => {
    const { user } = renderAt('/settings', <Route path="/settings" element={<SettingsScreen />} />)
    expect(screen.getByLabelText('Front (selfie)')).toBeChecked()
    await user.click(screen.getByLabelText('Back'))
    expect(useSettings.getState().camera).toBe('environment')
  })

  it('switches the interface to Vietnamese', async () => {
    const { user } = renderAt('/settings', <Route path="/settings" element={<SettingsScreen />} />)
    await user.click(screen.getByLabelText('Tiếng Việt'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Cài đặt' })).toBeInTheDocument()
  })
})

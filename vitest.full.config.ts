import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      env: { SOLVER_RUNS: '1000' },
      testTimeout: 600_000,
    },
  }),
)

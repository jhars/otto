import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.tsx'],
  format: ['esm'],
  target: 'node18',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  dts: false,
  sourcemap: true,
  // Keep deps external; only our own code is bundled.
  // tsup preserves the shebang from src/index.tsx and marks the output executable.
  skipNodeModulesBundle: true,
});

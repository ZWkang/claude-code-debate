import type { Options } from 'tsdown'

const config: Options = {
  format: ['esm', 'cjs'],
  entry: ['src/index.ts', 'src/cli.ts'],
  clean: true,
  dts: true,
  outDir: './dist',
}

export default config

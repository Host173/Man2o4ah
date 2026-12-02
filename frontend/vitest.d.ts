import type { TestingLibraryMatchers } from '@testing-library/jest-dom/types/matchers';
import type { AxeMatchers } from 'vitest-axe/matchers';

// Vitest 4 merges custom matchers through `Matchers`; the `Assertion` augmentations shipped by
// @testing-library/jest-dom 7 and vitest-axe 0.1 no longer reach it. The runtime matchers are
// registered in vitest.setup.ts.
declare module 'vitest' {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  interface Matchers<T = any> extends TestingLibraryMatchers<any, T>, AxeMatchers {}
}

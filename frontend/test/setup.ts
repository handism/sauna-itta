import { vi } from "vitest";

// jsdom 31 以降は matchMedia を実装し、`(prefers-color-scheme: light)` に
// 既定で matches: true を返す。テーマ既定値のテストは「OS 設定が dark」
// を前提にしているため、明示的に stub していないテストでは dark /
// reduced-motion なしとして固定する。個別のテストは vi.stubGlobal で上書きできる。
Object.defineProperty(window, "matchMedia", {
  configurable: true,
  writable: true,
  value: vi.fn(() => ({
    matches: false,
    media: "",
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })),
});

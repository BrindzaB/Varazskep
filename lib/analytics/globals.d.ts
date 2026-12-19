// Browser globals set up by lib/analytics/gtag.ts and lib/analytics/pixel.ts.

export interface FbqFunction {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: FbqFunction;
  loaded: boolean;
  version: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: FbqFunction;
    _fbq?: FbqFunction;
    // gtag.js opt-out flag, `ga-disable-<measurement id>`.
    [gaDisable: `ga-disable-${string}`]: boolean | undefined;
  }
}

import { vi } from "vite-plus/test";

// Route the desktop session to the in-process backend on the browser runner's origin.
vi.mock(import("~/environments/primary/target"), () => ({
  isLoopbackHostname: (host) => host === "127.0.0.1" || host === "localhost",
  readPrimaryEnvironmentTarget: () => ({
    source: "desktop-managed" as const,
    target: { httpBaseUrl: location.origin, wsBaseUrl: location.origin.replace(/^http:/, "ws:") },
  }),
  resolvePrimaryEnvironmentHttpUrl: (path, params) => {
    const url = new URL(path, location.origin);
    if (params) url.search = new URLSearchParams(params).toString();
    return url.href;
  },
}));

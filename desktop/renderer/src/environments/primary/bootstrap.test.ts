import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { resolvePrimaryEnvironmentHttpUrl } from ".";

describe("environmentBootstrap", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the desktop endpoint even if a legacy bridge reports local execution is disabled", () => {
    vi.stubGlobal("window", {
      desktopBridge: {
        getLocalEnvironmentEnabled: () => false,
        getLocalEnvironmentBootstraps: () => [
          {
            id: "primary",
            httpBaseUrl: "http://127.0.0.1:3773",
            wsBaseUrl: "ws://127.0.0.1:3773",
          },
        ],
      },
    });

    expect(resolvePrimaryEnvironmentHttpUrl("/.well-known/p3/environment")).toBe(
      "http://127.0.0.1:3773/.well-known/p3/environment",
    );
  });
});

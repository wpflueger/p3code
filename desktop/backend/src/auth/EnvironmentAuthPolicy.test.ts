import { describe, expect, it } from "vite-plus/test";
import { resolveServerAuthPolicy } from "./EnvironmentAuthPolicy.ts";
describe("P3 desktop listener", () => {
  it("accepts the private desktop bind", () =>
    expect(resolveServerAuthPolicy({ mode: "desktop", host: "127.0.0.1" })).toBe(
      "desktop-managed-local",
    ));
  it.each([undefined, "", "0.0.0.0", "::", "192.0.2.1"])("rejects unapproved host %s", (host) =>
    expect(() => resolveServerAuthPolicy({ mode: "desktop", host })).toThrow("loopback"),
  );
  it("rejects standalone serving", () =>
    expect(() => resolveServerAuthPolicy({ mode: "web", host: "127.0.0.1" })).toThrow("loopback"));
});

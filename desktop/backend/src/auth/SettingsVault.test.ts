import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { settingsVault } from "./SettingsVault.ts";

it.effect("isolates profiles and deletes credentials without using a real keychain", () =>
  Effect.gen(function* () {
    const credentials = new Map<string, Uint8Array>();
    const open = async (account: string) => ({
      getSecret: async () => credentials.get(account),
      setSecret: async (value: Uint8Array) => {
        credentials.set(account, value);
      },
      deleteCredential: async () => credentials.delete(account),
    });
    const a = settingsVault("profile-a", open),
      b = settingsVault("profile-b", open);
    const value = new TextEncoder().encode("synthetic-token");
    yield* a.set("credential", value);
    expect(yield* a.get("credential")).toEqual(Option.some(value));
    expect(yield* b.get("credential")).toEqual(Option.none());
    yield* a.remove("credential");
    expect(credentials.size).toBe(0);
    const unavailable = settingsVault("profile-a", async () => {
      throw new Error("vault unavailable");
    });
    expect(yield* Effect.flip(unavailable.set("credential", value))).toMatchObject({
      _tag: "SecretStorePersistError",
    });
  }),
);

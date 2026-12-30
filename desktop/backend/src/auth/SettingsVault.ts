import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type { ServerSecretStore } from "./ServerSecretStore.ts";
import {
  SecretStorePersistError,
  SecretStoreReadError,
  SecretStoreRemoveError,
} from "./ServerSecretStore.ts";

// Load the OS credential manager only when accessing a sensitive setting. Never fall back to a file.
export function settingsVault(
  profile: string,
  open: (
    name: string,
  ) => Promise<
    Pick<import("@napi-rs/keyring").AsyncEntry, "getSecret" | "setSecret" | "deleteCredential">
  > = async (account: string) => {
    const { AsyncEntry } = await import("@napi-rs/keyring");
    return new AsyncEntry("com.wpflueger.p3code.settings", account);
  },
): Pick<ServerSecretStore["Service"], "get" | "set" | "remove"> {
  const entry = async (name: string) => {
    const input = new TextEncoder().encode(JSON.stringify([profile, name]));
    const hash = await crypto.subtle.digest("SHA-256", input);
    return open(Buffer.from(hash).toString("hex"));
  };
  const resource = "P3 settings credential";
  return {
    get: (name: string) =>
      Effect.tryPromise({
        try: async () => Option.fromNullishOr(await (await entry(name)).getSecret()),
        catch: (cause) => new SecretStoreReadError({ resource, cause }),
      }),
    set: (name: string, value: Uint8Array) =>
      Effect.tryPromise({
        try: async () => {
          await (await entry(name)).setSecret(value);
        },
        catch: (cause) => new SecretStorePersistError({ resource, cause }),
      }),
    remove: (name: string) =>
      Effect.tryPromise({
        try: async () => {
          await (await entry(name)).deleteCredential();
        },
        catch: (cause) => new SecretStoreRemoveError({ resource, cause }),
      }),
  };
}

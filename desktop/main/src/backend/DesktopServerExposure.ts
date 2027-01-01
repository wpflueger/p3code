import type { DesktopServerExposureState } from "@p3tools/contracts/ipc";
import type { AdvertisedEndpoint } from "@p3tools/contracts/remoteAccess";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
export interface DesktopServerExposureBackendConfig {
  readonly port: number;
  readonly bindHost: string;
  readonly httpBaseUrl: URL;
  readonly tailscaleServeEnabled: boolean;
  readonly tailscaleServePort: number;
}

export class DesktopServerExposure extends Context.Service<
  DesktopServerExposure,
  {
    readonly getState: Effect.Effect<DesktopServerExposureState>;
    readonly backendConfig: Effect.Effect<DesktopServerExposureBackendConfig>;
    readonly configureFromSettings: (input: {
      readonly port: number;
    }) => Effect.Effect<DesktopServerExposureState>;
    readonly getAdvertisedEndpoints: Effect.Effect<readonly AdvertisedEndpoint[]>;
  }
>()("@p3tools/desktop/backend/DesktopServerExposure") {}

const state: DesktopServerExposureState = {
  mode: "local-only",
  endpointUrl: null,
  advertisedHost: null,
  tailscaleServeEnabled: false,
  tailscaleServePort: 443,
};
const make = Effect.gen(function* () {
  const port = yield* Ref.make(0);
  return DesktopServerExposure.of({
    getState: Effect.succeed(state),
    backendConfig: Ref.get(port).pipe(
      Effect.map((value) => ({
        port: value,
        bindHost: "127.0.0.1",
        httpBaseUrl: new URL("http://127.0.0.1:" + value),
        tailscaleServeEnabled: false,
        tailscaleServePort: 443,
      })),
    ),
    configureFromSettings: Effect.fn("DesktopServerExposure.configureFromSettings")((input) =>
      Ref.set(port, input.port).pipe(Effect.as(state)),
    ),
    getAdvertisedEndpoints: Effect.succeed([]),
  });
});
export const layer = Layer.effect(DesktopServerExposure, make);

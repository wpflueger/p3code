import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";

import { type ProxySource } from "../electron/FrontendServer.ts";
import * as DesktopAppSettings from "../settings/DesktopAppSettings.ts";

type Selection = DesktopAppSettings.CustomFrontend;
type FrontendInput = { readonly server: string } | { readonly directory: string };
export type CustomFrontendSource = Required<ProxySource> | { readonly assetDirectory: string };

export class DesktopCustomFrontend extends Context.Service<
  DesktopCustomFrontend,
  {
    readonly current: () => CustomFrontendSource | undefined;
    readonly start: Effect.Effect<void>;
    readonly choose: (
      input: FrontendInput,
      approve: (candidate: Selection) => Effect.Effect<boolean>,
    ) => Effect.Effect<string | undefined>;
    readonly restore: Effect.Effect<void>;
    readonly onChange: (listener: () => void) => Effect.Effect<void, never, Scope.Scope>;
  }
>()("@t3tools/desktop/app/DesktopCustomFrontend") {}

export const layer = Layer.succeed(
  DesktopCustomFrontend,
  DesktopCustomFrontend.of({
    current: () => undefined,
    start: Effect.void,
    choose: Effect.fn("DesktopCustomFrontend.choose")(() => Effect.undefined),
    restore: Effect.void,
    onChange: Effect.fn("DesktopCustomFrontend.onChange")(() => Effect.void),
  }),
);

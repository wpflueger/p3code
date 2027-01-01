import type { EnvironmentId } from "@p3tools/contracts/baseSchemas";
import type { ProviderInstanceId } from "@p3tools/contracts/providerInstance";
import type { ServerProvider } from "@p3tools/contracts/server";
import { useGT } from "gt-react";
import { Fragment, type ReactNode } from "react";
import { SettingsRow } from "./settingsLayout";
import {
  type SignInKeyChoice,
  ProviderAuthenticationSection,
} from "./ProviderAuthenticationSection";
interface ProviderSetupSectionProps {
  readonly environmentId: EnvironmentId;
  readonly environmentLabel: string;
  readonly instanceId: ProviderInstanceId;
  readonly provider: ServerProvider | undefined;
  readonly binaryPath?: string | undefined;
  readonly enabled: boolean;
  readonly readOnly: boolean;
  // The name the user sees, such as "Antigravity" or "Claude Code".
  readonly displayName: string;
  // Antigravity can also download a runtime P3 Code manages, next to a CLI on PATH.
  readonly managedRuntime?: boolean;
}
/**
 * Install and sign-in for a provider that reports it can install itself, as Antigravity does. Rows
 * for a `SettingsSection`.
 */
export function ProviderSetupSection(
  props: ProviderSetupSectionProps & {
    readonly signInKey?: SignInKeyChoice | undefined;
    /** Shown in place of the account while a key is used instead. */
    readonly keyRow?: ReactNode;
  },
) {
  const gt = useGT();
  const name = props.displayName;
  if (props.readOnly) {
    return (
      <SettingsRow title={gt`Setup unavailable`} description={gt`Provider setup is read-only.`} />
    );
  }
  if (props.provider?.setup === undefined) {
    return (
      <SettingsRow
        title={gt`Update required`}
        description={gt`Update this environment to manage ${{ name }}.`}
      />
    );
  }
  return (
    <Fragment key={`${props.environmentId}:${props.instanceId}`}>
      {props.keyRow ?? (
        <ProviderAuthenticationSection
          environmentId={props.environmentId}
          environmentLabel={props.environmentLabel}
          instanceId={props.instanceId}
          provider={props.provider}
          readOnly={false}
          justInstalled={false}
          signInKey={props.signInKey}
        />
      )}
    </Fragment>
  );
}
export interface ProviderMenuAction {
  readonly label: string;
  readonly destructive?: boolean;
  readonly disabled: boolean;
  readonly run: () => void;
}

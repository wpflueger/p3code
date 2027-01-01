import {
  type AcpRegistrySearchAgent,
  resolveOfficialAcpRegistryIconUrl,
} from "@p3tools/contracts/acpRegistry";
import type { ProviderInstanceConfig } from "@p3tools/contracts/providerInstance";
import { type Msg } from "gt-i18n";
import { readProviderConfigText } from "./providerInstanceSettings.ts";

const ACP_REGISTRY_DRIVER = "acpRegistry";

export const isConfiguredAcpRegistryAgent = (
  instances: Readonly<Record<string, Pick<ProviderInstanceConfig, "config"> & { driver: string }>>,
  agentId: string,
): boolean =>
  Object.values(instances).some(
    ({ driver, config }) =>
      driver === ACP_REGISTRY_DRIVER &&
      readProviderConfigText(config, "source") !== "local" &&
      readProviderConfigText(config, "agentId") === agentId,
  );

export function acpRegistryAgentConfig(
  agent: Pick<AcpRegistrySearchAgent, "id" | "icon">,
): Record<string, unknown> {
  const registryIconUrl = resolveOfficialAcpRegistryIconUrl(agent.icon);
  return {
    agentId: agent.id,
    distribution: "auto",
    ...(registryIconUrl ? { registryIconUrl } : {}),
  };
}

/** The agent an instance runs from the registry, which its environment downloads first. */
export function acpAgentToPrepare({ driver, config }: ProviderInstanceConfig): string | null {
  return driver === ACP_REGISTRY_DRIVER &&
    readProviderConfigText(config, "source") !== "local" &&
    readProviderConfigText(config, "commandPath") === null
    ? readProviderConfigText(config, "agentId")
    : null;
}

export interface AcpAgentChoice {
  readonly agent: AcpRegistrySearchAgent;
  /** Where it is already added, or can't run. */
  readonly note: Msg | string | null;
  /** Every chosen environment has it. */
  readonly added: boolean;
}

import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { DeviceServiceState } from "@t3tools/contracts/device";
const EMPTY_DEVICE_STATE: DeviceServiceState = {
  hosts: [],
  hostStatus: "disabled",
  hostStatuses: {},
  devices: [],
  sessions: [],
  onboardingCompleted: false,
  agentAccessEnabled: false,
  hubBasePath: "/api/device-hub",
  revision: 0,
};
export function readLoadedDeviceState(_environmentId: EnvironmentId): DeviceServiceState | null {
  return null;
}
export function getDeviceState(_environmentId: EnvironmentId | null) {
  return { state: EMPTY_DEVICE_STATE, loaded: true, error: null };
}

import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { SideThreadOpenIntent } from "@t3tools/client-runtime/side-thread";
import { type LinkedThreadOpen } from "@t3tools/client-runtime/linked-thread";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useNavigate } from "@tanstack/react-router";
import { buildThreadRouteParams } from "../threadRoutes";
/**
 * Whether this client opens a thread on `environmentId` directly, or read-only through
 * `viaEnvironmentId`, which links there. A saved environment whose link is gone opens directly.
 */
export function getLinkedThreadOpen(
  viaEnvironmentId: EnvironmentId,
  environmentId: EnvironmentId | null,
): Exclude<LinkedThreadOpen, "unavailable"> {
  return environmentId === null || environmentId === viaEnvironmentId ? "direct" : "linked";
}
export function useLinkedThreadOpener(
  panelRef: ScopedThreadRef,
  thread:
    | {
        readonly environmentId: EnvironmentId;
        readonly threadId: ThreadId;
        readonly label: string;
      }
    | undefined,
  _title: string | null,
): {
  readonly mode: Exclude<LinkedThreadOpen, "unavailable">;
  readonly open: (intent: SideThreadOpenIntent) => void;
} | null {
  const navigate = useNavigate();
  if (!thread || thread.environmentId !== panelRef.environmentId) return null;
  const mode = "direct";
  return {
    mode,
    open: (_intent) => {
      void navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.threadId)),
      });
    },
  };
}
export async function readLinkedThreadOpen(
  _viaEnvironmentId: EnvironmentId,
  _environmentId: EnvironmentId,
): Promise<LinkedThreadOpen> {
  return "unavailable";
}

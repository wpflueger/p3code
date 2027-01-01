import { toServerClock } from "@p3tools/client-runtime/clock";
import type { EnvironmentId } from "@p3tools/contracts/baseSchemas";
import { formatWholeSecondsDuration } from "@p3tools/shared/orchestrationTimingCopy";
import type { M } from "gt-react";

export function formatWorkingTimerNow(
  startIso: string,
  environmentId: EnvironmentId,
  m: M,
): string {
  const startedAtMs = Date.parse(startIso);
  return formatWholeSecondsDuration(toServerClock(environmentId, Date.now()) - startedAtMs, m);
}

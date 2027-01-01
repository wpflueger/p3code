import type { PullRequestChangeBreakdown } from "@p3tools/contracts/pullRequest";
import { summarizeChangedFiles } from "@p3tools/shared/changedFileKind";
import type { ProviderFileStats } from "@p3tools/source-control-core/server/PullRequestProvider";

export function toChangeBreakdown(stats: ProviderFileStats): PullRequestChangeBreakdown {
  if (stats.truncated) return null;
  return summarizeChangedFiles(stats.files);
}

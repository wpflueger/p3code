import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { IssueTrackerConnection, IssueTrackerConnectionList } from "@t3tools/contracts/issue";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { type M, msg, type Msg } from "gt-i18n";

import { oddCellOut } from "./environmentMatrix.ts";
import type { SourceControlEnvironment } from "./sourceControlHosts.ts";

type Connections = AsyncResult.AsyncResult<IssueTrackerConnectionList, unknown>;

type TrackerState = "connected" | "disconnected" | "rejected" | "missing" | "failed" | "checking";

export interface IssueTrackerCell {
  readonly environment: SourceControlEnvironment;
  readonly state: TrackerState;
  /** Who it is connected as; several accounts are listed together. */
  readonly account: string | null;
  /** The tracker's first account, as its server reported it. */
  readonly connection: IssueTrackerConnection | undefined;
}

/** One tracker, with how it is doing on every environment. */
export interface IssueTrackerRow {
  readonly tracker: IssueTrackerConnection["tracker"];
  readonly label: string;
  readonly cells: ReadonlyArray<IssueTrackerCell>;
}

function trackerCell(
  environment: SourceControlEnvironment,
  accounts: ReadonlyArray<IssueTrackerConnection>,
  connections: Connections | undefined,
): IssueTrackerCell {
  const [connection] = accounts;
  if (connection === undefined) {
    const state =
      connections === undefined || AsyncResult.isSuccess(connections)
        ? "missing"
        : connections._tag === "Failure"
          ? "failed"
          : "checking";
    return { environment, state, account: null, connection };
  }
  const connected = accounts.filter((account) => account.connected);
  const rejected = connected.some(({ account }) => account === null);
  return {
    environment,
    state: connected.length === 0 ? "disconnected" : rejected ? "rejected" : "connected",
    account:
      connected.length === 0 || rejected
        ? null
        : connected.map(({ account }) => account).join(", "),
    connection,
  };
}

/** Every tracker the environments know, once each. */
export function issueTrackerRows(
  environments: ReadonlyArray<SourceControlEnvironment>,
  lists: ReadonlyMap<EnvironmentId, Connections>,
): ReadonlyArray<IssueTrackerRow> {
  const read = environments.map((environment) => {
    const connections = lists.get(environment.environmentId);
    const list = connections && AsyncResult.getOrElse(connections, () => null);
    return { environment, connections, list };
  });
  const labels = new Map(
    read.flatMap(({ list }) =>
      (list?.trackers ?? []).map(({ tracker, displayName }) => [tracker, displayName] as const),
    ),
  );
  return [...labels].map(([tracker, label]) => ({
    tracker,
    label,
    cells: read.map(({ environment, connections, list }) =>
      trackerCell(
        environment,
        [...(list?.trackers ?? []), ...(list?.accounts ?? [])].filter(
          (account) => account.tracker === tracker,
        ),
        connections,
      ),
    ),
  }));
}

const STATE_TEXT: Record<TrackerState, string | Msg> = {
  connected: msg("Connected"),
  disconnected: msg("Not connected"),
  rejected: msg("Credential rejected"),
  missing: msg("Not available"),
  failed: msg("Couldn't check"),
  checking: msg("Checking…"),
};

/** How a tracker, or one of its accounts, is doing on one environment, in a few words. */
const issueTrackerState = (
  { state, account }: Pick<IssueTrackerCell, "state" | "account">,
  resolve: M,
): string =>
  account === null ? resolve(STATE_TEXT[state]) : resolve(msg`Connected as ${{ account }}`);

/** How a tracker is doing, in one line: the same everywhere, or where it differs. */
export function issueTrackerStatus({ cells }: IssueTrackerRow, resolve: M): string {
  const [first] = cells;
  if (first === undefined) return "";
  if (cells.every(({ state }) => state === first.state)) {
    return cells.every(({ account }) => account === first.account)
      ? issueTrackerState(first, resolve)
      : resolve(STATE_TEXT[first.state]);
  }
  const differing = oddCellOut(cells, "connected");
  if (differing !== undefined) {
    const environment = differing.environment.label;
    switch (differing.state) {
      case "connected":
        return resolve(msg`Mixed · connected on ${{ environment }}`);
      case "disconnected":
        return resolve(msg`Mixed · not connected on ${{ environment }}`);
      case "rejected":
        return resolve(msg`Mixed · credential rejected on ${{ environment }}`);
      case "missing":
        return resolve(msg`Mixed · not available on ${{ environment }}`);
      case "checking":
        return resolve(msg`Checking ${{ environment }}…`);
      case "failed":
        return resolve(msg`Mixed · couldn't check ${{ environment }}`);
    }
  }
  return resolve(
    msg`Mixed · connected on ${{ count: cells.filter(({ state }) => state === "connected").length }} of ${{ total: cells.length }}`,
  );
}

/** Where one credential can connect a tracker without replacing an account that is there. */
export function issueTrackerConnectTargets(
  { cells }: IssueTrackerRow,
  canWrite: (environmentId: EnvironmentId) => boolean,
): {
  readonly connection: IssueTrackerConnection;
  readonly environments: ReadonlyArray<SourceControlEnvironment>;
} | null {
  const open = cells.filter(
    ({ state, environment }) => state === "disconnected" && canWrite(environment.environmentId),
  );
  const connection = open[0]?.connection;
  return connection === undefined
    ? null
    : { connection, environments: open.map(({ environment }) => environment) };
}

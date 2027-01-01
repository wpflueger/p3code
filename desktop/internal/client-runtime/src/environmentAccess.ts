import {
  type AuthAccessSnapshot,
  type AuthClientMetadata,
  type AuthClientSession,
  type AuthConnectDevice,
  type AuthConnectDeviceRequest,
  type AuthEnvironmentScope,
  type AuthGrantScope,
  type AuthPairingLink,
  AuthTerminalOperateScope,
  AuthTerminalReadScope,
  type ServerAuthSessionMethod,
} from "@p3tools/contracts/auth";
import type { AuthSessionId, EnvironmentId } from "@p3tools/contracts/baseSchemas";
import type { AdvertisedEndpoint } from "@p3tools/contracts/remoteAccess";
import type { ServerDirectEndpoint } from "@p3tools/contracts/server";
import { createAdvertisedEndpoint } from "@p3tools/shared/advertisedEndpoint";
import { isLocalLoopbackHost, isWildcardHost } from "@p3tools/shared/hostClassification";
import { setPairingTokenOnUrl } from "@p3tools/shared/remote";
import { parseUrl } from "@p3tools/shared/url";
import * as DateTime from "effect/DateTime";
import { mSource, msg, type M } from "gt-i18n";

import type { ConnectionCatalogEntry } from "./connection/catalog.ts";
import type { PreparedConnection } from "./connection/model.ts";
import {
  addressLabelText,
  connectionRoutes,
  directAddressKind,
  isLearned,
  routeHttpBaseUrl,
  P3_CONNECT_NAME,
} from "./connection/routes.ts";

// Sessions P3 Connect minted for a device signed in to the linked account.
const CLOUD_CONNECT_SESSION_SUBJECT = "cloud-connect";

export interface AccessPairingLink {
  readonly id: string;
  readonly scopes: ReadonlyArray<AuthEnvironmentScope>;
  readonly subject: string;
  readonly label?: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly connectDeviceRequest?: AuthConnectDeviceRequest;
}

export interface AccessClientSession {
  readonly sessionId: AuthSessionId;
  readonly subject: string;
  readonly scopes: ReadonlyArray<AuthEnvironmentScope>;
  readonly method: ServerAuthSessionMethod;
  readonly client: AuthClientMetadata;
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly lastConnectedAt: string | null;
  readonly connected: boolean;
  readonly current: boolean;
  /** See `AuthClientSession`. */
  readonly proofKeyThumbprint?: string;
}

/** Newest first. */
function sortPairingLinks(links: ReadonlyArray<AccessPairingLink>) {
  if (links.length < 2) return [...links];
  return links
    .map((link) => ({ link, time: Date.parse(link.createdAt) }))
    .sort((left, right) => right.time - left.time)
    .map(({ link }) => link);
}

function sortClientSessions(sessions: ReadonlyArray<AccessClientSession>) {
  if (sessions.length < 2) return [...sessions];
  return sessions
    .map((session) => ({ session, time: Date.parse(session.issuedAt) }))
    .sort(
      (left, right) =>
        Number(right.session.current) - Number(left.session.current) ||
        Number(right.session.connected) - Number(left.session.connected) ||
        right.time - left.time,
    )
    .map(({ session }) => session);
}

function toAccessPairingLink(pairingLink: AuthPairingLink): AccessPairingLink {
  return {
    ...pairingLink,
    scopes: pairingLink.permissions ?? pairingLink.scopes,
    createdAt: DateTime.formatIso(pairingLink.createdAt),
    expiresAt: DateTime.formatIso(pairingLink.expiresAt),
  };
}

function toAccessClientSession(clientSession: AuthClientSession): AccessClientSession {
  return {
    ...clientSession,
    scopes: clientSession.permissions ?? clientSession.scopes,
    issuedAt: DateTime.formatIso(clientSession.issuedAt),
    expiresAt: DateTime.formatIso(clientSession.expiresAt),
    lastConnectedAt:
      clientSession.lastConnectedAt === null
        ? null
        : DateTime.formatIso(clientSession.lastConnectedAt),
  };
}

export interface EnvironmentAccessLists {
  readonly pairingLinks: ReadonlyArray<AccessPairingLink>;
  /** P3 Connect devices waiting for approval, which are listed apart from pairing links. */
  readonly connectDeviceRequests: ReadonlyArray<AccessPairingLink>;
  readonly clientSessions: ReadonlyArray<AccessClientSession>;
  /** Null on older servers, which cannot hold devices for approval. */
  readonly connectDevices: ReadonlyArray<AuthConnectDevice> | null;
}

/** An environment's access snapshot in the order clients list it. */
export function environmentAccessLists(snapshot: AuthAccessSnapshot): EnvironmentAccessLists {
  const links = sortPairingLinks(snapshot.pairingLinks.map(toAccessPairingLink));
  return {
    pairingLinks: links.filter((link) => link.connectDeviceRequest === undefined),
    connectDeviceRequests: links.filter((link) => link.connectDeviceRequest !== undefined),
    clientSessions: sortClientSessions(snapshot.clientSessions.map(toAccessClientSession)),
    connectDevices: snapshot.connectDevices ?? null,
  };
}

/**
 * Whether a link this client created was used, revoked or expired. `staleSnapshot` is the one from
 * `rereadAuthAccess` right after creating it: it can predate the link, any other cannot.
 */
export function createdPairingLinkEnded(
  created: {
    readonly id: string;
    readonly expiresAt: string;
    readonly staleSnapshot: AuthAccessSnapshot | null;
  },
  snapshot: AuthAccessSnapshot | null,
  nowMs: number,
): boolean {
  if (Date.parse(created.expiresAt) <= nowMs) return true;
  return (
    snapshot !== null &&
    snapshot !== created.staleSnapshot &&
    !snapshot.pairingLinks.some((link) => link.id === created.id)
  );
}

export function clientSessionName({
  client,
  subject,
}: Pick<AccessClientSession, "client" | "subject">): string {
  return client.label ?? ([client.os, client.browser].filter(Boolean).join(" · ") || subject);
}

export const isClientSessionLive = (
  session: Pick<AccessClientSession, "current" | "connected">,
): boolean => session.current || session.connected;

/**
 * Whether "revoke all others" has anything to revoke: another session, or an approved P3 Connect
 * device, which can sign in again without one. The server spares only the device whose key signed
 * the asking session. Null lists, or a null key, are unknown, and then a revoke is offered.
 */
export function canRevokeOtherClients(
  lists: Pick<EnvironmentAccessLists, "clientSessions" | "connectDevices"> | null,
  deviceKey: string | null,
): boolean {
  if (lists === null || lists.clientSessions.some((session) => !session.current)) return true;
  const signed = lists.clientSessions.some(({ method }) => method === "dpop-access-token");
  const keptKey = signed ? deviceKey : null;
  return lists.connectDevices?.some((device) => device.proofKeyThumbprint !== keptKey) ?? false;
}

const isConnectClientSession = (session: Pick<AccessClientSession, "subject">): boolean =>
  session.subject === CLOUD_CONNECT_SESSION_SUBJECT;

/**
 * Whether "revoke all others" cuts off P3 Connect devices, which may sign straight back in. While
 * the lists are unknown, it may.
 */
export function revokesConnectDevices(
  lists: Pick<EnvironmentAccessLists, "clientSessions" | "connectDevices"> | null,
): boolean {
  return (
    lists === null ||
    (lists.connectDevices?.length ?? 0) > 0 ||
    lists.clientSessions.some((session) => !session.current && isConnectClientSession(session))
  );
}

/** Keep terminal:read with terminal:operate to avoid creating unseen shells on every script run. */
export function togglePairingScopeSelection(
  current: ReadonlyArray<AuthGrantScope>,
  scope: AuthGrantScope,
  checked: boolean,
): ReadonlyArray<AuthGrantScope> {
  const without = (scopes: ReadonlyArray<AuthGrantScope>) =>
    scopes.filter((currentScope) => currentScope !== scope);
  if (!checked) {
    return scope === AuthTerminalReadScope
      ? without(current).filter((currentScope) => currentScope !== AuthTerminalOperateScope)
      : without(current);
  }
  const next = [...without(current), scope];
  return scope === AuthTerminalOperateScope && !next.includes(AuthTerminalReadScope)
    ? [...next, AuthTerminalReadScope]
    : next;
}

/** Never offer loopback URLs as QR targets; scanning devices would connect to themselves. */
function isQrShareableEndpoint(endpoint: AdvertisedEndpoint): boolean {
  return endpoint.status !== "unavailable" && endpoint.reachability !== "loopback";
}

function isTailscaleHttpsEndpoint(endpoint: AdvertisedEndpoint): boolean {
  return endpoint.id.startsWith("tailscale-magicdns:");
}

function endpointDefaultPreferenceKey(endpoint: AdvertisedEndpoint): string {
  if (endpoint.id.startsWith("desktop-loopback:")) {
    return "desktop-core:loopback:http";
  }
  if (endpoint.id.startsWith("desktop-lan:")) {
    return "desktop-core:lan:http";
  }
  if (endpoint.id.startsWith("tailscale-ip:")) {
    return "tailscale:ip:http";
  }
  if (endpoint.id.startsWith("vpn-ip:")) {
    return endpoint.id;
  }
  if (isTailscaleHttpsEndpoint(endpoint)) {
    return "tailscale:magicdns:https";
  }

  let scheme = "unknown";
  try {
    scheme = new URL(endpoint.httpBaseUrl).protocol.replace(/:$/u, "");
  } catch {}

  return `${endpoint.provider.id}:${endpoint.reachability}:${scheme}:${endpoint.label}`;
}

function resolveDirectPairingUrl(endpointUrl: string, credential: string): string {
  const url = new URL(endpointUrl);
  url.pathname = "/pair";
  return setPairingTokenOnUrl(url, credential).toString();
}

/** The hosted app's pairing URL, or null for an address it cannot reach: it is served over HTTPS. */
function resolveHostedPairingUrl(
  endpointUrl: string,
  credential: string,
  hostedAppUrl: string,
): string | null {
  if (new URL(endpointUrl).protocol !== "https:") {
    return null;
  }
  const url = new URL("/pair", hostedAppUrl);
  url.searchParams.set("host", endpointUrl);
  return setPairingTokenOnUrl(url, credential).toString();
}

function resolveAdvertisedEndpointPairingUrl(
  endpoint: AdvertisedEndpoint,
  credential: string,
  hostedAppUrl: string,
): string {
  if (endpoint.compatibility.hostedHttpsApp === "compatible") {
    return (
      resolveHostedPairingUrl(endpoint.httpBaseUrl, credential, hostedAppUrl) ??
      resolveDirectPairingUrl(endpoint.httpBaseUrl, credential)
    );
  }
  return resolveDirectPairingUrl(endpoint.httpBaseUrl, credential);
}

/** Whether `url` names the same machine on another device, rather than that device itself. */
function namesThisMachineElsewhere(url: URL): boolean {
  // The packaged desktop window loads from p3code://app, which no other device can open.
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    isLocalLoopbackHost(url.hostname) ||
    isWildcardHost(url.hostname)
  ) {
    return false;
  }
  // Every `.localhost` name resolves to loopback (RFC 6761), so it names the scanning device.
  if (/(?:^|\.)localhost\.?$/u.test(url.hostname)) return false;
  // WHATWG URL serializes IPv4-mapped IPv6 loopback (127.0.0.0/8) and wildcard (0.0.0.0) in hex.
  return !/^\[::ffff:(?:7f[\da-f]{2}:|0:0\]$)/u.test(url.hostname);
}

export function resolveCurrentOriginPairingUrl(
  credential: string,
  currentHref: string,
): string | null {
  const url = new URL("/pair", currentHref);
  return namesThisMachineElsewhere(url) ? setPairingTokenOnUrl(url, credential).toString() : null;
}

function isHostedAppPairingUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.pathname === "/pair" && url.searchParams.has("host");
  } catch {
    return false;
  }
}

function endpointShareHint(endpoint: AdvertisedEndpoint, url: string, resolve: M): string {
  if (isHostedAppPairingUrl(url)) {
    return resolve(msg("Opens the hosted app, no install needed"));
  }
  switch (endpoint.reachability) {
    case "lan":
      return resolve(msg("Devices on the same network"));
    case "private-network":
      return resolve(msg("Devices on your private network"));
    case "public":
      return resolve(msg("Reachable from anywhere"));
    case "loopback":
      return resolve(msg("Clients on this machine"));
  }
}

export interface PairingShareOption {
  readonly id: string;
  /** Unique for VPN addresses, shared by type otherwise; used only to match the saved default. */
  readonly preferenceKey: string;
  readonly label: string;
  /** Carries the credential. */
  readonly url: string;
  readonly detail: string;
  readonly qrShareable: boolean;
}

/** One pairing URL per address the environment can be reached at. */
export function pairingShareOptions(
  input: {
    readonly endpoints: ReadonlyArray<AdvertisedEndpoint>;
    readonly credential: string;
    readonly hostedAppUrl: string;
  },
  resolve: M = mSource,
): ReadonlyArray<PairingShareOption> {
  return input.endpoints.flatMap((endpoint) => {
    if (endpoint.status === "unavailable") return [];
    const url = resolveAdvertisedEndpointPairingUrl(endpoint, input.credential, input.hostedAppUrl);
    return [
      {
        id: endpoint.id,
        preferenceKey: endpointDefaultPreferenceKey(endpoint),
        label: endpoint.label,
        url,
        detail: endpointShareHint(endpoint, url, resolve),
        qrShareable: isQrShareableEndpoint(endpoint),
      },
    ];
  });
}

export function selectPairingShareOption<
  T extends Pick<PairingShareOption, "id" | "preferenceKey" | "qrShareable">,
>(
  options: ReadonlyArray<T>,
  selectedId: string | null,
  defaultPreferenceKey: string | null,
): T | null {
  return (
    (selectedId !== null ? options.find((option) => option.id === selectedId) : undefined) ??
    (defaultPreferenceKey !== null
      ? options.find((option) => option.preferenceKey === defaultPreferenceKey)
      : undefined) ??
    options.find((option) => option.qrShareable) ??
    options[0] ??
    null
  );
}

/**
 * Where another device can reach an environment this client is only connected to, for clients that
 * do not run on its machine. The address in use comes first, since it answers right now; then what
 * the server reports, what the user paired, and its P3 Connect address. Addresses that would name
 * the other device itself are left out, so the list can be empty.
 */
export function connectedPairingEndpoints(
  input: {
    readonly entry: ConnectionCatalogEntry;
    readonly directEndpoints: ReadonlyArray<ServerDirectEndpoint> | undefined;
    readonly prepared: Pick<PreparedConnection, "target" | "httpBaseUrl"> | null;
    readonly connectHttpBaseUrl: string | undefined;
  },
  resolve: M = mSource,
): ReadonlyArray<AdvertisedEndpoint> {
  const { prepared } = input;
  const reported = input.directEndpoints ?? [];
  const candidates = [
    ...(prepared === null
      ? []
      : [
          {
            httpBaseUrl: prepared.httpBaseUrl,
            relay: prepared.target._tag === "RelayConnectionTarget",
          },
        ]),
    ...reported.map(({ httpBaseUrl }) => ({ httpBaseUrl, relay: false })),
    // Learned routes repeat what the server reported, possibly on a network it has since left.
    ...connectionRoutes(input.entry).flatMap((route) => {
      const httpBaseUrl = isLearned(route) ? null : routeHttpBaseUrl(route);
      return httpBaseUrl === null ? [] : [{ httpBaseUrl, relay: false }];
    }),
    ...(input.connectHttpBaseUrl === undefined
      ? []
      : [{ httpBaseUrl: input.connectHttpBaseUrl, relay: true }]),
  ];
  const tailnetOrigins = new Set(
    reported.flatMap(({ kind, httpBaseUrl }) =>
      kind === "tailnet" ? (parseUrl(httpBaseUrl)?.origin ?? []) : [],
    ),
  );
  const endpoints = new Map<string, AdvertisedEndpoint>();
  for (const { httpBaseUrl, relay } of candidates) {
    const url = parseUrl(httpBaseUrl);
    if (url === null || endpoints.has(url.origin) || !namesThisMachineElsewhere(url)) continue;
    const kind = relay ? "public" : directAddressKind(url.hostname, tailnetOrigins.has(url.origin));
    endpoints.set(
      url.origin,
      createAdvertisedEndpoint({
        id: `connected:${url.origin}`,
        label: relay ? P3_CONNECT_NAME : addressLabelText(kind, httpBaseUrl, resolve),
        provider: { id: "connected", label: "connected", kind: "core", isAddon: false },
        httpBaseUrl,
        reachability: kind === "tailnet" || kind === "vpn" ? "private-network" : kind,
        ...(url.protocol === "https:" ? { hostedHttpsCompatibility: "compatible" as const } : {}),
        source: "server",
      }),
    );
  }
  return [...endpoints.values()];
}

/** An explicit choice while it is listed, else the primary, else a connected environment. */
export function resolveAccessEnvironmentId(input: {
  readonly primaryEnvironmentId: EnvironmentId | null;
  readonly environments: ReadonlyArray<{
    readonly environmentId: EnvironmentId;
    readonly connected: boolean;
  }>;
  readonly selected: EnvironmentId | null;
}): EnvironmentId | null {
  const isListed = (environmentId: EnvironmentId | null) =>
    input.environments.some((environment) => environment.environmentId === environmentId);
  if (isListed(input.selected)) return input.selected;
  if (isListed(input.primaryEnvironmentId)) return input.primaryEnvironmentId;
  return (
    (input.environments.find((environment) => environment.connected) ?? input.environments[0])
      ?.environmentId ?? null
  );
}

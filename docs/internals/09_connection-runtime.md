# Desktop connection runtime

The renderer uses the environment supplied by Electron. The connection owner in
`desktop/internal/client-runtime` coordinates retry and session state.

## One transport retry owner

- The supervisor is the sole owner of
  transport retries. Endpoint resolution and opening an RPC session are single attempts. Transient
  failures use jittered, capped exponential backoff that a short-lived connection does not reset;
  offline and auth failures wait for an explicit wakeup.
- Foregrounding, network changes, explicit retries, offline reports, and a request the socket
  leaves unanswered probe the established session rather than blindly reconnecting (OS offline
  reports are often wrong, especially for loopback). Only a failed probe replaces the socket, with
  one exception: a socket that died during suspension can give no close event. On desktop system wake, a slow probe races a replacement connection. A successful probe keeps
  the existing subscriptions because the socket has delivered all earlier updates. Desktop uses
  Electron's resume event because the window can stay visible across sleep. Ordinary visibility
  changes still give a busy host time to answer.

## HTTP and WebSocket sessions

Electron supplies matching loopback endpoints. Read the current bearer token
for each HTTP request and omit cookies. WebSocket sessions authenticate at
upgrade. Reconnect after the backend restarts and treat a missing preload
as a startup failure.

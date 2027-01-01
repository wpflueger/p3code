# Desktop authentication

Electron starts the local backend with a private bootstrap descriptor. Keep
session credentials out of URLs and logs. Verify the renderer endpoint against
the desktop configuration before attaching credentials. Test missing preload,
wrong origin, expired credentials and backend restart when changing this path.

Provider sign-in is independent of the application session. Use provider-native
accounts and the system credential store. Follow the [security guidance](../../SECURITY.md).

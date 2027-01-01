import { getLocale, msg } from "gt-i18n";

import type { CustomFrontendSource } from "../app/DesktopCustomFrontend.ts";
import { m } from "../i18n/messages.ts";
import { escapeHtml, renderHtml } from "../DesktopHtml.ts";
import styles from "./frontend.css?raw";
import unavailableTemplate from "./frontendUnavailable.html?raw";

/** Shown instead of a blank window, so a stopped dev server or missing build always has a way out. */
export function unavailableHtml(source: CustomFrontendSource) {
  const location = "targetOrigin" in source ? source.targetOrigin.origin : source.assetDirectory;
  const title = escapeHtml(m(msg("Custom frontend unavailable")));
  const detail =
    "targetOrigin" in source
      ? m(msg("Check the dev server, then try again."))
      : m(msg("Build the web app into this folder. The window reloads when index.html appears."));
  return renderHtml(unavailableTemplate, {
    locale: escapeHtml(getLocale()),
    styles,
    title,
    detail: escapeHtml(detail),
    location: escapeHtml(location),
    retry: escapeHtml(m(msg("Try again"))),
    restore: escapeHtml(m(msg("Use bundled frontend"))),
  });
}

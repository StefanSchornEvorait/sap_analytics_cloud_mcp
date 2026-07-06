/**
 * Shared helpers for SAC MCP tool modules.
 *
 * - Lazy config singleton (doesn't crash at startup if env vars are missing)
 * - Standard MCP response formatters
 * - OData query-string builder
 */

import { configFromEnv, type SacClientConfig } from "../auth/sac-client.js";

// ── Lazy config singleton ─────────────────────────────────────────

let _cfg: SacClientConfig | null = null;

/** Return (and cache) the SAC client config.  Throws on first call if env vars are missing. */
export function getConfig(): SacClientConfig {
  if (!_cfg) {
    _cfg = configFromEnv();
  }
  return _cfg;
}

// ── MCP response formatters ───────────────────────────────────────

/** Wrap an API result in the MCP success envelope. */
export function toolSuccess(data: unknown, metadata?: unknown): {
  content: [{ type: "text"; text: string }];
} {
  const response = metadata ? { data, metadata } : data;
  return {
    content: [
      {
        type: "text",
        text: typeof response === "string" ? response : JSON.stringify(response, null, 2),
      },
    ],
  };
}

/** Wrap an error in the MCP error envelope. */
export function toolError(err: unknown): {
  content: [{ type: "text"; text: string }];
  isError: true;
} {
  const message =
    err instanceof Error ? err.message : String(err);
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

// ── OData query builder ───────────────────────────────────────────

/**
 * Build a query-string from a param map, dropping undefined values.
 * Returns "" (empty) when no params are defined, or "?key=val&…" otherwise.
 */
/**
 * MCP tool schema keys can't start with "$" (must match ^[a-zA-Z0-9_.-]{1,64}$),
 * so OData tools expose these as plain names and translate them back here.
 */
const ODATA_PARAM_NAMES = new Set([
  "top",
  "skip",
  "filter",
  "orderby",
  "select",
  "expand",
  "count",
  "inlinecount",
  "format",
]);

/** Map plain param names (top, filter, …) to their `$`-prefixed OData equivalents. */
export function toODataParams(
  params: Record<string, string | number | boolean | undefined>,
): Record<string, string | number | boolean | undefined> {
  const mapped: Record<string, string | number | boolean | undefined> = {};
  for (const [k, v] of Object.entries(params)) {
    mapped[ODATA_PARAM_NAMES.has(k) ? `$${k}` : k] = v;
  }
  return mapped;
}

export function buildODataQuery(
  params: Record<string, string | number | boolean | undefined>,
): string {
  const entries = Object.entries(params).filter(
    (e): e is [string, string | number | boolean] =>
      e[1] !== undefined && e[0] !== "allowalteration",
  );
  if (entries.length === 0) return "";
  const qs = entries
    .map(([k, v]) => {
      const key = k.startsWith("$") ? k : encodeURIComponent(k);
      return `${key}=${encodeURIComponent(String(v))}`;
    })
    .join("&");
  return `?${qs}`;
}

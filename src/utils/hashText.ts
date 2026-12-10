/**
 * The address bar's hash as readable text, for `<url-state>`: decoded
 * without `urlState.ts`'s validation, because it shows what the link holds,
 * not the desktop it would open.
 */

/** The hash's JSON, or `null` when it holds none (no hash, or not base64url JSON). */
export function decodeHash(hash: string): unknown {
  const text = hash.replace(/^#/, "");
  if (!text) return null;
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

/**
 * The array laid out as the format reads: the header on the first line, then
 * a line per workspace and an indented line per window. Anything that is not
 * the expected shape falls back to plain `JSON.stringify`.
 */
export function formatState(value: unknown): string {
  const j = (v: unknown) => JSON.stringify(v);
  if (!Array.isArray(value) || !Array.isArray(value[4])) return JSON.stringify(value, null, 2);
  const [version, language, fullscreen, workspace, workspaces] = value as unknown[] & { 4: unknown[] };
  const head = `[${j(version)}, ${j(language)}, ${j(fullscreen)}, ${j(workspace)}, [`;
  const body = workspaces.map((entry) => {
    if (!Array.isArray(entry) || !Array.isArray(entry[2])) return `  ${j(entry)}`;
    const windows = (entry[2] as unknown[]).map((w) => `    ${Array.isArray(w) ? `[${w.map(j).join(", ")}]` : j(w)}`);
    return `  [${j(entry[0])}, ${j(entry[1])}, [\n${windows.join(",\n")}\n  ]]`;
  });
  return `${head}\n${body.join(",\n")}\n]]`;
}

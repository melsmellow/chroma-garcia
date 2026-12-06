const PROBE_PREFIXES = ["/artists", "/gallery", "/dashboard"] as const;

export function shouldProbePath(pathname: string): boolean {
  if (pathname === "/") {
    return true;
  }

  return PROBE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

const loggedFlag = Symbol.for("chroma-garcia.logged");

export function markLogged<T>(error: T): T {
  if (error && typeof error === "object") {
    Object.defineProperty(error, loggedFlag, { value: true });
  }

  return error;
}

export function wasLogged(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && loggedFlag in error);
}

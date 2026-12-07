export type PageFailureAction = "not-found" | "forbidden" | "login" | "screen";

export function pageFailureAction(status: number): PageFailureAction {
  if (status === 404) {
    return "not-found";
  }

  if (status === 403) {
    return "forbidden";
  }

  if (status === 401) {
    return "login";
  }

  return "screen";
}

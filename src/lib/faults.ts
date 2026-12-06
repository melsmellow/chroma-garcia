export function faultsEnabled(): boolean {
  return (
    process.env.OBSERVABILITY_FAULTS === "1" &&
    process.env.NODE_ENV !== "production"
  );
}

import HttpErrorScreen from "@/components/errors/HttpErrorScreen";

export default function DashboardForbidden() {
  return (
    <HttpErrorScreen
      status={403}
      knownPageHref="/dashboard"
      knownPageLabel="Dashboard"
    />
  );
}

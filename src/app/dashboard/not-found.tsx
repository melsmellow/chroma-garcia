import HttpErrorScreen from "@/components/errors/HttpErrorScreen";

export default function DashboardNotFound() {
  return (
    <HttpErrorScreen
      status={404}
      knownPageHref="/dashboard"
      knownPageLabel="Dashboard"
    />
  );
}

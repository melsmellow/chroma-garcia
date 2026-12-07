import HttpErrorScreen from "@/components/errors/HttpErrorScreen";

export default function PublicForbidden() {
  return <HttpErrorScreen status={403} />;
}

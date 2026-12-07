import HttpErrorScreen from "@/components/errors/HttpErrorScreen";

export default function PublicNotFound() {
  return <HttpErrorScreen status={404} />;
}

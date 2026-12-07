import HttpErrorScreen from "@/components/errors/HttpErrorScreen";

export default function NotFound() {
  return <HttpErrorScreen status={404} />;
}

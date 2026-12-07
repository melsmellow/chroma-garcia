import { forbidden, notFound, redirect } from "next/navigation";

import HttpErrorScreen from "@/components/errors/HttpErrorScreen";
import { pageFailureAction } from "@/lib/page-failure";

type PageFailureProps = {
  status: number;
  knownPageHref?: string;
  knownPageLabel?: string;
};

export default function PageFailure({
  status,
  knownPageHref = "/",
  knownPageLabel = "Back home",
}: PageFailureProps) {
  const action = pageFailureAction(status);

  if (action === "not-found") {
    notFound();
  }

  if (action === "forbidden") {
    forbidden();
  }

  if (action === "login") {
    redirect("/login");
  }

  return (
    <HttpErrorScreen
      status={status}
      knownPageHref={knownPageHref}
      knownPageLabel={knownPageLabel}
    />
  );
}

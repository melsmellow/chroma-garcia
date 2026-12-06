import { notFound } from "next/navigation";

import { faultsEnabled } from "@/lib/faults";

import FaultButton from "./fault-button";

export default function ObservabilityFaultPage() {
  if (!faultsEnabled()) {
    notFound();
  }

  return <FaultButton />;
}

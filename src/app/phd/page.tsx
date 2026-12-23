import type { Metadata } from "next";
import { PhdView } from "@/components/phd/PhdView";

export const metadata: Metadata = { title: "PhD Offers & Deadlines" };

export default function PhdPage() {
  return <PhdView />;
}

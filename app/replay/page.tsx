import type { Metadata } from "next";
import { CrashReplay } from "@/components/las/CrashReplay";

export const metadata: Metadata = { title: "2020 crash replay · Case study" };

/** F8. Case study evidence, linked from the README. Deliberately not in the app's menus. */
export default function ReplayPage() {
  return <CrashReplay />;
}

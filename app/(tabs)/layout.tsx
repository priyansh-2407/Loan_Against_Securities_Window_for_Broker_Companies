import { BottomNav, Disclaimer } from "@/components/las/Chrome";

export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="flex-1 pt-[var(--safe-top)]">
        {children}
        <Disclaimer />
      </main>
      <BottomNav />
    </>
  );
}

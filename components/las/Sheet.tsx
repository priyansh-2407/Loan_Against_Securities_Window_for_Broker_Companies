"use client";
/**
 * Bottom sheet on Vaul: drag-to-dismiss with velocity, focus trap, Escape to close.
 * Width matches the phone column on desktop; padding clears the home indicator.
 */
import { Drawer } from "vaul";

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-[28px] bg-card outline-none">
          <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-border" />
          <div className="overflow-y-auto overscroll-contain px-5 pb-[calc(20px+var(--safe-bottom))] pt-4">
            <Drawer.Title className="text-[1.25rem] font-semibold">{title}</Drawer.Title>
            {description ? (
              <Drawer.Description className="mt-1 text-[0.9375rem] text-ink-muted">{description}</Drawer.Description>
            ) : (
              <Drawer.Description className="sr-only">{title}</Drawer.Description>
            )}
            <div className="mt-4">{children}</div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

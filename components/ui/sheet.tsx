"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Sheet = DialogPrimitive.Root;
const SheetTrigger = DialogPrimitive.Trigger;

/**
 * HP: bottom sheet nempel bawah. Tablet/desktop (md+): dialog di tengah
 * layar — bottom sheet selebar 1440px itu aneh & bikin mata jauh.
 */
function SheetContent({
  className,
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="sheet-overlay fixed inset-0 z-50 backdrop-blur-[3px]" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className={cn(
          "sheet-content fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92svh] max-w-lg flex-col rounded-t-[1.75rem] border border-b-0 border-border bg-surface text-ink shadow-lift outline-none",
          "md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:max-h-[86svh] md:w-[min(32rem,calc(100vw-3rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[1.75rem] md:border-b",
          className
        )}
        {...props}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pt-7">
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border md:hidden" />
          {children}
        </div>
        <DialogPrimitive.Close className="tap-feedback absolute right-4 top-4 rounded-full bg-surface-muted p-2 text-ink-muted hover:text-ink">
          <X className="h-4 w-4" />
          <span className="sr-only">Tutup</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

const SheetTitle = DialogPrimitive.Title;

export { Sheet, SheetTrigger, SheetContent, SheetTitle };

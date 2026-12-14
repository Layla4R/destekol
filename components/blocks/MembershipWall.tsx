"use client";
import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function MembershipItem({
  trigger,
  children,
  name,
  close,
}: {
  trigger: ReactNode;
  children: ReactNode;
  name: string;
  close: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <article className="w-1/2 min-w-0 px-1.5 sm:w-1/3 md:px-3 lg:w-1/4">
      <button
        type="button"
        aria-label={name}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="flex h-full w-full flex-col items-center rounded-xl px-1 py-2 text-center hover:bg-cream focus-visible:outline-brand"
      >
        {trigger}
      </button>
      <dialog
        ref={dialog}
        aria-label={name}
        className="m-auto max-h-[85dvh] w-[min(92vw,34rem)] overflow-y-auto overscroll-contain rounded-2xl bg-white p-0 text-start text-inherit shadow-xl backdrop:bg-black/40"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="space-y-4 p-5 sm:p-7">
          <button
            type="button"
            aria-label={close}
            className="ms-auto block rounded-full bg-cream p-2 text-brand hover:bg-beige"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
          {children}
        </div>
      </dialog>
    </article>
  );
}

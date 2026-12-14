"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

type Group = { id: string; label: string; name: string; items: ReactNode };

export function MembershipTabs({
  groups,
  title,
}: {
  groups: Group[];
  title: string;
}) {
  const prefix = useId();
  const [selected, select] = useState(groups[0].id);
  const active = groups.find((g) => g.id === selected) || groups[0];
  return (
    <>
      <div
        role="tablist"
        aria-label={title}
        className="mt-5 flex flex-wrap justify-center gap-1 sm:gap-3"
      >
        {groups.map((group, i) => {
          const current = group === active;
          return (
            <button
              type="button"
              key={group.id}
              id={prefix + "-tab-" + i}
              role="tab"
              title={group.name}
              aria-selected={current}
              aria-controls={prefix + "-panel-" + i}
              tabIndex={current ? 0 : -1}
              className={
                "rounded-full px-3 py-2 text-xs font-semibold sm:px-5 sm:text-sm focus-visible:outline-brand " +
                (current
                  ? "bg-beige text-brand"
                  : "opacity-75 hover:opacity-100 hover:text-brand")
              }
              onClick={() => select(group.id)}
              onKeyDown={(event) => {
                const step =
                  event.currentTarget.closest("[dir]")?.getAttribute("dir") ===
                  "rtl"
                    ? -1
                    : 1;
                const next = (
                  {
                    ArrowRight: i + step,
                    ArrowLeft: i - step,
                    Home: 0,
                    End: groups.length - 1,
                  } as Record<string, number>
                )[event.key];
                if (next === undefined) return;
                event.preventDefault();
                const index = (next + groups.length) % groups.length;
                select(groups[index].id);
                document.getElementById(prefix + "-tab-" + index)?.focus();
              }}
            >
              {group.label}
            </button>
          );
        })}
      </div>
      {groups.map((group, i) => (
        <div
          key={group.id}
          role="tabpanel"
          hidden={group !== active}
          id={prefix + "-panel-" + i}
          aria-labelledby={prefix + "-tab-" + i}
        >
          <h3 className="sr-only">{group.name}</h3>
          <div className="mt-6 flex flex-wrap justify-center gap-y-6 px-6 sm:px-5 lg:px-0">
            {group.items}
          </div>
        </div>
      ))}
    </>
  );
}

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
    <article className="w-1/2 min-w-0 px-1.5 sm:w-1/3 md:px-3 lg:w-1/4 xl:w-1/5 2xl:w-1/6">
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

"use client";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { flushSync } from "react-dom";

const visibleCount = (row: HTMLElement) =>
  Number(getComputedStyle(row).getPropertyValue("--visible"));

export function MembershipSlider({ children }: { children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const items = Children.toArray(children);
  const total = items.length;
  const [start, setStart] = useState(0);
  const [step, setStep] = useState(0);
  const offset = total ? start % total : 0;
  const ordered = [...items.slice(offset), ...items.slice(0, offset)];

  useEffect(() => {
    const row = track.current!;
    const update = () => {
      const count = visibleCount(row);
      Array.from(row.children).forEach((child, i) => {
        child.toggleAttribute("inert", i >= count);
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(row);
    return () => observer.disconnect();
  }, [children, start]);

  useEffect(() => {
    const row = track.current!;
    const timer = window.setInterval(() => {
      if (document.hidden || row.querySelector("dialog[open], :focus-visible"))
        return;
      const count = visibleCount(row);
      if (count && total > count) setStep(count);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [total]);

  useEffect(() => {
    if (!step) return;
    const row = track.current!;
    const distance =
      getComputedStyle(row).direction === "rtl" ? "100%" : "-100%";
    const slide = row.animate(
      [
        { transform: "translateX(0)" },
        { transform: `translateX(${distance})` },
      ],
      { duration: 600, easing: "ease-in-out", fill: "forwards" },
    );
    slide.onfinish = () => {
      // Reorder and clear the transform in the same frame.
      flushSync(() => {
        if (!row.querySelector("dialog[open]"))
          setStart((i) => (i + step) % total);
        setStep(0);
      });
    };
    return () => slide.cancel();
  }, [step, total]);

  return (
    <div className="mt-6 overflow-clip">
      <div
        ref={track}
        className="flex [--visible:4] md:[--visible:5] lg:[--visible:6] [&>article]:basis-[calc(100%/var(--visible))]"
      >
        {ordered}
        {/* Complete the incoming row when there are fewer than two full groups. */}
        {step > 0 &&
          ordered.slice(0, Math.max(0, 2 * step - total)).map((item, i) => (
            <div
              key={i}
              ref={(el) => el?.setAttribute("inert", "")}
              aria-hidden="true"
              className="pointer-events-none flex min-w-0 shrink-0 basis-[calc(100%/var(--visible))] [&>article]:w-full"
            >
              {item}
            </div>
          ))}
      </div>
    </div>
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
    <article className="min-w-0 shrink-0 px-0.5 sm:px-1.5 xl:px-3">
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

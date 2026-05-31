"use client";

import { useState } from "react";

export function CollapsibleSection({
  heading,
  count,
  children,
  defaultOpen = false,
}: {
  heading: React.ReactNode;
  count?: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between mt-8 mb-2.5 py-1.5 group"
      >
        <span className="text-[13px] uppercase tracking-wider font-semibold text-muted group-hover:text-fg transition-colors">
          {heading}
          {count != null && (
            <span className="ml-2 normal-case font-normal text-[12px]">
              ({count})
            </span>
          )}
        </span>
        <span className="text-muted text-[11px] group-hover:text-fg transition-colors">
          {open ? "▴" : "▾"}
        </span>
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}

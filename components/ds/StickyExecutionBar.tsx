"use client";

import { useState, useEffect } from "react";
import { cn } from "@/components/ui/cn";

interface ActionProps {
  label: string;
  onClick?: () => void;
  href?: string;
  loading?: boolean;
  disabled?: boolean;
  successLabel?: string;
}

interface NavProps {
  label?: string;
  onClick: () => void;
}

interface StickyExecutionBarProps {
  action: ActionProps;
  status?: string;
  prev?: NavProps;
  next?: NavProps;
  visible?: boolean;
  className?: string;
}

export function StickyExecutionBar({
  action,
  status,
  prev,
  next,
  visible = true,
  className,
}: StickyExecutionBarProps) {
  const [showSuccess, setShowSuccess] = useState(false);

  function handleAction() {
    if (action.href) {
      window.open(action.href, "_blank", "noopener");
    }
    action.onClick?.();

    if (action.successLabel) {
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 1500);
    }
  }

  if (!visible) return null;

  const buttonLabel = showSuccess
    ? (action.successLabel ?? "✓ Done")
    : action.label;
  const isDisabled = action.disabled || action.loading || showSuccess;

  return (
    <>
      {/* ── Desktop: fixed top-right pill ───────────────────────────── */}
      <div
        className={cn(
          "hidden md:flex items-center gap-3 fixed top-4 right-6 z-50",
          className
        )}
      >
        {status && (
          <span className="text-xs text-[#7a8199]">{status}</span>
        )}
        <ActionButton
          label={buttonLabel}
          isDisabled={isDisabled}
          loading={action.loading}
          showSuccess={showSuccess}
          onClick={handleAction}
          variant="pill"
        />
      </div>

      {/* ── Mobile: fixed bottom bar ─────────────────────────────────── */}
      <div
        className={cn(
          "md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-[#e8e8e8]",
          "flex items-center gap-3 px-4",
          className
        )}
        style={{
          paddingTop: "12px",
          paddingBottom: "max(12px, env(safe-area-inset-bottom, 12px))",
          boxShadow: "0 -2px 12px rgba(0,0,0,0.06)",
        }}
      >
        {/* Prev */}
        {prev && (
          <button
            onClick={prev.onClick}
            className="shrink-0 text-sm text-[#7a8199] hover:text-[#0a102a] transition-colors whitespace-nowrap"
          >
            ← {prev.label ?? "Prev"}
          </button>
        )}

        {/* Primary action — grows to fill space */}
        <div className={cn("flex-1", (!prev && !next) ? "" : "")}>
          <ActionButton
            label={buttonLabel}
            isDisabled={isDisabled}
            loading={action.loading}
            showSuccess={showSuccess}
            onClick={handleAction}
            variant="full"
          />
        </div>

        {/* Next */}
        {next && (
          <button
            onClick={next.onClick}
            className="shrink-0 text-sm text-[#7a8199] hover:text-[#0a102a] transition-colors whitespace-nowrap"
          >
            {next.label ?? "Next"} →
          </button>
        )}
      </div>
    </>
  );
}

function ActionButton({
  label,
  isDisabled,
  loading,
  showSuccess,
  onClick,
  variant,
}: {
  label: string;
  isDisabled: boolean;
  loading?: boolean;
  showSuccess: boolean;
  onClick: () => void;
  variant: "pill" | "full";
}) {
  return (
    <button
      onClick={onClick}
      disabled={isDisabled}
      className={cn(
        "rounded-full font-semibold text-sm transition-all duration-150",
        variant === "full"
          ? "w-full flex items-center justify-center py-2.5 px-4"
          : "px-5 py-2.5",
        showSuccess
          ? "bg-[#1a7a4a] text-white"
          : "bg-[#3863f6] text-white hover:opacity-90",
        isDisabled && !showSuccess && "opacity-60 cursor-not-allowed"
      )}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <LoadingSpinner />
          {label}
        </span>
      ) : (
        label
      )}
    </button>
  );
}

function LoadingSpinner() {
  return (
    <svg
      className="animate-spin h-3.5 w-3.5"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

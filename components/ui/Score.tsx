import { cn } from "./cn";

type Tone = "good" | "mid" | "bad" | "muted";

export function scoreTone(score: number | null | undefined): Tone {
  if (score == null) return "muted";
  if (score >= 7) return "good";
  if (score >= 5.5) return "mid";
  return "bad";
}

export function ScoreValue({
  value,
  size = "md",
}: {
  value: number | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const tone = scoreTone(value);
  return (
    <span
      className={cn(
        "font-bold tabular-nums",
        size === "sm" && "text-sm",
        size === "md" && "text-base",
        size === "lg" && "text-2xl md:text-3xl leading-none",
        tone === "good" && "text-good",
        tone === "mid" && "text-mid",
        tone === "bad" && "text-bad",
        tone === "muted" && "text-muted"
      )}
    >
      {value != null ? value.toFixed(1) : "N/A"}
    </span>
  );
}

/** Full 3-score column used on each card header. */
export function ScoreBlock({
  roleFit,
  company,
  blended,
  note,
}: {
  roleFit: number | null | undefined;
  company: number | null | undefined;
  blended: number | null | undefined;
  note?: string;
}) {
  return (
    <div className="w-full sm:w-56 text-left sm:text-right space-y-1">
      <ScoreRow label="Role Fit" value={roleFit} />
      <ScoreRow label="Company" value={company} />
      <div className="border-t border-line pt-2 mt-1">
        <ScoreRow label="Blended" value={blended} emphasize />
      </div>
      {note && (
        <div className="text-[10px] text-muted pt-1 sm:text-right">{note}</div>
      )}
    </div>
  );
}

function ScoreRow({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: number | null | undefined;
  emphasize?: boolean;
}) {
  return (
    <div className="flex items-center justify-between sm:justify-end gap-2">
      <span
        className={cn(
          "text-xs",
          emphasize
            ? "uppercase tracking-wider font-semibold text-fg"
            : "text-muted"
        )}
      >
        {label}
      </span>
      <ScoreValue value={value} size={emphasize ? "lg" : "md"} />
    </div>
  );
}

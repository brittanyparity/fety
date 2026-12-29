import { useEffect, useState, type CSSProperties } from "react";

type DayOfMonthInputProps = {
  value?: number;
  onChange: (day: number) => void;
  id?: string;
  "aria-label"?: string;
  placeholder?: string;
  style?: CSSProperties;
  className?: string;
};

function clampDay(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(31, Math.max(1, Math.round(n)));
}

export default function DayOfMonthInput({
  value,
  onChange,
  id,
  "aria-label": ariaLabel,
  placeholder = "15",
  style,
  className,
}: DayOfMonthInputProps) {
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (focused) return;
    if (value === undefined) setText("");
    else setText(String(clampDay(value)));
  }, [value, focused]);

  const inputClass = className
    ? `fety-day-of-month-input ${className}`
    : "fety-day-of-month-input";

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className={inputClass}
      aria-label={ariaLabel ?? "Day of month"}
      placeholder={placeholder}
      value={text}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        if (text.trim() === "") return;
        const next = clampDay(parseInt(text, 10));
        setText(String(next));
        if (next !== value) onChange(next);
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
        setText(raw);
        if (raw === "") return;
        const n = parseInt(raw, 10);
        if (Number.isFinite(n) && n >= 1 && n <= 31) onChange(n);
      }}
      style={style}
    />
  );
}
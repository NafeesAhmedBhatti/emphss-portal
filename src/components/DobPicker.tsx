"use client";

import { CustomSelect } from "@/components/CustomSelect";

const DAY_OPTIONS = [
  { value: "", label: "Day" },
  ...Array.from({ length: 31 }, (_, i) => {
    const day = String(i + 1).padStart(2, "0");
    return { value: day, label: day };
  }),
];

const MONTH_OPTIONS = [
  { value: "", label: "Month" },
  { value: "01", label: "Jan" },
  { value: "02", label: "Feb" },
  { value: "03", label: "Mar" },
  { value: "04", label: "Apr" },
  { value: "05", label: "May" },
  { value: "06", label: "Jun" },
  { value: "07", label: "Jul" },
  { value: "08", label: "Aug" },
  { value: "09", label: "Sep" },
  { value: "10", label: "Oct" },
  { value: "11", label: "Nov" },
  { value: "12", label: "Dec" },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [
  { value: "", label: "Year" },
  ...Array.from({ length: 34 }, (_, i) => {
    const yr = String(CURRENT_YEAR - 1 - i);
    return { value: yr, label: yr };
  }),
];

export function DobPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string; // YYYY-MM-DD
  onChange: (newVal: string) => void;
  compact?: boolean;
}) {
  const [y = "", m = "", d = ""] = value ? value.split("-") : [];

  function update(nextD: string, nextM: string, nextY: string) {
    if (nextD && nextM && nextY) {
      onChange(`${nextY}-${nextM}-${nextD}`);
    } else if (!nextD && !nextM && !nextY) {
      onChange("");
    } else {
      onChange(`${nextY || ""}-${nextM || ""}-${nextD || ""}`);
    }
  }

  const size = compact ? "sm" : "md";

  return (
    <div className="grid grid-cols-3 gap-2">
      <CustomSelect
        ariaLabel="Birth Day"
        value={d}
        onChange={(nextD) => update(nextD, m, y)}
        options={DAY_OPTIONS}
        placeholder="Day"
        size={size}
      />

      <CustomSelect
        ariaLabel="Birth Month"
        value={m}
        onChange={(nextM) => update(d, nextM, y)}
        options={MONTH_OPTIONS}
        placeholder="Month"
        size={size}
      />

      <CustomSelect
        ariaLabel="Birth Year"
        value={y}
        onChange={(nextY) => update(d, m, nextY)}
        options={YEAR_OPTIONS}
        placeholder="Year"
        size={size}
        align="right"
      />
    </div>
  );
}

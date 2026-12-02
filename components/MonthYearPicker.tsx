"use client";

import { MONTHS } from "@/lib/parseWrapped";

// Value is "YYYY-MM" or "" (not set).
export function MonthYearPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [y, m] = value ? value.split("-") : ["", ""];
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 2008 + 1 }, (_, i) => String(thisYear - i));

  function set(year: string, month: string) {
    onChange(year && month ? `${year}-${month}` : "");
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <select className="input" value={m} onChange={(e) => set(y || String(thisYear), e.target.value)}>
        <option value="">Month</option>
        {MONTHS.map((name, i) => (
          <option key={name} value={String(i + 1).padStart(2, "0")}>{name}</option>
        ))}
      </select>
      <select className="input" value={y} onChange={(e) => set(e.target.value, m || "01")}>
        <option value="">Year</option>
        {years.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
      </select>
    </div>
  );
}

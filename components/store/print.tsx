"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-full bg-[#2A0B14] px-5 py-2 text-sm font-semibold text-white print:hidden">
      Print / Save as PDF
    </button>
  );
}

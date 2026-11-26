"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface CustomSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  size?: "sm" | "md";
  className?: string;
  menuClassName?: string;
  disabled?: boolean;
  ariaLabel?: string;
  align?: "left" | "right";
  direction?: "down" | "up";
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Select option",
  size = "md",
  className = "",
  menuClassName = "",
  disabled = false,
  ariaLabel,
  align = "left",
  direction = "down",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedItemRef = useRef<HTMLButtonElement | null>(null);

  const selectedOption =
    options.find((opt) => opt.value === value) ??
    options.find(
      (opt) =>
        opt.value.trim().toLowerCase() === (value || "").trim().toLowerCase()
    ) ??
    null;
  const isPlaceholder = !selectedOption || selectedOption.value === "";

  useEffect(() => {
    if (!open) return;

    function handleOutside(e: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open && selectedItemRef.current) {
      selectedItemRef.current.scrollIntoView({ block: "nearest" });
    }
  }, [open]);

  const triggerPadding =
    size === "sm"
      ? "py-2 pr-2 pl-3 text-xs"
      : "py-2.5 pr-2.5 pl-3.5 text-sm";

  return (
    <div
      ref={containerRef}
      className={`relative min-w-0 max-w-full ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || placeholder}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border bg-white text-left transition-all duration-150 outline-none ${triggerPadding} ${
          open
            ? "border-[#0F2942] shadow-sm ring-2 ring-[#0F2942]/15"
            : "border-slate-300 shadow-2xs hover:border-[#0F2942]/50"
        } ${disabled ? "cursor-not-allowed bg-slate-50 opacity-60" : "cursor-pointer"}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span
            className={`block truncate ${
              isPlaceholder
                ? "text-xs font-normal text-slate-400"
                : "font-semibold text-slate-900"
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
              {selectedOption.badge}
            </span>
          )}
        </div>

        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-all duration-200 ${
            open
              ? "rotate-180 bg-[#0F2942] text-amber-400 shadow-2xs"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <ChevronDown className="h-3.5 w-3.5 stroke-[2.5]" />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute z-50 max-w-[calc(100vw-2rem)] min-w-full overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-[0_16px_38px_-10px_rgba(15,41,66,0.26)] ring-1 ring-[#0F2942]/10 ${
            direction === "up" ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } ${align === "right" ? "right-0" : "left-0"} ${menuClassName}`}
        >
          <div className="max-h-60 space-y-0.5 overflow-y-auto overscroll-contain pr-0.5">
            {options.map((opt) => {
              const isSelected = selectedOption?.value === opt.value;
              return (
                <button
                  key={opt.value || "__empty__"}
                  ref={isSelected ? selectedItemRef : null}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                    isSelected
                      ? "bg-[#0F2942] text-white shadow-2xs"
                      : "text-slate-700 hover:bg-slate-100/90 hover:text-[#0F2942]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`block truncate ${
                          size === "sm" ? "text-xs" : "text-xs sm:text-sm"
                        } ${isSelected ? "font-bold text-white" : "font-semibold"}`}
                      >
                        {opt.label}
                      </span>
                      {opt.badge && (
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            isSelected
                              ? "bg-amber-400 text-[#0F2942]"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    {opt.description && (
                      <p
                        className={`mt-0.5 line-clamp-2 text-[11px] leading-snug ${
                          isSelected ? "text-amber-200/95" : "text-slate-500"
                        }`}
                      >
                        {opt.description}
                      </p>
                    )}
                  </div>

                  {isSelected && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-amber-400">
                      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

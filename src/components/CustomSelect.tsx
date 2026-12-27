"use client";

import { startTransition, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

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
  const [filterText, setFilterText] = useState("");
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const initialFocus = useRef<"first" | "last" | "selected" | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const scrollListRef = useRef<HTMLDivElement | null>(null);
  const selectedItemRef = useRef<HTMLButtonElement | null>(null);
  const hasScrolledOnOpenRef = useRef(false);
  const [menuStyle, setMenuStyle] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    minWidth: number;
    maxWidth: number;
    maxHeight: number;
  } | null>(null);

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

    function handleOutside(e: PointerEvent) {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" || e.key === "Tab") {
        // The popup is portalled. Tab should continue from the trigger in form order.
        if (menuRef.current?.contains(document.activeElement)) {
          triggerRef.current?.focus({ preventScroll: true });
        }
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !containerRef.current) {
      setMenuStyle(null);
      return;
    }

    let rafId = 0;

    function updatePosition() {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const viewport = window.visualViewport;
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight);
      // Reserve a 6px gap at the trigger and a 12px margin at the screen edge.
      const spaceBelow = visibleBottom - rect.bottom - 18;
      const spaceAbove = rect.top - visibleTop - 18;
      const openUp =
        (direction === "up" && spaceAbove >= 130) || (spaceBelow < 220 && spaceAbove > spaceBelow);

      const viewportMax = Math.max(180, vw - 24);
      const minWidth = Math.min(viewportMax, Math.max(rect.width, 140));
      let left: number | undefined;
      let right: number | undefined;
      let maxWidth = viewportMax;

      if (align === "right") {
        // Anchor to right edge so wider labels expand cleanly LEFTWARDS and NEVER overflow viewport!
        right = Math.max(12, Math.min(vw - rect.right, vw - minWidth - 12));
        maxWidth = Math.max(minWidth, Math.min(viewportMax, vw - right - 12));
      } else {
        left = Math.max(12, Math.min(rect.left, vw - minWidth - 12));
        maxWidth = Math.max(minWidth, Math.min(viewportMax, vw - left - 12));
      }

      const avail = openUp ? spaceAbove : spaceBelow;
      const maxHeight = Math.min(options.length > 30 ? 316 : 270, Math.max(0, avail));

      const nextStyle: {
        top?: number;
        bottom?: number;
        left?: number;
        right?: number;
        minWidth: number;
        maxWidth: number;
        maxHeight: number;
      } = {
        ...(openUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
        ...(left !== undefined ? { left } : {}),
        ...(right !== undefined ? { right } : {}),
        minWidth,
        maxWidth,
        maxHeight,
      };
      setMenuStyle((prev) => {
        if (
          prev &&
          prev.top === nextStyle.top &&
          prev.bottom === nextStyle.bottom &&
          prev.left === nextStyle.left &&
          prev.right === nextStyle.right &&
          prev.minWidth === nextStyle.minWidth &&
          prev.maxWidth === nextStyle.maxWidth &&
          prev.maxHeight === nextStyle.maxHeight
        ) {
          return prev;
        }
        return nextStyle;
      });
    }

    updatePosition();
    function scheduleUpdate() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updatePosition();
      });
    }
    function handleScroll(e: Event) {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      scheduleUpdate();
    }
    window.visualViewport?.addEventListener("resize", scheduleUpdate);
    window.visualViewport?.addEventListener("scroll", scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.visualViewport?.removeEventListener("resize", scheduleUpdate);
      window.visualViewport?.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open, align, direction, options.length]);

  useEffect(() => {
    if (!open) {
      hasScrolledOnOpenRef.current = false;
      return;
    }
    if (menuStyle && selectedItemRef.current && scrollListRef.current && !hasScrolledOnOpenRef.current) {
      hasScrolledOnOpenRef.current = true;
      const list = scrollListRef.current;
      const item = selectedItemRef.current;
      window.requestAnimationFrame(() => {
        if (item.offsetTop + item.offsetHeight > list.clientHeight) {
          list.scrollTop = Math.max(0, item.offsetTop - list.clientHeight / 2 + item.offsetHeight / 2);
        }
      });
    }
  }, [open, menuStyle]);

  const showSearch = options.length > 30;
  const visibleOptions = useMemo(() => {
    if (!open) return [];
    const q = filterText.trim().toLowerCase();
    const list = q
      ? options.filter(
          (o) =>
            o.label.toLowerCase().includes(q) ||
            (o.description || "").toLowerCase().includes(q) ||
            (o.badge || "").toLowerCase().includes(q)
        )
      : options;
    return list.length > 80 ? list.slice(0, 80) : list;
  }, [open, options, filterText]);

  function focusOption(key: string) {
    const items = scrollListRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]');
    if (!items?.length) return;
    const index = Array.from(items).findIndex(item => item === document.activeElement);
    const next = key === "Home" ? 0 : key === "End" ? items.length - 1 :
      key === "ArrowUp" ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length;
    items[next].focus({ preventScroll: true });
    items[next].scrollIntoView({ block: "nearest" });
  }

  useLayoutEffect(() => {
    if (!open || !menuStyle || !initialFocus.current) return;
    const target = initialFocus.current;
    initialFocus.current = null;
    if (target === "selected" && searchRef.current) {
      searchRef.current.focus({ preventScroll: true });
    } else if (selectedItemRef.current) {
      selectedItemRef.current.focus({ preventScroll: true });
    } else {
      focusOption(target === "last" ? "End" : "Home");
    }
  }, [open, menuStyle]);

  const triggerPadding =
    size === "sm"
      ? "py-2 pr-1.5 pl-2.5 text-xs sm:pr-2 sm:pl-3"
      : "py-2.5 pr-2 pl-3 text-xs sm:pr-2.5 sm:pl-3.5 sm:text-sm";

  return (
    <div
      ref={containerRef}
      className={`relative min-w-0 max-w-full ${className}`}
    >
      <button
        type="button"
        ref={triggerRef}
        disabled={disabled}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel || placeholder}
        aria-expanded={open}
        aria-haspopup="listbox"
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          if (open) return focusOption(e.key);
          initialFocus.current = e.key === "ArrowUp" ? "last" : "first";
          setFilterText("");
          setOpen(true);
        }}
        onClick={(e) => {
          initialFocus.current = !open && e.detail === 0 ? "selected" : null;
          setFilterText("");
          setOpen(prev => !prev);
        }}
        className={`flex w-full min-w-0 items-center justify-between gap-1.5 rounded-xl border bg-white text-left transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] sm:gap-2 ${triggerPadding} ${
          open
            ? "border-[#0F2942] shadow-sm ring-2 ring-[#0F2942]/15"
            : "border-slate-300 shadow-2xs hover:border-[#0F2942]/50"
        } ${disabled ? "cursor-not-allowed bg-slate-50 opacity-60" : "cursor-pointer"}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span
            className={`block truncate ${
              isPlaceholder
                ? "text-xs font-normal text-slate-600"
                : "font-semibold text-slate-900"
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span className="hidden shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900 sm:inline-flex">
              {selectedOption.badge}
            </span>
          )}
        </div>

        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg transition-all duration-200 sm:h-6 sm:w-6 ${
            open
              ? "rotate-180 bg-[#0F2942] text-amber-400 shadow-2xs"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <ChevronDown className="h-3.5 w-3.5 stroke-[2.5]" />
        </span>
      </button>

      {open &&
        menuStyle &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            onKeyDown={(e) => {
              if (e.target === searchRef.current) {
                if (e.key === "Enter") {
                  e.preventDefault();
                  scrollListRef.current?.querySelector<HTMLButtonElement>('[role="option"]')?.click();
                  return;
                }
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
              }
              if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
                e.preventDefault();
                focusOption(e.key);
              }
            }}
            style={{
              position: "fixed",
              top: menuStyle.top,
              bottom: menuStyle.bottom,
              left: menuStyle.left,
              right: menuStyle.right,
              minWidth: menuStyle.minWidth,
              maxWidth: menuStyle.maxWidth,
              maxHeight: menuStyle.maxHeight,
              zIndex: 9999,
            }}
            className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-[0_16px_38px_-10px_rgba(15,41,66,0.28)] ring-1 ring-[#0F2942]/10 ${menuClassName}`}
          >
            {showSearch && (
              <div className="mb-1.5 flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <input
                  ref={searchRef}
                  type="text"
                  aria-label={`Filter ${ariaLabel || placeholder}`}
                  aria-controls={listId}
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Type to filter..."
                  className="w-full bg-transparent text-xs font-semibold text-[#0F2942] outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] placeholder:text-slate-600"
                />
              </div>
            )}
            <div
              id={listId}
              role="listbox"
              aria-label={ariaLabel || placeholder}
              ref={scrollListRef}
              className="min-h-0 space-y-0.5 overflow-y-auto overscroll-contain pr-0.5"
            >
            {visibleOptions.map((opt) => {
              const isSelected = selectedOption?.value === opt.value;
              return (
                <button
                  key={opt.value || "__empty__"}
                  ref={isSelected ? selectedItemRef : null}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={isSelected}
                  onClick={() => {
                    setOpen(false);
                    triggerRef.current?.focus({ preventScroll: true });
                    startTransition(() => {
                      onChange(opt.value);
                    });
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-600 ${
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
        </div>,
          document.body
        )}
    </div>
  );
}

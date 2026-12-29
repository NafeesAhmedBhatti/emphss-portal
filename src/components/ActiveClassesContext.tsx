"use client";

import { createContext, useContext, useMemo } from "react";
import { getVisibleClassOptions } from "@/lib/constants";

const ActiveClassesContext = createContext<readonly string[]>([]);

export function ActiveClassesProvider({
  activeClasses,
  children,
}: {
  activeClasses: readonly string[];
  children: React.ReactNode;
}) {
  return (
    <ActiveClassesContext.Provider value={activeClasses}>
      {children}
    </ActiveClassesContext.Provider>
  );
}

export function useActiveClasses(): readonly string[] {
  return useContext(ActiveClassesContext);
}

/**
 * Returns the live dropdown-ready class list for the current school roster.
 * Optional future sections like 4th (Section A/B) stay hidden while empty
 * and appear automatically the moment 3rd (Section A/B) is promoted into them.
 */
export function useVisibleClassOptions(extraClasses?: readonly string[]): string[] {
  const activeClasses = useContext(ActiveClassesContext);
  return useMemo(() => {
    const merged = extraClasses?.length
      ? [...activeClasses, ...extraClasses]
      : activeClasses;
    return getVisibleClassOptions(merged);
  }, [activeClasses, extraClasses]);
}

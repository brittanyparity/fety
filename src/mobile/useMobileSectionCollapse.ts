import { useCallback, useState } from "react";

export function useMobileSectionCollapse<T extends string>() {
  const [collapsed, setCollapsed] = useState<Partial<Record<T, boolean>>>({});

  const isCollapsed = useCallback((id: T) => collapsed[id] === true, [collapsed]);

  const toggleCollapsed = useCallback((id: T) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  return { isCollapsed, toggleCollapsed };
}
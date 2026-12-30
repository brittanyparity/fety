import type { ReactNode } from "react";
import MobileSectionCollapseButton from "./MobileSectionCollapseButton";

export default function MobileInsightCollapsibleTile({
  title,
  titleId,
  className,
  expanded,
  onToggle,
  headActions,
  children,
}: {
  title: string;
  titleId: string;
  className?: string;
  expanded: boolean;
  onToggle: () => void;
  headActions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className={`fety-mobile-insight-tile${className ? ` ${className}` : ""}${expanded ? "" : " fety-mobile-insight-tile--collapsed"}`}
      aria-labelledby={titleId}
    >
      <div className="fety-mobile-insight-tile-head fety-mobile-insight-tile-head--collapsible">
        <h2 id={titleId} className="fety-mobile-insight-tile-title">
          {title}
        </h2>
        <div className="fety-mobile-section-header-actions">
          {expanded ? headActions : null}
          <MobileSectionCollapseButton expanded={expanded} onClick={onToggle} label={title} />
        </div>
      </div>
      {expanded ? children : null}
    </section>
  );
}
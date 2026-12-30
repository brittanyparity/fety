import type { ReactNode } from "react";
import MobileSectionCollapseButton from "./MobileSectionCollapseButton";

export default function MobileHomeCollapsibleCard({
  title,
  titleId,
  className,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  titleId: string;
  className: string;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section
      className={`fety-home-card fety-mobile-home-card ${className}${expanded ? "" : " fety-mobile-home-card--collapsed"}`}
      aria-labelledby={titleId}
    >
      <header className="fety-home-card-header fety-home-card-header--mobile-collapse">
        <h2 id={titleId} className="fety-home-card-title">
          {title}
        </h2>
        <MobileSectionCollapseButton expanded={expanded} onClick={onToggle} label={title} />
      </header>
      {expanded ? children : null}
    </section>
  );
}
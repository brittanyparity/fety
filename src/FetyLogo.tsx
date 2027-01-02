/** Top-left brand lockup: full wordmark on large viewports, F mark only when narrow. */
export function FetyLogo({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className={`fety-logo${inverted ? " fety-logo--inverted" : ""}`} aria-label="Fety">
      <span className="fety-logo-mark" aria-hidden>
        F
      </span>
      <span className="fety-logo-word">Fety</span>
    </div>
  );
}

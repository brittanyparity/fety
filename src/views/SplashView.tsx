import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import SyncCodeConnect, { type SyncCodeConnectResult } from "../components/SyncCodeConnect";
import SplashEtsyPanel from "../components/SplashEtsyPanel";
import { isLicenseGateEnabled, isEtsyLicenseActive } from "../lib/etsyLicense";
import { isSupabaseClientConfigured, syncSetupHelpMessage } from "../lib/cloud/supabaseEnv";
import type { EtsyLicenseRecord, UserProfile } from "../types/fety";

export type SplashPage = "general" | "etsy" | "sync" | "login";

function readInitialSplashPage(initialSyncCode: string | null): SplashPage {
  if (typeof window === "undefined") return "general";
  if (initialSyncCode?.trim()) return "sync";
  const raw = new URLSearchParams(window.location.search).get("splash")?.toLowerCase();
  if (raw === "etsy" || raw === "sync") return raw;
  return "general";
}

function writeSplashPageToUrl(page: SplashPage) {
  if (typeof window === "undefined" || page === "login") return;
  const url = new URL(window.location.href);
  if (page === "general") url.searchParams.delete("splash");
  else url.searchParams.set("splash", page);
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

const FEATURES = [
  {
    title: "Retroactive cash flow",
    body: "See what your balance actually was on any day — then project forward from bills, income, and real transactions.",
    visual: "timeline" as const,
  },
  {
    title: "Calendar-first money",
    body: "Month, week, and year views that show ending balances and scheduled money before it hits.",
    visual: "calendar" as const,
  },
  {
    title: "Insights that guide you",
    body: "Your picture and spending mix — pin charts to your dashboard when you find ones you use.",
    visual: "insights" as const,
  },
  {
    title: "Budgets that stick",
    body: "Category caps, goals, and net worth in one place so affordability is never a guess.",
    visual: "budget" as const,
  },
] as const;

function FeatureVisual({ kind }: { kind: (typeof FEATURES)[number]["visual"] }) {
  if (kind === "timeline") {
    return (
      <div className="fety-splash-viz fety-splash-viz-timeline" aria-hidden>
        <svg viewBox="0 0 280 140" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M12 98 C48 98 52 42 88 42 C124 42 128 110 164 110 C200 110 208 28 244 28 C256 28 264 36 268 48"
            stroke="var(--ink)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.2"
          />
          <path
            d="M12 98 C48 98 52 42 88 42 C124 42 128 110 164 110 C200 110 208 28 244 28"
            stroke="var(--clear-dk)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="88" cy="42" r="5" fill="var(--clear)" stroke="var(--clear-dk)" strokeWidth="1.5" />
          <circle cx="164" cy="110" r="5" fill="var(--trouble)" stroke="var(--trouble-dk)" strokeWidth="1.5" />
          <circle cx="244" cy="28" r="5" fill="var(--lime)" stroke="var(--ink)" strokeWidth="1.5" />
          <text x="78" y="28" fontSize="9" fill="var(--ink-3)" fontFamily="var(--font-mono)">Mar 12</text>
          <text x="154" y="128" fontSize="9" fill="var(--ink-3)" fontFamily="var(--font-mono)">Apr 1</text>
          <text x="228" y="16" fontSize="9" fill="var(--ink-3)" fontFamily="var(--font-mono)">Today</text>
        </svg>
      </div>
    );
  }

  if (kind === "calendar") {
    const cells = [
      0, 0, 1, 1, 1, 1, 0,
      1, 1, 1, 0, 1, 1, 1,
      1, 0, 1, 1, 1, 0, 1,
      1, 1, 0, 1, 1, 1, 0,
    ];
    return (
      <div className="fety-splash-viz fety-splash-viz-calendar" aria-hidden>
        <div className="fety-splash-viz-cal-dow">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <span key={`${d}-${i}`}>{d}</span>
          ))}
        </div>
        <div className="fety-splash-viz-cal-grid">
          {cells.map((on, i) => (
            <span
              key={i}
              className={`fety-splash-viz-cal-cell${on ? " fety-splash-viz-cal-cell--on" : ""}${i === 16 ? " fety-splash-viz-cal-cell--sel" : ""}`}
            />
          ))}
        </div>
      </div>
    );
  }

  if (kind === "insights") {
    return (
      <div className="fety-splash-viz fety-splash-viz-insights" aria-hidden>
        <div className="fety-splash-viz-insights-tabs">
          <span className="fety-splash-viz-insights-tab fety-splash-viz-insights-tab--on">Your picture</span>
          <span className="fety-splash-viz-insights-tab">Spending mix</span>
        </div>
        <svg viewBox="0 0 280 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="72" cy="58" r="36" stroke="var(--border)" strokeWidth="8" />
          <path d="M72 22 A36 36 0 0 1 108 58" stroke="var(--ink)" strokeWidth="8" strokeLinecap="round" />
          <path d="M108 58 A36 36 0 0 1 72 94" stroke="var(--clear-dk)" strokeWidth="8" strokeLinecap="round" />
          <path d="M72 94 A36 36 0 0 1 36 58" stroke="var(--lime)" strokeWidth="8" strokeLinecap="round" opacity="0.85" />
          <rect x="132" y="28" width="128" height="10" rx="5" fill="var(--surface)" stroke="var(--border)" />
          <rect x="132" y="28" width="88" height="10" rx="5" fill="var(--ink)" opacity="0.12" />
          <rect x="132" y="48" width="128" height="10" rx="5" fill="var(--surface)" stroke="var(--border)" />
          <rect x="132" y="48" width="64" height="10" rx="5" fill="var(--clear-dk)" opacity="0.35" />
          <rect x="132" y="68" width="128" height="10" rx="5" fill="var(--surface)" stroke="var(--border)" />
          <rect x="132" y="68" width="104" height="10" rx="5" fill="var(--lime)" opacity="0.4" />
        </svg>
      </div>
    );
  }

  return (
    <div className="fety-splash-viz fety-splash-viz-budget" aria-hidden>
      {[
        { label: "Groceries", pct: 62, tone: "ok" },
        { label: "Dining", pct: 88, tone: "warn" },
        { label: "Shopping", pct: 104, tone: "over" },
      ].map((row) => (
        <div key={row.label} className="fety-splash-viz-budget-row">
          <div className="fety-splash-viz-budget-meta">
            <span>{row.label}</span>
            <span>{Math.min(row.pct, 100)}%</span>
          </div>
          <div className="fety-splash-viz-budget-track">
            <div
              className={`fety-splash-viz-budget-fill fety-splash-viz-budget-fill--${row.tone}`}
              style={{ width: `${Math.min(row.pct, 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SplashView({
  onSignUp,
  onExplore,
  onLoginSuccess,
  onSyncCodeConnected,
  deviceSyncEnabled = false,
  initialSyncCode = null,
  cloudEnabled = false,
  onCloudLogin,
  onCloudSignUp,
  onCloudSignInWithGoogle,
  cloudAuthError,
  profile,
  onEtsyUnlock,
}: {
  onSignUp: () => void;
  onExplore: () => void;
  onLoginSuccess?: () => void;
  /** Called after a successful sync-code download (store applied in App). */
  onSyncCodeConnected?: (result: SyncCodeConnectResult) => void;
  deviceSyncEnabled?: boolean;
  /** From a shared invite link (`?fety_sync=`). */
  initialSyncCode?: string | null;
  cloudEnabled?: boolean;
  onCloudLogin?: (email: string, password: string) => Promise<{ error: string | null }>;
  onCloudSignUp?: (email: string, password: string) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  onCloudSignInWithGoogle?: () => Promise<{ error: string | null }>;
  cloudAuthError?: string | null;
  profile?: UserProfile;
  onEtsyUnlock?: (record: EtsyLicenseRecord) => void;
}) {
  const licenseGateEnabled = isLicenseGateEnabled();
  const etsyLicensed = profile ? isEtsyLicenseActive(profile) : false;
  const [page, setPageState] = useState<SplashPage>(() => readInitialSplashPage(initialSyncCode));
  const [setupNote, setSetupNote] = useState<string | null>(null);

  const setPage = (next: SplashPage) => {
    setPageState(next);
    writeSplashPageToUrl(next);
    if (next !== "etsy") setSetupNote(null);
  };

  const requireLicenseForSetup = (): boolean => {
    if (!licenseGateEnabled || etsyLicensed) return true;
    setSetupNote("Enter your Etsy license on the Etsy buyers page before starting setup.");
    setPage("etsy");
    return false;
  };

  const trySignUp = () => {
    if (!requireLicenseForSetup()) return;
    onSignUp();
  };

  const tryExplore = () => {
    if (!requireLicenseForSetup()) return;
    onExplore();
  };
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginNote, setLoginNote] = useState<string | null>(null);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [pastHero, setPastHero] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero || page !== "general") {
      setPastHero(page !== "general");
      return;
    }

    const update = () => {
      const bottom = hero.getBoundingClientRect().bottom;
      setPastHero(bottom <= 72);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [page]);

  useEffect(() => {
    if (!pastHero) setMenuOpen(false);
  }, [pastHero]);

  const [loginBusy, setLoginBusy] = useState(false);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginNote(null);
    if (!cloudEnabled || !onCloudLogin) {
      setLoginNote(
        "Accounts and sync are paused for now. Continue with a local setup — your data stays in this browser.",
      );
      return;
    }
    setLoginBusy(true);
    const { error } = await onCloudLogin(email, password);
    setLoginBusy(false);
    if (error) {
      setLoginNote(error);
      return;
    }
    onLoginSuccess?.();
  };

  const handleGoogleSignIn = async () => {
    setLoginNote(null);
    if (!cloudEnabled || !onCloudSignInWithGoogle) {
      setLoginNote("Google sign-in is not available in this build.");
      return;
    }
    setLoginBusy(true);
    const { error } = await onCloudSignInWithGoogle();
    setLoginBusy(false);
    if (error) setLoginNote(error);
  };

  const handleCloudSignUp = async () => {
    setLoginNote(null);
    if (!cloudEnabled || !onCloudSignUp) {
      trySignUp();
      return;
    }
    if (password.length < 8) {
      setLoginNote("Use at least 8 characters for your password.");
      return;
    }
    setLoginBusy(true);
    const { error, needsEmailConfirmation } = await onCloudSignUp(email, password);
    setLoginBusy(false);
    if (error) {
      setLoginNote(error);
      return;
    }
    if (needsEmailConfirmation) {
      setLoginNote("Check your email to confirm your account, then log in.");
      return;
    }
    trySignUp();
  };

  const handleSplashSyncSuccess = (result: SyncCodeConnectResult) => {
    if (!result.ok) return;
    setSyncNote(result.message);
    onSyncCodeConnected?.(result);
  };

  const splashSyncForm = (inputId: string, className: string) => (
    <SyncCodeConnect
      configured={deviceSyncEnabled}
      inputId={inputId}
      submitLabel="Download my planner"
      hideLabel
      className={className}
      initialCode={initialSyncCode}
      onSuccess={handleSplashSyncSuccess}
    />
  );

  const showChrome = page === "login" || page !== "general" || pastHero;

  const audienceNav = (
    <nav className="fety-splash-audience-nav" aria-label="Who is this for?">
      {(
        [
          ["general", "Home"],
          ["etsy", "Etsy buyers"],
          ["sync", "Another device"],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={`fety-splash-audience-link${page === id ? " fety-splash-audience-link--active" : ""}`}
          aria-current={page === id ? "page" : undefined}
          onClick={() => {
            setMenuOpen(false);
            setPage(id);
          }}
        >
          {label}
        </button>
      ))}
    </nav>
  );

  let navTrailing: ReactNode = null;
  if (page === "login") {
    navTrailing = (
      <button
        type="button"
        className="fety-splash-link"
        onClick={() => {
          setPage("general");
          setLoginNote(null);
          setMenuOpen(false);
        }}
      >
        Back
      </button>
    );
  } else if (showChrome) {
    navTrailing = (
      <>
        <div className="fety-splash-nav-desktop">
          <button type="button" className="fety-splash-link" onClick={() => setPage("login")}>
            Log in
          </button>
          <button type="button" className="fety-splash-btn-primary" onClick={trySignUp}>
            Sign up
          </button>
          <button type="button" className="fety-splash-link" onClick={tryExplore}>
            Explore
          </button>
        </div>
        <button
          type="button"
          className="fety-splash-hamburger"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? (
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
              <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
              <path d="M2.5 5h13M2.5 9h13M2.5 13h13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </>
    );
  }

  return (
    <div className="fety-splash">
      <header
        className={`fety-splash-nav fety-splash-nav--with-audience${showChrome ? " fety-splash-nav--solid" : " fety-splash-nav--clear"}`}
      >
        <button
          type="button"
          className="fety-splash-nav-mark fety-splash-nav-mark-btn"
          aria-label="Fety home"
          onClick={() => setPage("general")}
        >
          F
        </button>
        {showChrome ? audienceNav : null}
        <div className="fety-splash-nav-actions">{navTrailing}</div>
        {showChrome && menuOpen && (
          <>
            <button
              type="button"
              className="fety-splash-menu-backdrop"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
            />
            <nav className="fety-splash-menu" aria-label="Splash menu">
              <button
                type="button"
                className="fety-splash-menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  setPage("login");
                }}
              >
                Log in
              </button>
              <button type="button" className="fety-splash-menu-item" onClick={() => setPage("general")}>
                Home
              </button>
              <button type="button" className="fety-splash-menu-item" onClick={() => setPage("etsy")}>
                Etsy buyers
              </button>
              {deviceSyncEnabled ? (
                <button
                  type="button"
                  className="fety-splash-menu-item"
                  onClick={() => {
                    setSyncNote(null);
                    setPage("sync");
                  }}
                >
                  Another device
                </button>
              ) : null}
              <button
                type="button"
                className="fety-splash-menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  tryExplore();
                }}
              >
                Explore the platform
              </button>
              <button
                type="button"
                className="fety-splash-menu-item fety-splash-menu-item--primary"
                onClick={() => {
                  setMenuOpen(false);
                  trySignUp();
                }}
              >
                Sign up
              </button>
            </nav>
          </>
        )}
      </header>

      {page === "sync" ? (
        <section className="fety-splash-login fety-splash-page-pad" aria-label="Connect with sync code">
          <h1 className="fety-splash-login-title">Another device</h1>
          <p className="fety-splash-login-lede">
            Opened Fety on a new phone or computer? Enter your sync code or open the invite link from your other device.
            We&apos;ll download your planner — no email required.
          </p>
          {splashSyncForm("fety-splash-sync-join", "fety-splash-sync-connect")}
          {syncNote ? (
            <p className="fety-splash-login-note fety-splash-login-note--ok" role="status">
              {syncNote}
            </p>
          ) : null}
          {!deviceSyncEnabled && syncSetupHelpMessage() ? (
            <p className="fety-splash-sync-card-warn">{syncSetupHelpMessage()}</p>
          ) : null}
        </section>
      ) : page === "etsy" ? (
        <section className="fety-splash-login fety-splash-page-pad" aria-label="Etsy license">
          {profile && onEtsyUnlock ? (
            <SplashEtsyPanel
              profile={profile}
              licenseGateEnabled={licenseGateEnabled}
              onUnlock={onEtsyUnlock}
              onContinue={trySignUp}
            />
          ) : (
            <p className="fety-splash-login-lede">Loading…</p>
          )}
          <div id="fety-splash-sync" className="fety-splash-sync-card" style={{ marginTop: 28 }}>
            <p className="fety-splash-sync-card-eyebrow">Another device</p>
            <h2 className="fety-splash-sync-card-title">Enter your sync code</h2>
            <p className="fety-splash-sync-card-lede">
              Already use Fety elsewhere? Download that planner here — no account required.
            </p>
            {splashSyncForm("fety-splash-sync-etsy", "fety-splash-sync-connect")}
          </div>
          {setupNote ? (
            <p className="fety-splash-login-note" role="status">
              {setupNote}
            </p>
          ) : null}
        </section>
      ) : page === "general" ? (
        <>
          <section ref={heroRef} className="fety-splash-hero" aria-label="Fety introduction">
            <div className="fety-splash-shell fety-splash-hero-inner">
              <div className="fety-splash-hero-copy">
                <p className="fety-splash-brand">Fety</p>
                <h1 className="fety-splash-headline">Money with a memory.</h1>
                <p className="fety-splash-lede">
                  A retroactive cash-flow system that tracks what you had, what is coming, and what you can still spend.
                </p>
                <div id="fety-splash-sync" className="fety-splash-sync-card">
                  <p className="fety-splash-sync-card-eyebrow">Another device</p>
                  <h2 className="fety-splash-sync-card-title">Enter your sync code</h2>
                  <p className="fety-splash-sync-card-lede">
                    Download the planner you already use elsewhere. No email or new setup required.
                  </p>
                  {splashSyncForm("fety-splash-sync-hero", "fety-splash-sync-connect")}
                  {syncNote ? (
                    <p className="fety-splash-login-note fety-splash-login-note--ok" role="status">
                      {syncNote}
                    </p>
                  ) : null}
                  {!deviceSyncEnabled && syncSetupHelpMessage() ? (
                    <p className="fety-splash-sync-card-warn">{syncSetupHelpMessage()}</p>
                  ) : null}
                </div>
                {setupNote ? (
                  <p className="fety-splash-login-note" role="status">
                    {setupNote}
                  </p>
                ) : null}
                <div className="fety-splash-cta">
                  <button type="button" className="fety-splash-btn-primary fety-splash-btn-lg" onClick={trySignUp}>
                    Get started
                  </button>
                  <button type="button" className="fety-splash-btn-ghost fety-splash-btn-lg" onClick={tryExplore}>
                    Explore the platform
                  </button>
                  <button type="button" className="fety-splash-btn-ghost fety-splash-btn-lg" onClick={() => setPage("login")}>
                    Log in
                  </button>
                </div>
                <p className="fety-splash-explore-note">
                  Explore loads sample data on this device so you can try Insights, Calendar, and Budget without setup.
                </p>
              </div>

              <div className="fety-splash-hero-visual" aria-hidden>
                <div className="fety-splash-orbit fety-splash-orbit-a" />
                <div className="fety-splash-orbit fety-splash-orbit-b" />
                <div className="fety-splash-ledger">
                  <div className="fety-splash-ledger-row fety-splash-ledger-row--head">
                    <span>Today</span>
                    <span>Balance</span>
                  </div>
                  <div className="fety-splash-ledger-row">
                    <span>Paycheck</span>
                    <span className="fety-splash-pos">+$2,800</span>
                  </div>
                  <div className="fety-splash-ledger-row">
                    <span>Rent</span>
                    <span className="fety-splash-neg">−$2,000</span>
                  </div>
                  <div className="fety-splash-ledger-row">
                    <span>Groceries</span>
                    <span className="fety-splash-neg">−$52</span>
                  </div>
                  <div className="fety-splash-ledger-row fety-splash-ledger-row--total">
                    <span>Ending</span>
                    <span>$2,612</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="fety-splash-features-intro" id="features" aria-labelledby="fety-features-heading">
            <div className="fety-splash-shell">
              <p className="fety-label">What you get</p>
              <h2 id="fety-features-heading" className="fety-splash-features-title">
                Built for how money actually moves
              </h2>
              <p className="fety-splash-features-sub">
                Not another envelope spreadsheet — a living timeline of cash in and out.
              </p>
            </div>
          </section>

          {FEATURES.map((f, i) => (
            <section
              key={f.title}
              className={`fety-splash-feature-band${i % 2 === 1 ? " fety-splash-feature-band--alt" : ""}`}
              aria-labelledby={`fety-feature-${i}`}
            >
              <div className="fety-splash-shell fety-splash-feature-band-inner">
                <div className="fety-splash-feature-copy">
                  <h3 id={`fety-feature-${i}`}>{f.title}</h3>
                  <p>{f.body}</p>
                </div>
                <FeatureVisual kind={f.visual} />
              </div>
            </section>
          ))}

          <footer className="fety-splash-footer">
            <div className="fety-splash-shell fety-splash-footer-inner">
              <p>
                {cloudEnabled
                  ? "Create an account to sync across devices, or set up locally in this browser."
                  : "Fety keeps your books on this device until cloud sync is configured."}
              </p>
              <div className="fety-splash-footer-actions">
                <button type="button" className="fety-splash-btn-primary" onClick={trySignUp}>
                  Create your setup
                </button>
                <button type="button" className="fety-splash-btn-ghost" onClick={() => setPage("sync")}>
                  Enter sync code
                </button>
                <button type="button" className="fety-splash-btn-ghost" onClick={tryExplore}>
                  Explore with sample data
                </button>
              </div>
            </div>
          </footer>
        </>
      ) : (
        <section className="fety-splash-login" aria-label="Log in">
          <div className="fety-splash-sync-card fety-splash-sync-card--login">
            <p className="fety-splash-sync-card-eyebrow">Sync code</p>
            <h2 className="fety-splash-sync-card-title">Download your planner</h2>
            {splashSyncForm("fety-splash-sync-login", "fety-splash-sync-connect")}
          </div>
          <h1 className="fety-splash-login-title">Welcome back</h1>
          <p className="fety-splash-login-lede">
            {cloudEnabled
              ? "Sign in to load your budget on this device. Changes sync to your account."
              : "Continue with a local setup on this device, or use a sync code above."}
          </p>
          <form className="fety-splash-login-form" onSubmit={handleLoginSubmit}>
            {cloudEnabled && onCloudSignInWithGoogle ? (
              <>
                <button
                  type="button"
                  className="fety-splash-btn-google fety-splash-btn-lg"
                  style={{ width: "100%" }}
                  disabled={loginBusy}
                  onClick={() => void handleGoogleSignIn()}
                >
                  Continue with Google
                </button>
                <p className="fety-splash-login-divider" aria-hidden>
                  <span>or use email</span>
                </p>
              </>
            ) : null}
            <label className="fety-splash-field">
              <span className="fety-label">Email</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            <label className="fety-splash-field">
              <span className="fety-label">Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </label>
            {(loginNote || cloudAuthError) && (
              <p className="fety-splash-login-note" role="status">
                {loginNote ?? cloudAuthError}
              </p>
            )}
            <button
              type="submit"
              className="fety-splash-btn-primary fety-splash-btn-lg"
              style={{ width: "100%" }}
              disabled={loginBusy}
            >
              {loginBusy ? "Signing in…" : "Log in"}
            </button>
            <button
              type="button"
              className="fety-splash-btn-ghost fety-splash-btn-lg"
              style={{ width: "100%" }}
              disabled={loginBusy}
              onClick={() => (cloudEnabled && onCloudSignUp ? void handleCloudSignUp() : trySignUp())}
            >
              {cloudEnabled ? "Create account & set up" : "Set up on this device"}
            </button>
            <button type="button" className="fety-splash-btn-ghost fety-splash-btn-lg" style={{ width: "100%" }} onClick={trySignUp}>
              Set up locally (no account)
            </button>
            <button type="button" className="fety-splash-btn-ghost fety-splash-btn-lg" style={{ width: "100%" }} onClick={tryExplore}>
              Explore with sample data
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

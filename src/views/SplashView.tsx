import { useCallback, useEffect, useState, type FormEvent } from "react";
import SyncCodeConnect, { type SyncCodeConnectResult } from "../components/SyncCodeConnect";
import SplashEtsyPanel from "../components/SplashEtsyPanel";
import { BrandedSplashGeneral, type OnboardingScreen } from "./brandedSplash/BrandedSplashGeneral";
import { isLicenseGateEnabled, isEtsyLicenseActive } from "../lib/etsyLicense";
import { syncSetupHelpMessage } from "../lib/cloud/supabaseEnv";
import type { EtsyLicenseRecord, UserProfile } from "../types/fety";

export type SplashPage = "general" | "login";

function clearLegacySplashQuery() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("splash")) return;
  url.searchParams.delete("splash");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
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
  onboardingRequest = null,
  onOnboardingRequestHandled,
  initialPage = null,
  onInitialPageHandled,
  activePlannerOnDevice = false,
  onBackToDashboard,
}: {
  onSignUp: () => void;
  onExplore: () => void;
  onLoginSuccess?: () => void;
  onSyncCodeConnected?: (result: SyncCodeConnectResult) => void;
  deviceSyncEnabled?: boolean;
  initialSyncCode?: string | null;
  cloudEnabled?: boolean;
  onCloudLogin?: (email: string, password: string) => Promise<{ error: string | null }>;
  onCloudSignUp?: (email: string, password: string) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  onCloudSignInWithGoogle?: () => Promise<{ error: string | null }>;
  cloudAuthError?: string | null;
  profile?: UserProfile;
  onEtsyUnlock?: (record: EtsyLicenseRecord) => void;
  /** Opens branded splash onboarding modal (e.g. `choose` from demo bar). */
  onboardingRequest?: OnboardingScreen | null;
  onOnboardingRequestHandled?: () => void;
  initialPage?: SplashPage | null;
  onInitialPageHandled?: () => void;
  activePlannerOnDevice?: boolean;
  onBackToDashboard?: () => void;
}) {
  const licenseGateEnabled = isLicenseGateEnabled();
  const etsyLicensed = profile ? isEtsyLicenseActive(profile) : false;
  const [page, setPage] = useState<SplashPage>(() => initialPage ?? "general");
  const [setupNote, setSetupNote] = useState<string | null>(null);
  const [pendingOnboarding, setPendingOnboarding] = useState<OnboardingScreen | null>(() => {
    if (onboardingRequest) return onboardingRequest;
    if (initialSyncCode?.trim()) return "sync";
    return null;
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginNote, setLoginNote] = useState<string | null>(null);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  useEffect(() => {
    clearLegacySplashQuery();
  }, []);

  useEffect(() => {
    if (!onboardingRequest) return;
    setPage("general");
    setPendingOnboarding(onboardingRequest);
    onOnboardingRequestHandled?.();
  }, [onboardingRequest, onOnboardingRequestHandled]);

  useEffect(() => {
    if (!initialPage) return;
    setPage(initialPage);
    onInitialPageHandled?.();
  }, [initialPage, onInitialPageHandled]);

  const goHome = () => {
    clearLegacySplashQuery();
    setPage("general");
    setLoginNote(null);
    setSetupNote(null);
  };

  const requireLicenseForSetup = (): boolean => {
    if (!licenseGateEnabled || etsyLicensed) return true;
    setSetupNote("Enter your Etsy license key before starting setup.");
    setPendingOnboarding("license");
    return false;
  };

  const trySignUp = () => {
    if (!requireLicenseForSetup()) return;
    onSignUp();
  };

  const tryExplore = () => {
    onExplore();
  };

  const handlePendingOnboardingHandled = useCallback(() => {
    setPendingOnboarding(null);
  }, []);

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

  const syncConnect = (
    <>
      <SyncCodeConnect
        configured={deviceSyncEnabled}
        inputId="fety-splash-sync-branded"
        submitLabel="Download my planner"
        hideLabel
        className="fety-splash-sync-connect"
        initialCode={initialSyncCode}
        onSuccess={handleSplashSyncSuccess}
      />
      {syncNote ? (
        <p className="fety-splash-login-note fety-splash-login-note--ok" role="status">
          {syncNote}
        </p>
      ) : null}
      {!deviceSyncEnabled && syncSetupHelpMessage() ? (
        <p className="fety-splash-sync-card-warn">{syncSetupHelpMessage()}</p>
      ) : null}
    </>
  );

  const licensePanel =
    profile && onEtsyUnlock ? (
      <SplashEtsyPanel
        profile={profile}
        licenseGateEnabled={licenseGateEnabled}
        onUnlock={(record) => {
          onEtsyUnlock(record);
          setSetupNote(null);
        }}
        onContinue={trySignUp}
      />
    ) : (
      <p className="fety-splash-login-lede">Loading…</p>
    );

  if (page === "general") {
    return (
      <div className="fety-splash fety-splash--branded">
        <BrandedSplashGeneral
          onGetStarted={trySignUp}
          onExploreDemo={tryExplore}
          onLogin={() => setPage("login")}
          syncConnect={syncConnect}
          licensePanel={licensePanel}
          licenseGateNote={setupNote}
          pendingOnboarding={pendingOnboarding}
          onPendingOnboardingHandled={handlePendingOnboardingHandled}
          activePlannerOnDevice={activePlannerOnDevice}
          onBackToDashboard={onBackToDashboard}
        />
      </div>
    );
  }

  return (
    <div className="fety-splash">
      <header className="fety-splash-nav fety-splash-nav--solid">
        <button type="button" className="fety-splash-nav-wordmark" aria-label="Fety home" onClick={goHome}>
          Fety
        </button>
        <div className="fety-splash-nav-spacer" aria-hidden />
        <div className="fety-splash-nav-actions">
          <button type="button" className="fety-splash-link" onClick={goHome}>
            Back to home
          </button>
        </div>
      </header>

      <section className="fety-splash-login" aria-label="Log in">
        <div className="fety-splash-sync-card fety-splash-sync-card--login">
          <p className="fety-splash-sync-card-eyebrow">Sync code</p>
          <h2 className="fety-splash-sync-card-title">Download your planner</h2>
          {syncConnect}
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
    </div>
  );
}
export type AppVersionInfo = {
  app: string;
  build: string;
  builtAt: string;
};

export function embeddedBuildId(): string {
  return String(import.meta.env.VITE_BUILD_ID ?? "dev").trim() || "dev";
}

export function versionJsonUrl(): string {
  const base = import.meta.env.BASE_URL ?? "/";
  const normalized = base.endsWith("/") ? base : `${base}/`;
  return `${normalized}version.json`;
}

export async function fetchDeployedVersion(): Promise<AppVersionInfo | null> {
  try {
    const res = await fetch(`${versionJsonUrl()}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as AppVersionInfo;
  } catch {
    return null;
  }
}

export function deployHasNewBuild(remote: AppVersionInfo | null, localBuild = embeddedBuildId()): boolean {
  if (!remote?.build) return false;
  return remote.build !== localBuild;
}
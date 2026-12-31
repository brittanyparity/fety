import { useCallback, useEffect, useState } from "react";
import {
  deployHasNewBuild,
  embeddedBuildId,
  fetchDeployedVersion,
  type AppVersionInfo,
} from "../lib/appUpdate";

const CHECK_INTERVAL_MS = 15 * 60 * 1000;

export function useAppUpdateCheck(enabled = import.meta.env.PROD) {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<AppVersionInfo | null>(null);

  const check = useCallback(async () => {
    if (!enabled) return;
    const remote = await fetchDeployedVersion();
    setRemoteVersion(remote);
    setUpdateAvailable(deployHasNewBuild(remote));
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    void check();
    const id = window.setInterval(() => void check(), CHECK_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check, enabled]);

  return {
    updateAvailable,
    remoteVersion,
    localBuild: embeddedBuildId(),
    refreshApp: () => window.location.reload(),
    checkNow: check,
  };
}
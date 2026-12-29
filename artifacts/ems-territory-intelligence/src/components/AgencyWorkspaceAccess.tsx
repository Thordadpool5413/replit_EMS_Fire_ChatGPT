import { endWorkspace } from '../services/privateSession';
import { useEffect, useState } from "react";
import { useAuth } from "@workspace/replit-auth-web";

export function AgencyWorkspaceAccess() {
  const { user, isLoading, login, logout } = useAuth();
  const [role, setRole] = useState<"viewer" | "editor" | "denied" | "unavailable" | "loading">("loading");
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setRole("loading");
    void fetch("/api/agencies/access", { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (response.status === 403) return "denied" as const;
        if (!response.ok) return "unavailable" as const;
        const data = await response.json();
        return data.role === "viewer" || data.role === "editor" ? data.role as "viewer" | "editor" : "unavailable" as const;
      })
      .then(value => { if (!controller.signal.aborted) setRole(value); })
      .catch(() => { if (!controller.signal.aborted) setRole("unavailable"); });
    return () => controller.abort();
  }, [user]);
  return <section className="pi-surface p-3 mb-3 text-sm" aria-label="Staff workspace access">
    <details>
      <summary className="cursor-pointer font-semibold">Staff access</summary>
      <div className="mt-2 space-y-2 text-slate-700 dark:text-slate-300">
        {isLoading ? <p role="status">Checking the current staff session…</p> : !user ? <>
          <p>Use staff sign-in only when you need the private workspace.</p>
          <button type="button" className="workspace-text-button" onClick={login}>Staff sign in</button>
        </> : <>
          <p role="status">{role === "editor" ? "Editor · read and save" : role === "viewer" ? "Viewer · read only" : role === "denied" ? "This account has no workspace access" : role === "loading" ? "Checking access…" : "Workspace access could not be verified"}</p>
          <button type="button" className="workspace-text-button" onClick={() => { endWorkspace(true); logout(); }}>Sign out</button>
          {(role === "editor" || role === "viewer") && <p className="text-xs">Private drafts stay in this tab until the server confirms them.</p>}
        </>}
      </div>
    </details>
  </section>;
}

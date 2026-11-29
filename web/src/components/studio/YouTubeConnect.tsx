"use client";
// YouTube connect, Unlisted upload and real statistics. Everything here is hidden behind IZWI_FLAG_YOUTUBE: the status
// call answers { enabled: false } and the Publish tab keeps showing "Planned".
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";

type Status = { enabled: boolean; connected: boolean; channelTitle: string | null; canManage?: boolean };
type Stats = { viewCount: number | null; likeCount: number | null; commentCount: number | null; privacyStatus: string | null; fetchedAt: number };

function useYouTube() {
  const [status, setStatus] = useState<Status | null>(null);
  const load = useCallback(() => { void api<Status>("/api/youtube").then(setStatus).catch(() => setStatus({ enabled: false, connected: false, channelTitle: null })); }, []);
  useEffect(load, [load]);
  return { status, reload: load };
}

const hhmm = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const num = (n: number | null) => (n === null ? "hidden" : String(n));

/** Replaces the YouTube row in "Posting directly". */
export function YouTubeDestination() {
  const pathname = usePathname() ?? "/app";
  const { status, reload } = useYouTube();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!status?.enabled) return <li className="st-row"><b>YouTube</b><span className="pill s-planned">Planned</span></li>;
  const disconnect = async () => {
    setBusy(true); setError("");
    try { await api("/api/youtube", { method: "DELETE" }); reload(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <li className="st-row">
      <b>YouTube</b>
      {status.connected ? (
        <>
          <span className="st-meta">Connected: {status.channelTitle}</span>
          {status.canManage && <button type="button" className="btn btn-sm btn-quiet" disabled={busy} onClick={() => void disconnect()}>Disconnect</button>}
        </>
      ) : status.canManage ? (
        <a className="btn btn-sm" href={`/api/youtube/connect?return=${encodeURIComponent(pathname)}`}>Connect YouTube</a>
      ) : <span className="st-meta">An owner or admin can connect a channel.</span>}
      {error && <span className="st-err" role="alert">{error}</span>}
    </li>
  );
}

function StatsCard({ outputId }: { outputId: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    setBusy(true); setError("");
    try { setStats(await api<Stats>(`/api/youtube/stats?outputId=${encodeURIComponent(outputId)}`)); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }, [outputId]);
  useEffect(() => {
    let live = true;
    void api<Stats>(`/api/youtube/stats?outputId=${encodeURIComponent(outputId)}`).then((r) => { if (live) setStats(r); }).catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [outputId]);
  return (
    <div className="st-summary" aria-live="polite">
      {stats ? <p><b>Views {num(stats.viewCount)} · Likes {num(stats.likeCount)} · Comments {num(stats.commentCount)}</b>, from YouTube at {hhmm(stats.fetchedAt)}</p> : !error && <p className="fine">Loading from YouTube…</p>}
      {error && <p className="st-err" role="alert">{error}</p>}
      <div className="st-row">
        <button type="button" className="btn btn-sm btn-quiet" disabled={busy} onClick={() => void refresh()}>Refresh</button>
        <span className="fine">Retention and revenue analytics: planned</span>
      </div>
    </div>
  );
}

/** Upload button and confirm step for one ready output, or the link and stats once it is on YouTube. */
export function YouTubeUpload({ outputId, fileName, posted, refresh }: { outputId: string; fileName: string; posted: { platform: string | null; url: string | null } | null; refresh: () => void | Promise<void> }) {
  const { status } = useYouTube();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!status?.enabled) return null;
  const onYouTube = posted?.platform === "youtube" && !!posted.url;
  if (onYouTube) {
    return (
      <div>
        <p className="st-ok">On YouTube as Unlisted · <a className="link" href={posted.url ?? "#"} target="_blank" rel="noreferrer">{posted.url}</a></p>
        <StatsCard outputId={outputId} />
      </div>
    );
  }
  if (posted || !status.connected || !status.canManage) {
    return !posted && !status.connected ? <p className="fine">Connect YouTube under Posting directly to upload this render.</p> : null;
  }
  const upload = async () => {
    setBusy(true); setError("");
    try { await api("/api/youtube/upload", { method: "POST", body: { outputId, confirm: true } }); setConfirming(false); await refresh(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <div>
      {confirming ? (
        <div className="st-summary" role="group" aria-label="Confirm YouTube upload">
          <p>Upload <b>{fileName}</b> to <b>{status.channelTitle}</b> as <b>Unlisted</b>? Anyone with the link can watch it. It stays Unlisted until you change it on YouTube.</p>
          <div className="st-row">
            <button type="button" className="btn btn-sm btn-gold" disabled={busy} onClick={() => void upload()}>Yes, upload</button>
            <button type="button" className="btn btn-sm btn-quiet" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
          </div>
          {busy && <p className="fine" role="status">Uploading to YouTube. Keep this page open.</p>}
        </div>
      ) : (
        <div className="st-row"><button type="button" className="btn btn-sm" onClick={() => { setError(""); setConfirming(true); }}>Upload to YouTube (Unlisted)</button></div>
      )}
      {error && <p className="st-err" role="alert">{error}</p>}
    </div>
  );
}

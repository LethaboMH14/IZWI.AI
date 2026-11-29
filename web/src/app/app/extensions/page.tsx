"use client";

import { useState } from "react";
import { connectors } from "@/lib/platform";
import { useLive } from "@/lib/useLive";
import { judge, type Provider, type System } from "./status";
import "../../settings.css";
import "./extensions.css";

const groups = [...new Set(connectors.map((c) => c.group))];

const ENDPOINTS: [string, string, string][] = [
  ["GET", "/api/workspace", "Workspace name, your role, preferences, glossary and usage"],
  ["PATCH", "/api/workspace", "Change workspace preferences"],
  ["POST", "/api/workspace", "Create the first workspace (onboarding)"],
  ["GET", "/api/projects", "List projects"],
  ["POST", "/api/projects", "Create a project"],
  ["GET", "/api/projects/:id", "Everything about one project"],
  ["PATCH", "/api/projects/:id", "Rename or change a project"],
  ["DELETE", "/api/projects/:id", "Delete a project (owner or admin)"],
  ["POST", "/api/projects/:id/run", "Start a job: transcribe, suggest clips, translate, package"],
  ["POST", "/api/projects/:id/clips", "Add a clip by hand"],
  ["POST", "/api/projects/:id/people", "Add a person who appears in the recording"],
  ["POST", "/api/projects/:id/consent", "Make a consent link to share"],
  ["POST", "/api/projects/:id/declare", "Record the creator declaration"],
  ["POST", "/api/projects/:id/links", "Make a review link"],
  ["POST", "/api/projects/:id/comments", "Add a comment, optionally at a time"],
  ["POST", "/api/projects/:id/outputs", "Ask for a render (blocked until consent allows)"],
  ["POST", "/api/projects/:id/listings", "Publish a licence listing for a ready render"],
  ["PATCH", "/api/items/clip/:id", "Edit or keep or drop a clip"],
  ["PATCH", "/api/items/line/:id", "Edit or approve a caption line"],
  ["PATCH", "/api/items/track/:id", "Approve every line of a caption track"],
  ["PATCH", "/api/items/output/:id", "Mark a render as posted"],
  ["DELETE", "/api/items/output/:id", "Remove a render that is not ready"],
  ["PATCH", "/api/items/listing/:id", "Switch a listing on or off"],
  ["PATCH", "/api/items/enquiry/:id", "Update a licence enquiry"],
  ["PATCH", "/api/items/comment/:id", "Resolve a comment"],
  ["PATCH", "/api/items/job/:id", "Cancel or retry a job"],
  ["DELETE", "/api/items/person/:id", "Remove a person"],
  ["DELETE", "/api/items/link/:id", "Revoke a review link"],
  ["POST", "/api/glossary", "Teach IZWI a spelling or fix a mishearing"],
  ["GET", "/api/plan", "Which planner is active"],
  ["POST", "/api/plan", "Plan steps from a sentence"],
  ["POST", "/api/plan/:id", "Approve or dismiss a plan"],
  ["GET", "/api/providers", "Your AI keys (never the key itself)"],
  ["POST", "/api/providers", "Add an AI key and test it"],
  ["POST", "/api/providers/:id", "Test a provider again"],
  ["DELETE", "/api/providers/:id", "Remove a provider"],
  ["GET", "/api/system", "Worker, tools, queue, storage and usage"],
  ["GET", "/api/team", "Members and pending invites"],
  ["POST", "/api/team", "Invite someone"],
  ["GET", "/api/media/:assetId", "Stream media (supports Range; add ?download to save)"],
  ["ANY", "/api/upload", "Resumable uploads (tus protocol)"],
  ["GET", "/api/public/review/:token", "Guest review room"],
  ["GET", "/api/public/consent/:token", "Guest consent page"],
  ["GET", "/api/public/listing/:slug", "Public licence listing"],
];

export default function Extensions() {
  const [pick, setPick] = useState("All");
  const sys = useLive<System>("/api/system", { slowMs: 8000 });
  const prov = useLive<Provider[]>("/api/providers", { slowMs: 30_000 });
  const rows = connectors.filter((c) => pick === "All" || c.group === pick);

  return (
    <div className="st-page extensions-page">
      <header>
        <h1>Everything plugs <em>in.</em></h1>
        <p className="lede">IZWI is the workspace and the rules. The heavy lifting comes from open-source parts, each behind a small adapter so one can be swapped without touching the rest. A part says “Working now” only when this server can show it is.</p>
      </header>

      <div className="chips" role="tablist" aria-label="Filter by job">
        {["All", ...groups].map((g) => <button key={g} role="tab" aria-selected={pick === g} className={pick === g ? "on" : ""} onClick={() => setPick(g)}>{g}</button>)}
      </div>

      <section className="st-sec" aria-label="Parts">
        {(sys.error && !sys.data) && <p className="st-note bad" role="alert">Could not read the live system status, so parts that depend on it show as unverified. {sys.error.message}</p>}
        {(sys.error && sys.data) && <p className="st-note bad" role="status">System status refresh failed. Status dependent rows use the last response. {sys.error.message} <button className="btn btn-quiet" type="button" onClick={() => void sys.refresh()}>Try again</button></p>}
        {(prov.error && !prov.data) && <p className="st-note bad" role="alert">Could not check configured providers; provider rows remain unverified. {prov.error.message} <button className="btn btn-quiet" type="button" onClick={() => void prov.refresh()}>Try again</button></p>}
        {(prov.error && prov.data) && <p className="st-note bad" role="status">Provider status refresh failed. Provider rows use the last response. {prov.error.message} <button className="btn btn-quiet" type="button" onClick={() => void prov.refresh()}>Try again</button></p>}
        {(sys.loading || prov.loading) && <p className="extensions-checking" role="status">Checking local worker and provider status…</p>}
        <div className="st-tablewrap">
          <table className="st-ext" style={{ marginTop: 0 }}>
            <thead><tr><th>Job</th><th>Part</th><th>Licence</th><th>Status</th></tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={4} className="extensions-empty">No parts in this group yet.</td></tr> : rows.map((c) => {
                const v = judge(c, sys.data, prov.data);
                return (
                  <tr key={c.name}>
                    <td>{c.group}</td>
                    <th scope="row">{c.name}<span>{c.does}</span></th>
                    <td className="mono">{c.licence}</td>
                    <td><span className={`pill ${v.cls}`}>{v.text}</span>{v.why && <small>{v.why}</small>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="fine">“Build next” is a proposed order, not a decision. AGPL and GPL parts would run as separate services so their licence terms stay with them. Check each licence before you rely on it.</p>
      </section>

      <section className="st-sec" aria-labelledby="api-h">
        <header>
          <div>
            <h2 id="api-h">The API</h2>
            <p>Every call needs a signed-in session (a cookie), except the public guest pages. Errors come back as <code>{`{ "error": "…" }`}</code> with a status code.</p>
          </div>
        </header>
        <p className="st-live" role="status">
          <code>GET /api/system</code>
          {sys.data ? <span>answered just now: worker {sys.data.worker.online ? "online" : "offline"}, {Object.values(sys.data.queue).reduce((a, b) => a + b, 0)} jobs on record.</span> : sys.error ? <span>did not answer: {sys.error.message}</span> : <span>checking…</span>}
        </p>
        <ul className="st-endpoints">
          {ENDPOINTS.map(([m, p, d]) => <li key={m + p}><b>{m}</b><code>{p}</code><span>{d}</span></li>)}
        </ul>
      </section>
    </div>
  );
}

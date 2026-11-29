"use client";
// Protect: the creator's declaration and each person's consent. A render is held until both are in place.
import { useRef, useState } from "react";
import { renderSVG } from "uqr";
import { clock, ago, media } from "@/lib/format";
import { CONSENT_SCOPES, consentScope, type ConsentScopeId } from "@/lib/consent-scope";
import type { TabProps } from "./types";
import { Err, Pill, ShareLink, dateOf, useAct } from "./parts";
import "@/app/consent-qr.css";
import "./protect-tab.css";

const STATEMENT =
  "I made this recording or have permission to use everything in it, including music, footage and voices. This is my statement; IZWI does not verify ownership.";

const SCOPES = Object.entries(CONSENT_SCOPES) as [ConsentScopeId, (typeof CONSENT_SCOPES)[ConsentScopeId]][];

/** "1:05-2:30, 10:00-11:00" or with en dashes. Returns null when something cannot be read. */
function parseRanges(s: string): { startMs: number; endMs: number }[] | null {
  const out: { startMs: number; endMs: number }[] = [];
  const t = (x: string) => {
    const p = x.trim().split(":").map(Number);
    if (p.length < 2 || p.length > 3 || p.some((n) => !Number.isFinite(n) || n < 0)) return null;
    return p.reduce((a, n) => a * 60 + n, 0) * 1000;
  };
  for (const part of s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)) {
    const [a, b, ...rest] = part.split(/\s*[-–—]\s*/);
    if (!a || !b || rest.length) return null;
    const startMs = t(a), endMs = t(b);
    if (startMs === null || endMs === null || endMs <= startMs) return null;
    out.push({ startMs, endMs });
  }
  return out;
}

/** A scannable copy of a consent link. The URL is only known right after it is created, so this takes the URL itself. */
function ConsentQr({ url, name }: { url: string; name: string }) {
  const [shown, setShown] = useState(true);
  const svg = renderSVG(url, { ecc: "M", border: 0, blackColor: "#211e1a", whiteColor: "#faf8f4" });
  return (
    <div className="cq">
      {shown && <div className="cq-code" role="img" aria-label={`QR code for the consent link for ${name}`} dangerouslySetInnerHTML={{ __html: svg }} />}
      <div className="cq-side">
        {shown && <p>Ask {name} to scan this with their phone camera.</p>}
        <code>{url}</code>
        <div className="st-row">
          <button type="button" className="btn btn-sm btn-quiet" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? "Hide QR" : "Show QR"}</button>
        </div>
      </div>
    </div>
  );
}

function PersonCard({ person, projectId, links, act, busy }: { person: TabProps["state"]["people"][number]; projectId: string; links: TabProps["state"]["links"]; act: ReturnType<typeof useAct>["act"]; busy: string | null }) {
  const [scope, setScope] = useState<ConsentScopeId>("appearance");
  const [share, setShare] = useState<{ url: string; message: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [renew, setRenew] = useState(false);
  const c = person.consent;
  const status = c?.status ?? "not asked";
  const ask = async () => {
    const r = await act<{ url: string; message: string }>("ask" + person.id, "POST", `/api/projects/${projectId}/consent`, { personId: person.id, scope });
    if (r?.url) setShare({ url: r.url, message: r.message });
  };
  // The server keeps only a hash of each link, so a link made before this page loaded cannot be shown again.
  // The way forward is a new link, which revokes the old one first.
  const oldLink = c && c.status === "requested" ? links.find((l) => l.purpose === "consent" && l.target_id === c.id) : undefined;
  const renewLink = async () => {
    if (!c) return;
    if (oldLink) {
      const gone = await act("rv" + person.id, "DELETE", `/api/items/link/${oldLink.id}`);
      if (!gone) return;
    }
    const r = await act<{ url: string; message: string }>("ask" + person.id, "POST", `/api/projects/${projectId}/consent`, { personId: person.id, scope: c.scope });
    if (r?.url) { setShare({ url: r.url, message: r.message }); setRenew(false); }
  };
  return (
    <li id={`pr-person-${person.id}`} className="st-item pr-person" style={{ ["--sc" as string]: status === "granted" ? "var(--moss)" : status === "not asked" ? "var(--line)" : "var(--clay)" }}>
      <div className="st-head">
        <b>{person.name}</b>
        <Pill status={status} />
      </div>
      <p>
        {person.role}. {person.wholeRecording ? "In the whole recording." : person.ranges.length ? `Appears at ${person.ranges.map((r) => `${clock(r.startMs)}-${clock(r.endMs)}`).join(", ")}.` : "No time ranges set."}
      </p>
      {c && (
        <p>
          {status === "requested" && `Asked ${ago(c.requested_at)} for: ${consentScope(c.scope).label}. No answer yet.`}
          {status === "granted" && <>Recorded permission: {consentScope(c.scope).label}. Granted{c.responded_name ? ` by ${c.responded_name}` : ""}{c.responded_at ? ` on ${dateOf(c.responded_at)}` : ""}.</>}
          {status === "declined" && `Declined${c.responded_name ? ` by ${c.responded_name}` : ""}${c.responded_at ? ` on ${dateOf(c.responded_at)}` : ""}.`}
          {status === "revoked" && `Withdrawn${c.responded_name ? ` by ${c.responded_name}` : ""}${c.responded_at ? ` on ${dateOf(c.responded_at)}` : ""}.`}
        </p>
      )}
      <div className="st-row">
        <label className="st-scope-field" htmlFor={`sc-${person.id}`}><span>Scope for a new request</span>
          <select id={`sc-${person.id}`} value={scope} onChange={(e) => setScope(e.target.value as ConsentScopeId)}>
            {SCOPES.map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-sm btn-gold" disabled={busy === "ask" + person.id} onClick={ask}>{c ? "Ask again" : "Ask for consent"}</button>
        {!confirm ? (
          <button type="button" className="btn btn-sm btn-quiet" onClick={() => setConfirm(true)}>Remove</button>
        ) : (
          <>
            <button type="button" className="btn btn-sm btn-danger" disabled={busy === "rm" + person.id} onClick={() => act("rm" + person.id, "DELETE", `/api/items/person/${person.id}`)}>Yes, remove {person.name}</button>
            <button type="button" className="btn btn-sm btn-quiet" onClick={() => setConfirm(false)}>Keep</button>
          </>
        )}
      </div>
      {confirm && <p className="fine">Removing a person also removes their consent record. Renders that were held for them are released if nothing else holds them.</p>}
      {share && <ShareLink url={share.url} message={share.message} onDone={() => setShare(null)} note="This consent link works for 30 days. It is shown once and can't be shown again." />}
      {share && <ConsentQr url={share.url} name={person.name} />}
      {!share && c && c.status === "requested" && (
        <div className="cq-renew">
          <p className="fine">This link cannot be shown again. Make a new link if {person.name} has not got it.</p>
          {!renew ? (
            <div className="st-row"><button type="button" className="btn btn-sm btn-quiet" onClick={() => setRenew(true)}>Make a new link</button></div>
          ) : (
            <>
              <p className="fine">The old link will stop working. {person.name} will need the new one.</p>
              <div className="st-row">
                <button type="button" className="btn btn-sm btn-gold" disabled={busy === "rv" + person.id || busy === "ask" + person.id} onClick={renewLink}>Yes, make a new link</button>
                <button type="button" className="btn btn-sm btn-quiet" onClick={() => setRenew(false)}>Keep the old link</button>
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export function ProtectTab({ state, refresh }: TabProps) {
  const { act, busy, error } = useAct(refresh);
  const pid = state.project.id;
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [whole, setWhole] = useState(true);
  const [ranges, setRanges] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);
  const sourcePlayer = useRef<HTMLVideoElement | HTMLAudioElement>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    let rs: { startMs: number; endMs: number }[] = [];
    if (!whole) {
      const p = parseRanges(ranges);
      if (!p || p.length === 0) { setFormErr("Enter time ranges like 01:05-02:30, separated by commas."); return; }
      rs = p;
    }
    const r = await act("add", "POST", `/api/projects/${pid}/people`, { name: name.trim(), role: role.trim(), wholeRecording: whole, ranges: rs });
    if (r) { setName(""); setRole(""); setRanges(""); setWhole(true); }
  };

  const clips = state.clips.filter((c) => c.status !== "dropped");
  const heldClips = clips.filter((c) => !c.gate.ok);
  const clearClips = clips.length - heldClips.length;
  const requestedPeople = state.people.filter((p) => p.consent?.status === "requested").length;
  const grantedPeople = state.people.filter((p) => p.consent?.status === "granted").length;
  const playFrom = (startMs: number) => {
    const player = sourcePlayer.current;
    if (!player) return;
    player.currentTime = startMs / 1000;
    void player.play().catch(() => {});
  };

  return (
    <div className="st pr-tab">
      <section className={`pr-overview${heldClips.length ? " has-held" : " is-clear"}`} aria-labelledby="pr-overview-title" aria-live="polite">
        <div className="pr-overview-copy">
          <span className="pr-kicker">Rights check</span>
          <h2 id="pr-overview-title">{heldClips.length ? `${heldClips.length} ${heldClips.length === 1 ? "clip needs" : "clips need"} attention` : "Recording rights"}</h2>
          <p>{heldClips.length ? "Resolve the items below before rendering those stretches." : clips.length ? "Every clip shown has the required declaration and consent records." : "Add the people involved and record your declaration before preparing a render."}</p>
        </div>
        <div className="pr-counts" aria-label="Rights status counts">
          <span><b>{clearClips}</b> clear</span><span><b>{heldClips.length}</b> held</span><span><b>{grantedPeople}</b> consented</span>{requestedPeople > 0 && <span><b>{requestedPeople}</b> awaiting reply</span>}
        </div>
      </section>

      <section className="st-card" aria-labelledby="pr-decl">
        <div className="pr-section-heading"><h2 id="pr-decl">Your declaration</h2><span className={`pr-declaration-status${state.declaration ? " is-recorded" : ""}`}>{state.declaration ? "Recorded" : "Not recorded"}</span></div>
        {state.declaration ? (
          <>
            <p>{state.declaration.statement}</p>
            <p className="st-declaration-meta">Recorded {dateOf(state.declaration.created_at)}</p>
          </>
        ) : (
          <>
            <p>{STATEMENT}</p>
            <p className="st-declaration-meta">Not recorded yet</p>
            <p className="fine">Renders stay held until you record this.</p>
            <div className="st-row">
              <button type="button" className="btn" disabled={busy === "decl"} onClick={() => act("decl", "POST", `/api/projects/${pid}/declare`)}>Record my declaration</button>
            </div>
          </>
        )}
      </section>

      {state.source && <section className="st-card pr-source" aria-labelledby="pr-source-title">
        <div className="pr-section-heading"><div><h2 id="pr-source-title">Recording reference</h2><p className="fine">Use the clip controls below to play the original stretch under review.</p></div><span className="pr-file-name">{state.source.filename}</span></div>
        {state.source.mime.startsWith("video/") ? <video ref={(node) => { sourcePlayer.current = node; }} controls preload="metadata" playsInline src={media(state.source.id)} aria-label={`Source video: ${state.source.filename}`} /> : state.source.mime.startsWith("audio/") ? <audio ref={(node) => { sourcePlayer.current = node; }} controls preload="metadata" src={media(state.source.id)} aria-label={`Source audio: ${state.source.filename}`} /> : <p className="st-empty">This file type cannot be previewed here. Clip timecodes still identify the recorded stretches.</p>}
      </section>}

      <section className="st-card" aria-labelledby="pr-people">
        <h2 id="pr-people">People in this recording</h2>
        {state.people.length === 0 ? (
          <div className="st-empty"><b>No one added yet</b><p>If anyone other than you speaks or appears, add them and ask for their consent. Renders of the stretches they are in are held until they say yes.</p></div>
        ) : (
          <ul className="st-list">{state.people.map((p) => <PersonCard key={p.id} person={p} projectId={pid} links={state.links} act={act} busy={busy} />)}</ul>
        )}
        <form onSubmit={add} className="st-card soft" aria-label="Add a person">
          <h3>Add a person</h3>
          <div className="st-two">
            <label className="field"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="off" style={{ height: 48, fontSize: "1rem" }} /></label>
            <label className="field"><span>Role</span><input value={role} onChange={(e) => setRole(e.target.value)} maxLength={60} required placeholder="Guest, host, musician" autoComplete="off" style={{ height: 48, fontSize: "1rem" }} /></label>
          </div>
          <label className="st-check"><input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} /> In the whole recording</label>
          {!whole && (
            <label className="field">
              <span>Time ranges</span>
              <input value={ranges} onChange={(e) => setRanges(e.target.value)} placeholder="01:05-02:30, 10:00-11:20" style={{ height: 48, fontSize: "1rem" }} />
              <small>Minutes and seconds, mm:ss-mm:ss. Separate several ranges with commas.</small>
            </label>
          )}
          {formErr && <p className="st-err" role="alert">{formErr}</p>}
          <div className="st-row"><button type="submit" className="btn" disabled={busy === "add" || !name.trim() || !role.trim()}>Add person</button></div>
        </form>
        <Err error={error} />
      </section>

      <section className="st-card" aria-labelledby="pr-held">
        <div className="pr-section-heading"><div><h2 id="pr-held">Clip rights check</h2><p className="fine">Consent applies only to the stretches where each person appears.</p></div><span className={`pr-total${heldClips.length ? " is-held" : ""}`}>{clips.length} {clips.length === 1 ? "clip" : "clips"}</span></div>
        {clips.length === 0 ? (
          <div className="st-empty"><b>No clips to check yet</b><p>Kept clips will appear here with their time range and the specific declaration or consent still needed.</p></div>
        ) : (
          <ul className="st-list">
            {clips.map((c) => {
              const g = c.gate;
              return (
                <li key={c.id} className={`st-item pr-clip${g.ok ? " is-clear" : " is-held"}`}>
                  <div className="pr-clip-main"><div className="st-head"><b>{c.title}</b><Pill status={g.ok ? "granted" : "blocked"} /></div>
                    <span className="mono pr-time">{clock(c.startMs)} – {clock(c.endMs)}</span>
                    {g.ok ? <p>Declaration recorded and required consent is granted for this stretch.</p> : <ul className="pr-blockers" aria-label={`What is blocking ${c.title}`}>
                      {!g.declaration && <li><span>Creator declaration missing</span><button type="button" className="pr-action" onClick={() => document.getElementById("pr-decl")?.scrollIntoView({ behavior: "smooth", block: "center" })}>Go to declaration</button></li>}
                      {g.waiting.map((w) => <li key={w.personId}><span>{w.name}: {w.status === "not asked" ? "consent not requested" : w.status === "requested" ? "waiting for a reply" : w.status === "declined" ? "consent declined" : w.status === "revoked" ? "consent withdrawn" : `consent status: ${w.status}`}</span><a className="pr-action" href={`#pr-person-${w.personId}`}>Review {w.name}</a></li>)}
                    </ul>}
                  </div>
                  {state.source && <button type="button" className="btn btn-sm btn-quiet pr-play" onClick={() => playFrom(c.startMs)}>Play this stretch <span aria-hidden="true">↗</span></button>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

"use client";
// Earn: licensing enquiries. No money moves through IZWI yet.
import { useState } from "react";
import Link from "next/link";
import type { TabProps } from "./types";
import { Err, Pill, ShareLink, dateOf, useAct } from "./parts";
import { isEnquiryEmail } from "./earn-contact";
import "./earn-tab.css";

type Listing = TabProps["state"]["listings"][number];
type Enquiry = { id: string; name: string; contact: string; organisation: string | null; intended_use: string; status: string; created_at: number };

function ListingCard({ l, clipTitle, refresh }: { l: Listing; clipTitle: string } & Pick<TabProps, "refresh">) {
  const { act, busy, error } = useAct(refresh);
  const [copied, setCopied] = useState(false);
  const enquiries = l.enquiries as Enquiry[];
  const copy = async () => {
    try { await navigator.clipboard.writeText(l.url); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <li className="st-item" style={{ ["--sc" as string]: l.enabled ? "var(--moss)" : "var(--line)" }}>
      <div className="st-head"><b>{l.title}</b><span className={`pill ${l.enabled ? "s-done" : "s-off"}`}>{l.enabled ? "Open to enquiries" : "Switched off"}</span></div>
      <p>Clip: {clipTitle}. {l.terms ? `Terms: ${l.terms}` : "No terms written."}</p>
      <div className="st-row">
        <a className="link earn-public-link" href={l.url} target="_blank" rel="noreferrer"><span className="earn-public-dot" />Public enquiry page</a>
        <button type="button" className="btn btn-sm btn-quiet" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
        <a className="btn btn-sm btn-gold" href={`https://wa.me/?text=${encodeURIComponent(`${l.title}: ${l.url}`)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
      </div>
      <p className="earn-share-url">{l.url}</p>
      <label className="st-check"><input type="checkbox" checked={l.enabled} disabled={busy === "en"} onChange={(e) => act("en", "PATCH", `/api/items/listing/${l.id}`, { enabled: e.target.checked })} /> Accept enquiries</label>
      <Err error={error} />
      <h3>Enquiries</h3>
      {enquiries.length === 0 ? (
        <p className="fine">No enquiries yet.</p>
      ) : (
        <ul className="st-list">
          {enquiries.map((q) => (
            <li key={q.id} className="st-card soft">
              <div className="st-head"><b>{q.name}</b><Pill status={q.status} /></div>
              <p className="st-meta">{q.contact}{q.organisation ? ` · ${q.organisation}` : ""} · {dateOf(q.created_at)}</p>
              <p style={{ color: "var(--ink)", fontSize: "0.95rem" }}>{q.intended_use}</p>
              <div className="st-row">
                {isEnquiryEmail(q.contact) && <a className="btn btn-sm btn-gold" href={`mailto:${encodeURIComponent(q.contact)}?subject=${encodeURIComponent(`Re: ${l.title} licensing enquiry`)}&body=${encodeURIComponent(`Hi ${q.name},\n\nThanks for asking about ${l.title}.\n\nI would like to discuss your intended use:\n${q.intended_use}\n\n${l.terms ? `Listing terms: ${l.terms}\n\n` : "Please share the use, territory and duration you have in mind.\n\n"}Regards`)}`}>Reply by email</a>}
                <label className="st-meta" htmlFor={`qs-${q.id}`}>Status</label>
                <select id={`qs-${q.id}`} value={q.status} disabled={busy === "q" + q.id} onChange={(e) => act("q" + q.id, "PATCH", `/api/items/enquiry/${q.id}`, { status: e.target.value })}>
                  <option value="new">New</option><option value="replied">Replied</option><option value="closed">Closed</option>
                </select>
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function ListForm({ clip, projectId, refresh }: { clip: TabProps["state"]["clips"][number]; projectId: string } & Pick<TabProps, "refresh">) {
  const { act, busy, error } = useAct(refresh);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(clip.title);
  const [terms, setTerms] = useState("");
  const [made, setMade] = useState<{ url: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await act<{ url: string }>("list", "POST", `/api/projects/${projectId}/listings`, { clipId: clip.id, title: title.trim(), terms: terms.trim() });
    if (r?.url) { setMade({ url: r.url }); setOpen(false); }
  };
  return (
    <li className="st-item">
      <div className="st-head"><b>{clip.title}</b>{!open && <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>List this clip</button>}</div>
      {open && (
        <form onSubmit={submit} className="st-card soft">
          <label className="field"><span>Title buyers see</span><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required style={{ height: 48, fontSize: "1rem" }} /></label>
          <label className="field"><span>Terms</span><textarea value={terms} onChange={(e) => setTerms(e.target.value)} maxLength={1000} rows={3} placeholder="For example: broadcast use, 12 months, price on request." /></label>
          <div className="st-row">
            <button type="submit" className="btn" disabled={busy === "list" || !title.trim()}>Create listing</button>
            <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
      <Err error={error} />
      {made && <ShareLink url={made.url} message={`${title}: ${made.url}`} onDone={() => setMade(null)} note="This is your public listing page. It also stays in the list below." />}
    </li>
  );
}

export function EarnTab({ state, refresh }: TabProps) {
  const ready = new Set(state.outputs.filter((o) => o.status === "ready").map((o) => o.clipId));
  const candidates = state.clips.filter((c) => c.status === "kept" && ready.has(c.id));
  const listed = new Set(state.listings.map((l) => l.clipId));
  const openListings = state.listings.filter((l) => l.enabled).length;
  const enquiryCount = state.listings.reduce((sum, listing) => sum + (listing.enquiries as Enquiry[]).length, 0);

  return (
    <div className="st earn-tab">
      <section className="st-card soft" aria-labelledby="er-what">
        <div className="earn-intro-row"><div><p className="earn-overline">Earn · licensing</p><h2 id="er-what">Turn a finished clip into an enquiry</h2></div><span className="earn-count">{openListings} open · {enquiryCount} enquiries</span></div>
        <p>Publish a public listing page with your clip and permitted-use terms. Interested people can contact you; you review the request and agree any licence directly.</p>
        <p className="fine earn-boundary">IZWI records enquiries only. It does not process licence payments or payouts.</p>
      </section>

      <section className="st-card" aria-labelledby="er-list">
        <h2 id="er-list">Ready to list</h2>
        {candidates.length === 0 ? (
          <div className="st-empty earn-empty"><b>{state.clips.some((c) => c.status === "kept") ? "Your kept clips need a finished render" : "Choose a clip to offer"}</b><p>{state.clips.some((c) => c.status === "kept") ? "Open Publish to render a kept clip. Only finished renders can be listed." : "Keep a clip in Create, then render it in Publish. Your listing will show the finished piece and the terms you set."}</p>{state.clips.some((c) => c.status === "kept") && <Link className="btn btn-sm" href={`/app/p/${encodeURIComponent(state.project.id)}/publish`}>Go to Publish</Link>}</div>
        ) : (
          <ul className="st-list">{candidates.map((c) => <ListForm key={c.id} clip={c} projectId={state.project.id} refresh={refresh} />)}</ul>
        )}
        {candidates.some((c) => listed.has(c.id)) && <p className="fine">Listed clips remain available here if you need a separate offer with different terms.</p>}
      </section>

      <section className="st-card" aria-labelledby="er-ls">
        <h2 id="er-ls">Your listings and enquiries</h2>
        {state.listings.length === 0 ? (
          <div className="st-empty earn-empty"><b>No licensing pages yet</b><p>When you create a listing, share its public link and manage incoming enquiries here.</p></div>
        ) : (
          <ul className="st-list">{state.listings.map((l) => <ListingCard key={l.id} l={l} clipTitle={state.clips.find((c) => c.id === l.clipId)?.title ?? "Clip"} refresh={refresh} />)}</ul>
        )}
      </section>
    </div>
  );
}

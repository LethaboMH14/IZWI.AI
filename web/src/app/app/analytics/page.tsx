import Link from "next/link";
import { ArrowUpRight, ChartBar, FilmSlate, FolderOpen, Handshake } from "@phosphor-icons/react/dist/ssr";
import { one } from "@/server/db";
import { pageCtx } from "@/server/guard";
import { projectList } from "@/server/state";
import { LICENSING_METRICS_SQL, summarizeProjectActivity } from "./summary";
import "./analytics.css";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const ctx = await pageCtx();
  const projects = projectList(ctx);
  const activity = summarizeProjectActivity(projects);
  const licensing = one<{ listings: number; openListings: number; enquiries: number; newEnquiries: number }>(
    LICENSING_METRICS_SQL,
    ctx.workspaceId, ctx.workspaceId, ctx.workspaceId, ctx.workspaceId, ctx.workspaceId,
  ) ?? { listings: 0, openListings: 0, enquiries: 0, newEnquiries: 0 };

  const stats = [
    { label: "Projects", value: activity.projects, detail: "In this workspace", Icon: FolderOpen },
    { label: "Clips kept", value: activity.keptClips, detail: "Creator-selected", Icon: FilmSlate },
    { label: "Renders ready", value: activity.readyRenders, detail: "Available to export", Icon: ChartBar },
    { label: "New licence enquiries", value: licensing.newEnquiries, detail: `${licensing.enquiries} total enquiries`, Icon: Handshake },
  ];

  return (
    <main className="analytics-page">
      <header className="analytics-heading">
        <div>
          <p className="analytics-kicker">Workspace overview</p>
          <h1>Analytics</h1>
          <p className="analytics-lede">A snapshot of the work and licensing activity recorded in this workspace.</p>
        </div>
        <span className="analytics-source"><span aria-hidden="true" />Workspace records</span>
      </header>

      <section className="analytics-stats" aria-label="Workspace activity">
        {stats.map(({ label, value, detail, Icon }) => (
          <article className="analytics-stat" key={label}>
            <div className="analytics-stat-top"><span>{label}</span><Icon size={18} weight="regular" aria-hidden="true" /></div>
            <strong>{value.toLocaleString("en-ZA")}</strong>
            <small>{detail}</small>
          </article>
        ))}
      </section>

      <div className="analytics-columns">
        <section className="analytics-panel analytics-projects" aria-labelledby="analytics-project-title">
          <div className="analytics-panel-heading">
            <div><p className="analytics-kicker">Create · Publish</p><h2 id="analytics-project-title">Recent projects</h2></div>
            <Link href="/app" className="analytics-text-link">All projects <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
          {projects.length === 0 ? (
            <div className="analytics-empty"><b>Your workspace is ready for its first story.</b><p>Once you create a project, kept clips and completed renders will appear here.</p><Link href="/app" className="analytics-pill-link">Create a project</Link></div>
          ) : (
            <ul className="analytics-project-list">
              {projects.slice(0, 5).map((project) => (
                <li key={project.id}>
                  <Link href={`/app/p/${project.id}`} className="analytics-project-link">
                    <span className="analytics-project-mark" aria-hidden="true">{project.title.trim().charAt(0).toUpperCase()}</span>
                    <span className="analytics-project-copy"><b>{project.title}</b><small>{project.counts.kept} clips kept · {project.counts.ready} renders ready</small></span>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="analytics-panel analytics-platform" aria-labelledby="analytics-platform-title">
          <div className="analytics-panel-heading">
            <div><p className="analytics-kicker">Audience intelligence</p><h2 id="analytics-platform-title">Platform performance</h2></div>
            <span className="analytics-status">Not connected</span>
          </div>
          <p>Reach, watch time and retention will appear when a supported platform connection is available.</p>
          <div className="analytics-platform-note"><ChartBar size={19} aria-hidden="true" /><span>There are no connected platform metrics in this workspace yet.</span></div>
          <small className="analytics-footnote">YouTube, TikTok and Instagram connections depend on app approval. This page only reports workspace records for now.</small>
        </section>
      </div>

      <section className="analytics-licensing" aria-labelledby="analytics-licensing-title">
        <div className="analytics-license-icon"><Handshake size={21} aria-hidden="true" /></div>
        <div className="analytics-license-copy"><p className="analytics-kicker">Earn</p><h2 id="analytics-licensing-title">Licensing activity</h2><p>{licensing.openListings} listing{licensing.openListings === 1 ? " is" : "s are"} open to enquiries. Replies and any agreed licence terms are handled directly by you.</p></div>
        <Link href="/app" className="analytics-pill-link">Open a project <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </section>
    </main>
  );
}

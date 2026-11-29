export const LICENSING_METRICS_SQL = `SELECT COUNT(DISTINCT l.id) AS listings,
       COUNT(DISTINCT CASE WHEN l.enabled = 1 THEN l.id END) AS openListings,
       (SELECT COUNT(*) FROM enquiry e WHERE e.workspace_id = ? AND e.listing_id IN
         (SELECT id FROM listing WHERE workspace_id = ?)) AS enquiries,
       (SELECT COUNT(*) FROM enquiry e WHERE e.workspace_id = ? AND e.status = 'new' AND e.listing_id IN
         (SELECT id FROM listing WHERE workspace_id = ?)) AS newEnquiries
  FROM listing l WHERE l.workspace_id = ?`;

type ProjectCounts = { kept: number; ready: number };
type Project = { counts: ProjectCounts };

export function summarizeProjectActivity(projects: readonly Project[]) {
  return projects.reduce(
    (totals, project) => ({
      projects: totals.projects + 1,
      keptClips: totals.keptClips + project.counts.kept,
      readyRenders: totals.readyRenders + project.counts.ready,
    }),
    { projects: 0, keptClips: 0, readyRenders: 0 },
  );
}

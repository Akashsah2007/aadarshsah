import { useNavigate, useParams } from "react-router";
import { ArrowLeft, CheckCircle2, ExternalLink, Trash2, UploadCloud } from "lucide-react";
import Link from "@/components/Link";
import { ProjectForm } from "@/components/admin/ProjectForm";
import { MediaManager } from "@/components/admin/MediaManager";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { deleteProjectWithUndo, toggleProjectFlag } from "@/admin/actions";
import { toast } from "@/admin/feedback";
import { getCategory } from "@/lib/categories";
import { projectHref } from "@/lib/cards";
import type { Media, ProjectWithMedia } from "@/lib/types";
import { RefreshContext, useApi } from "@/lib/useApi";
import { AdminError, AdminLoading, useAdmin, useAdminTitle } from "./AdminLayout";

export default function ProjectEdit() {
  useAdminTitle("Edit project");
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { me } = useAdmin();
  const { data: project, error, reload } = useApi<ProjectWithMedia & { deletedMedia?: Media[] }>(`/api/admin/projects/${encodeURIComponent(id)}`);

  if (error) return <AdminError message={error.status === 404 ? "This project doesn't exist (it may have been deleted)." : error.message} />;
  if (!project) return <AdminLoading />;
  const c = getCategory(project.category)!;
  const hasMedia = project.media.length > 0;

  return (
    <RefreshContext.Provider value={reload}>
      <header className="a-head">
        <div>
          <Link href="/admin/projects" className="a-back">
            <ArrowLeft /> My work
          </Link>
          <h1>{project.title}</h1>
          <p className="a-muted">
            {c.label} · <span className={`a-badge ${project.published ? "a-badge--ok" : ""}`}>{project.published ? "On the site" : "Hidden"}</span>
            {project.isSample && " · Sample content"}
          </p>
        </div>
        <div className="a-head-actions">
          <a href={projectHref(project)} target="_blank" rel="noopener" className="a-btn a-btn--ghost">
            <ExternalLink /> {project.published ? "View on site" : "Preview draft"}
          </a>
          <form
            action={async () => {
              try {
                await deleteProjectWithUndo(
                  project.id,
                  project.title,
                  () => navigate("/admin/projects"),
                  () => navigate(`/admin/projects/${project.id}`)
                );
              } catch {
                toast("Couldn't delete the project. Try again.", "error");
              }
            }}
          >
            <ConfirmButton
              className="a-btn a-btn--danger"
              message={`Delete “${project.title}”?`}
              detail="It's taken off the site straight away. You can undo for a few seconds; after that it stays in the trash for 30 days."
            >
              <Trash2 /> Delete
            </ConfirmButton>
          </form>
        </div>
      </header>

      {/* What to do next, in plain words. */}
      {!hasMedia ? (
        <p className="a-alert a-alert--next">
          <UploadCloud /> <strong>Next step:</strong> add the final work below — upload the file or paste a YouTube/Vimeo link. You can publish
          as soon as it's there.
        </p>
      ) : !project.published ? (
        <div className="a-alert a-alert--next">
          <CheckCircle2 /> <strong>Ready when you are:</strong> the final work is in place.
          <button
            type="button"
            className="a-btn a-btn--primary a-btn--sm"
            data-clean
            onClick={async () => {
              const fd = new FormData();
              fd.set("id", String(project.id));
              fd.set("flag", "published");
              fd.set("value", "1");
              try {
                await toggleProjectFlag(fd);
                toast("Published — it's live on the site.");
              } catch {
                toast("Couldn't publish. Check the final work is still there.", "error");
              }
              reload();
            }}
          >
            Publish now
          </button>
        </div>
      ) : null}
      {project.isSample && (
        <p className="a-alert">This is a sample project. Saving any change turns it into a regular project; deleting it removes the sample.</p>
      )}

      <div className="a-editor">
        <section className="a-card">
          <h2 className="a-card-title">Media</h2>
          <MediaManager projectId={project.id} media={project.media} deleted={project.deletedMedia ?? []} finalLabel={c.finalLabel} maxMb={me.maxUploadMb} />
        </section>
        <section className="a-card">
          <h2 className="a-card-title">Details</h2>
          <ProjectForm
            key={project.id}
            hasMedia={hasMedia}
            initial={{
              id: project.id,
              title: project.title,
              slug: project.slug,
              category: project.category,
              type: project.type,
              summary: project.summary,
              client: project.client,
              year: project.year,
              role: project.role,
              software: project.software.join(", "),
              details: project.details,
              link: project.link,
              featured: project.featured,
              published: project.published,
              collab: project.collab,
              sortOrder: project.sortOrder,
            }}
          />
        </section>
      </div>
    </RefreshContext.Provider>
  );
}

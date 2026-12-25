import { useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import Link from "@/components/Link";
import { ProjectForm } from "@/components/admin/ProjectForm";
import { isCategory } from "@/lib/categories";
import { useAdminTitle } from "./AdminLayout";

export default function ProjectNew() {
  useAdminTitle("New project");
  const [params] = useSearchParams();
  const category = params.get("category") ?? "";

  return (
    <>
      <header className="a-head">
        <div>
          <Link href="/admin/projects" className="a-back">
            <ArrowLeft /> My work
          </Link>
          <h1>{params.get("gym") === "1" ? "New gym project" : "New project"}</h1>
          <p className="a-muted">
            Give it a title first; the photo, video or design is added on the next page. Only have a YouTube link? <Link href="/admin#add-video">Add it here</Link>.
          </p>
        </div>
      </header>
      <div className="a-card">
        <ProjectForm
          initial={{
            title: "",
            slug: "",
            category: isCategory(category) ? category : "videography",
            type: "",
            summary: "",
            client: "",
            year: String(new Date().getFullYear()),
            role: "",
            software: "",
            details: {},
            link: "",
            featured: false,
            published: false,
            collab: params.get("gym") === "1",
            sortOrder: 0,
          }}
        />
      </div>
    </>
  );
}

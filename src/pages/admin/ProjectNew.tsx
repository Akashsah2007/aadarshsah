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
            <ArrowLeft /> Projects
          </Link>
          <h1>New project</h1>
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
            collab: false,
            sortOrder: 0,
          }}
        />
      </div>
    </>
  );
}

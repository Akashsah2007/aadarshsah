import { lazy, Suspense } from "react";
import { createBrowserRouter, Outlet, ScrollRestoration } from "react-router";
import { SiteLayout } from "@/site/SiteLayout";
import HomePage from "@/pages/site/Home";
import WorkIndexPage from "@/pages/site/WorkIndex";
import ContactPage from "@/pages/site/Contact";
import NotFoundPage from "@/pages/site/NotFound";
import ErrorPage from "@/pages/site/ErrorPage";

/* Category, project and gym pages load on demand, so the home page ships less script. */
const CategoryPage = lazy(() => import("@/pages/site/Category"));
const ProjectPage = lazy(() => import("@/pages/site/Project"));
const GymPage = lazy(() => import("@/pages/site/Gym"));
const page = (el: React.ReactNode) => <Suspense fallback={<div className="project-loading" aria-busy="true" />}>{el}</Suspense>;

/* The admin is split into its own bundle — visitors never download it. */
const AdminLayout = lazy(() => import("@/pages/admin/AdminLayout"));
const AdminLogin = lazy(() => import("@/pages/admin/Login"));
const Dashboard = lazy(() => import("@/pages/admin/Dashboard"));
const ProjectsAdmin = lazy(() => import("@/pages/admin/Projects"));
const ProjectNew = lazy(() => import("@/pages/admin/ProjectNew"));
const ProjectEdit = lazy(() => import("@/pages/admin/ProjectEdit"));
const EnquiriesAdmin = lazy(() => import("@/pages/admin/Enquiries"));
const EnquiryDetail = lazy(() => import("@/pages/admin/EnquiryDetail"));
const ContentAdmin = lazy(() => import("@/pages/admin/Content"));
const VisualEditor = lazy(() => import("@/pages/admin/VisualEditor"));
const SettingsAdmin = lazy(() => import("@/pages/admin/Settings"));

function Root() {
  return (
    <>
      <Outlet />
      {/* Pages opened by URL all share the key "default"; key those by path so each starts at its own position. */}
      <ScrollRestoration getKey={(l) => (l.key === "default" ? l.pathname : l.key)} />
    </>
  );
}

const admin = (el: React.ReactNode) => <Suspense fallback={<div className="a-loading" aria-busy="true" />}>{el}</Suspense>;

export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <ErrorPage />,
    children: [
      {
        element: <SiteLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "work", element: <WorkIndexPage /> },
          { path: "work/:category", element: page(<CategoryPage />) },
          { path: "work/:category/:slug", element: page(<ProjectPage />) },
          { path: "gym", element: page(<GymPage />) },
          { path: "contact", element: <ContactPage /> },
          // Unknown addresses keep the header, navigation and footer.
          { path: "*", element: <NotFoundPage embedded /> },
        ],
      },
      { path: "admin/login", element: admin(<AdminLogin />) },
      {
        path: "admin",
        element: admin(<AdminLayout />),
        children: [
          { index: true, element: admin(<Dashboard />) },
          { path: "projects", element: admin(<ProjectsAdmin />) },
          { path: "projects/new", element: admin(<ProjectNew />) },
          { path: "projects/:id", element: admin(<ProjectEdit />) },
          { path: "enquiries", element: admin(<EnquiriesAdmin />) },
          { path: "enquiries/:id", element: admin(<EnquiryDetail />) },
          { path: "content", element: admin(<ContentAdmin />) },
          { path: "content/visual", element: admin(<VisualEditor />) },
          { path: "settings", element: admin(<SettingsAdmin />) },
        ],
      },
    ],
  },
]);

import { useSearchParams } from "react-router";
import { isCategory } from "@/lib/categories";
import { usePageMeta, useSite } from "@/site/SiteData";
import { ContactSection } from "@/components/contact/ContactSection";
import { Faq } from "@/components/sections/Faq";
import { contactDescription } from "@/lib/seo";

export default function ContactPage() {
  const [params] = useSearchParams();
  const { content, slots } = useSite();
  usePageMeta("Start a project", contactDescription(content.profile.name));
  const service = params.get("service") ?? "";
  const preset = isCategory(service) || service === "multiple" || service === "not-sure" ? service : "";

  return (
    <div className="contact-page">
      <ContactSection
        contact={content.contact}
        copy={content.copy}
        media={slots.contact}
        defaultService={preset}
        headingLevel="h1"
        id="enquiry"
      />
      <Faq faq={content.faq} askHref="/contact#enquiry" />
    </div>
  );
}

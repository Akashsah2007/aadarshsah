import { useSite, useDocumentMeta } from "@/site/SiteData";
import { Hero } from "@/components/sections/Hero";
import { Showreel } from "@/components/sections/Showreel";
import { Expertise } from "@/components/sections/Expertise";
import { SelectedWork } from "@/components/sections/SelectedWork";
import { Experience } from "@/components/sections/Experience";
import { About } from "@/components/sections/About";
import { Tools } from "@/components/sections/Tools";
import { Faq } from "@/components/sections/Faq";
import { ContactSection } from "@/components/contact/ContactSection";
import { portfolioOnly } from "@/lib/cards";

export default function HomePage() {
  const { content, slots, counts, projects } = useSite();
  const { about, experience, contact, services, showreel, faq, copy } = content;
  useDocumentMeta(copy.seoTitle, copy.seoDescription);
  const work = portfolioOnly(projects);

  return (
    <>
      <Hero content={content} portrait={slots.hero} counts={counts} />
      <Showreel showreel={showreel} media={slots.showreel} projects={work} />
      <Expertise services={services} copy={copy} media={slots.disciplines} />
      <SelectedWork projects={work} copy={copy} />
      <Experience
        experience={experience}
        projects={projects.filter((p) => p.collab)}
        copy={copy}
        media={slots.experience}
        letter={slots.letter}
        certificate={slots.certificate}
      />
      <About about={about} portrait={slots.about} socials={contact.socials} copy={copy} />
      <Tools tools={content.tools} copy={copy} />
      <Faq faq={faq} askHref="/#contact" />
      <ContactSection contact={contact} copy={copy} media={slots.contact} />
    </>
  );
}

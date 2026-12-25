import type { Contact, SiteCopy } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { fill, telLink, whatsappLink } from "@/lib/format";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import { SectionMedia } from "@/components/media/SectionMedia";
import { Accent } from "@/components/site/Accent";
import { EnquiryForm } from "./EnquiryForm";
import { ed, slotMark } from "@/lib/edit";

export function ContactSection({
  contact,
  copy,
  media,
  defaultService,
  headingLevel = "h2",
  id = "contact",
}: {
  contact: Contact;
  copy: SiteCopy;
  media: MediaLite | null;
  defaultService?: string;
  headingLevel?: "h1" | "h2";
  id?: string;
}) {
  const Heading = headingLevel;
  const wa = whatsappLink(contact.whatsapp || contact.phone);

  const direct = [
    contact.email && { icon: "mail" as const, label: copy.contactEmail, labelAt: "copy.contactEmail", at: "contact.email", value: contact.email, href: `mailto:${contact.email}` },
    contact.phone && { icon: "phone" as const, label: copy.contactPhone, labelAt: "copy.contactPhone", at: "contact.phone", value: contact.phone, href: telLink(contact.phone) },
    wa && { icon: "whatsapp" as const, label: "WhatsApp", at: "copy.contactWhatsapp", value: copy.contactWhatsapp, href: wa, external: true },
  ].filter(Boolean) as { icon: "mail" | "phone" | "whatsapp"; label: string; labelAt?: string; at: string; value: string; href: string; external?: boolean }[];

  return (
    <section className="section contact" id={id} aria-labelledby="contact-title">
      <div className="container contact-grid">
        <div className="contact-intro" data-reveal>
          <Heading id="contact-title" className="h-section" {...ed("copy.contactTitle")}>
            <Accent text={copy.contactTitle} />
          </Heading>
          {copy.contactLede && <p className="contact-lede" {...ed("copy.contactLede")}>{copy.contactLede}</p>}

          {direct.length > 0 && (
            <ul className="contact-direct">
              {direct.map((d) => (
                <li key={d.label}>
                  <a href={d.href} {...(d.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                    <span className="contact-direct-icon">
                      <SocialIcon platform={d.icon} />
                    </span>
                    <span>
                      <small {...(d.labelAt ? ed(d.labelAt) : undefined)}>{d.label}</small>
                      <strong {...ed(d.at)}>{d.value}</strong>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          {media && (
            <div className="contact-media" {...slotMark("contact")}>
              <SectionMedia media={media} mode="player" maxHeight="min(36vh, 300px)" />
            </div>
          )}
        </div>

        <div data-reveal style={{ "--d": 1 } as React.CSSProperties}>
          <EnquiryForm
            defaultService={defaultService}
            successText={`${copy.contactSuccess} ${fill(copy.contactUsually, { time: copy.contactReply })}`}
          />
        </div>
      </div>
    </section>
  );
}

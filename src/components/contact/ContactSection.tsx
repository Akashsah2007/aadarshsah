import type { Contact, SiteCopy } from "@/lib/content-types";
import { SOCIAL_LABELS } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { telLink, whatsappLink } from "@/lib/format";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import { SectionMedia } from "@/components/media/SectionMedia";
import { Slate } from "@/components/site/Slate";
import { Accent } from "@/components/site/Accent";
import { EnquiryForm } from "./EnquiryForm";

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
  const socials = contact.socials.filter((s) => s.url);

  const direct = [
    contact.email && { icon: "mail" as const, label: "Email", value: contact.email, href: `mailto:${contact.email}` },
    contact.phone && { icon: "phone" as const, label: "Phone", value: contact.phone, href: telLink(contact.phone) },
    wa && { icon: "whatsapp" as const, label: "WhatsApp", value: "Message on WhatsApp", href: wa, external: true },
  ].filter(Boolean) as { icon: "mail" | "phone" | "whatsapp"; label: string; value: string; href: string; external?: boolean }[];

  return (
    <section className="section contact" id={id} aria-labelledby="contact-title">
      <div className="container contact-grid">
        <div className="contact-intro" data-reveal>
          <Slate label={copy.contactLabel} />
          <Heading id="contact-title" className="h-section">
            <Accent text={copy.contactTitle} />
          </Heading>
          {copy.contactLede && <p className="contact-lede">{copy.contactLede}</p>}

          {/* What happens after sending — so the form isn't a leap into the unknown. */}
          <ol className="contact-steps">
            <li>
              <b>01</b>
              <span>
                <strong>Tell me the idea</strong> — what it is, who it's for, when you need it.
              </span>
            </li>
            <li>
              <b>02</b>
              <span>
                <strong>I reply {copy.contactReply || "soon"}</strong> with questions or a first plan.
              </span>
            </li>
            <li>
              <b>03</b>
              <span>
                <strong>We agree scope &amp; budget</strong>, then shooting, cutting or designing starts.
              </span>
            </li>
          </ol>

          {direct.length > 0 && (
            <ul className="contact-direct">
              {direct.map((d) => (
                <li key={d.label}>
                  <a href={d.href} {...(d.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                    <span className="contact-direct-icon">
                      <SocialIcon platform={d.icon} />
                    </span>
                    <span>
                      <small>{d.label}</small>
                      <strong>{d.value}</strong>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          {socials.length > 0 && (
            <ul className="social-row social-row--ink">
              {socials.map((s) => (
                <li key={s.platform}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_LABELS[s.platform]}>
                    <SocialIcon platform={s.platform} />
                  </a>
                </li>
              ))}
            </ul>
          )}

          {media && (
            <div className="contact-media cropmarks">
              <SectionMedia media={media} mode="player" maxHeight="min(36vh, 300px)" />
            </div>
          )}
        </div>

        <div data-reveal style={{ "--d": 1 } as React.CSSProperties}>
          <EnquiryForm
            defaultService={defaultService}
            successText={copy.contactReply ? `${copy.contactSuccess} Usually ${copy.contactReply}.` : copy.contactSuccess}
          />
        </div>
      </div>
    </section>
  );
}

import Link from "@/components/Link";
import { ApertureMark } from "@/components/graphics/Brand";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import { CATEGORIES, disciplineName } from "@/lib/categories";
import { GYM_PATH } from "@/lib/gym";
import { SOCIAL_LABELS, type SiteContent } from "@/lib/content-types";
import { handleFromUrl, telLink, whatsappLink } from "@/lib/format";
import { ed, pick } from "@/lib/edit";
import { T } from "@/components/site/T";

export function SiteFooter({ content }: { content: SiteContent }) {
  const { profile, contact, copy, services } = content;
  const socials = contact.socials.filter((s) => s.url);
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer on-teal">
      <div className="container">
        <div className="footer-cols">
          <div className="footer-brand">
            <p className="footer-logo">
              <ApertureMark className="brand-mark" />
            </p>
            <p className="footer-tagline" {...ed("profile.tagline")}>{profile.tagline}</p>
          </div>

          <nav aria-label="Footer">
            <p className="footer-head" {...ed("copy.footerExplore")}>{copy.footerExplore}</p>
            <ul>
              <li><Link href="/" {...ed("copy.navHome")}>{copy.navHome}</Link></li>
              <li><Link href="/work" {...ed("copy.footerAllWork")}>{copy.footerAllWork}</Link></li>
              <li><Link href="/#expertise" {...ed("copy.navExpertise")}>{copy.navExpertise}</Link></li>
              <li><Link href={GYM_PATH} {...ed("experience.navLabel")}>{content.experience.navLabel}</Link></li>
              <li><Link href="/#about" {...ed("copy.navAbout")}>{copy.navAbout}</Link></li>
              {content.faq.items.length > 0 && <li><Link href="/#faq" {...ed("copy.navFaq")}>{copy.navFaq}</Link></li>}
              <li><Link href="/contact" {...ed("copy.navContact")}>{copy.navContact}</Link></li>
            </ul>
          </nav>

          <nav aria-label="Work categories">
            <p className="footer-head" {...ed("copy.footerWork")}>{copy.footerWork}</p>
            <ul>
              {CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <Link href={`/work/${c.slug}`} {...ed(`services.disciplines.${c.slug}.title`)}>{disciplineName(services, c.slug)}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="footer-head" {...ed("copy.footerContact")}>{copy.footerContact}</p>
            <ul>
              {contact.email && (
                <li>
                  <a href={`mailto:${contact.email}`} {...ed("contact.email")}>{contact.email}</a>
                </li>
              )}
              {contact.phone && (
                <li>
                  <a href={telLink(contact.phone)} {...ed("contact.phone")}>{contact.phone}</a>
                </li>
              )}
              {(contact.whatsapp || contact.phone) && (
                <li>
                  <a href={whatsappLink(contact.whatsapp || contact.phone)} target="_blank" rel="noopener noreferrer" {...pick("contact.whatsapp")}>
                    WhatsApp
                  </a>
                </li>
              )}
            </ul>
            {socials.length > 0 && (
              <ul className="social-row" {...pick("contact.socials")}>
                {socials.map((s) => (
                  <li key={s.platform}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${SOCIAL_LABELS[s.platform]} ${handleFromUrl(s.url)}`} className="social-handle">
                      <SocialIcon platform={s.platform} />
                      <span>{handleFromUrl(s.url)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="container footer-base">
        <p>
          © {year} <T k="profile.name">{profile.name}</T>. <T k="copy.footerRights">{copy.footerRights}</T>
        </p>
      </div>
    </footer>
  );
}

import Link from "@/components/Link";
import { ArrowUp } from "lucide-react";
import { ApertureMark } from "@/components/graphics/Brand";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import { CATEGORIES } from "@/lib/categories";
import { GYM_PATH } from "@/lib/gym";
import { SOCIAL_LABELS, type SiteContent } from "@/lib/content-types";
import { handleFromUrl, telLink, whatsappLink } from "@/lib/format";

export function SiteFooter({ content }: { content: SiteContent }) {
  const { profile, contact } = content;
  const socials = contact.socials.filter((s) => s.url);
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer on-teal">
      <div className="perfs" aria-hidden="true" />
      <div className="container">
        <div className="footer-cols">
          <div className="footer-brand">
            <p className="footer-logo">
              <ApertureMark className="brand-mark" />
            </p>
            <p className="footer-tagline">{profile.tagline}</p>
            <p className="footer-note">{`${profile.name} — ${content.copy.footerNote}`}</p>
          </div>

          <nav aria-label="Footer">
            <p className="footer-head">Explore</p>
            <ul>
              <li><Link href="/">Home</Link></li>
              <li><Link href="/work">All work</Link></li>
              <li><Link href="/#expertise">Expertise</Link></li>
              <li><Link href={GYM_PATH}>{content.experience.navLabel}</Link></li>
              <li><Link href="/#about">About</Link></li>
              {content.faq.items.length > 0 && <li><Link href="/#faq">FAQ</Link></li>}
              <li><Link href="/contact">Contact</Link></li>
            </ul>
          </nav>

          <nav aria-label="Work categories">
            <p className="footer-head">Work</p>
            <ul>
              {CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <Link href={`/work/${c.slug}`}>{c.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="footer-head">Contact</p>
            <ul>
              {contact.email && (
                <li>
                  <a href={`mailto:${contact.email}`}>{contact.email}</a>
                </li>
              )}
              {contact.phone && (
                <li>
                  <a href={telLink(contact.phone)}>{contact.phone}</a>
                </li>
              )}
              {(contact.whatsapp || contact.phone) && (
                <li>
                  <a href={whatsappLink(contact.whatsapp || contact.phone)} target="_blank" rel="noopener noreferrer">
                    WhatsApp
                  </a>
                </li>
              )}
              <li>
                <Link href="/contact">Start a project</Link>
              </li>
            </ul>
            {content.copy.contactReply && <p className="footer-reply">Replies {content.copy.contactReply}.</p>}
            {socials.length > 0 && (
              <ul className="social-row">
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
          © {year} {profile.name}. Client work shown with permission.
        </p>
        <a href="#top" className="footer-top">
          Back to top <ArrowUp aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}

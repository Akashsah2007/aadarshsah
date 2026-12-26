import { CATEGORIES, fieldText, type FieldTextKey } from "./categories";

/*
 * Every fixed word on the site: menu items, headings, buttons, labels. Each entry is the original
 * wording plus where it is edited (Admin → Edit site → that page) and what it's called there.
 * Words in {braces} are filled in by the site. In headings, *asterisks* colour words.
 */

/** Pages of the admin's site editor that hold wording. */
export type TextPage = "profile" | "services" | "work" | "experience" | "tools" | "contact" | "menu" | "projects" | "seo";

export interface TextDef {
  page: TextPage;
  label: string;
  text: string;
  /** Shown straight away on its page; the rest wait under "Buttons and small labels". */
  main?: boolean;
  long?: boolean;
}

const main = (page: TextPage, label: string, text: string): TextDef => ({ page, label, text, main: true });
const para = (page: TextPage, label: string, text: string): TextDef => ({ page, label, text, main: true, long: true });
const small = (page: TextPage, label: string, text: string): TextDef => ({ page, label, text });

export const UI_TEXT = {
  seoTitle: main("seo", "Page title (browser tab and Google)", "Addy (Aadarsh Sah) — Videographer, Video Editor & Graphic Designer | Visuals by Addy"),
  seoDescription: para(
    "seo",
    "Description (Google and link previews)",
    "Addy (Aadarsh Sah) is a videographer, video editor, motion graphics artist and graphic designer. See the world through Addy's lens."
  ),

  /* Menu and footer */
  navHome: main("menu", "Menu: Home", "Home"),
  navWork: main("menu", "Menu: Work", "Work"),
  navExpertise: main("menu", "Menu: Expertise", "Expertise"),
  navAbout: main("menu", "Menu: About", "About"),
  navFaq: main("menu", "Menu: FAQ", "FAQ"),
  navContact: main("menu", "Menu: Contact", "Contact"),
  navCta: main("menu", "Orange button (menu and footer)", "Start a project"),
  footerRights: main("menu", "Footer: line after the year", "Client work shown with permission."),
  menuOpen: small("menu", "Phone menu button", "Menu"),
  menuClose: small("menu", "Phone menu button, when open", "Close"),
  footerExplore: small("menu", "Footer: first column heading", "Explore"),
  footerAllWork: small("menu", "Footer: link to all work", "All work"),
  footerWork: small("menu", "Footer: second column heading", "Work"),
  footerContact: small("menu", "Footer: third column heading", "Contact"),
  notFoundTitle: small("menu", "Missing page: heading", "Cut *from the edit.*"),
  notFoundText: small("menu", "Missing page: text", "This frame didn't make the final cut — the page may have moved or never existed."),
  notFoundHome: small("menu", "Missing page: main button", "Back to home"),
  notFoundWork: small("menu", "Missing page: second button", "See the work"),

  /* Top of the home page */
  heroPrimaryCta: main("profile", "Main button", "Explore work"),
  heroSecondaryCta: main("profile", "Second button", "Contact"),


  expertiseTitle: main("services", "Heading", "Creative *expertise*"),
  expertiseView: small("services", "Link on each card ({service} is its name)", "View {service}"),

  workTitle: main("work", "Heading", "Frames, cuts *& compositions.*"),
  workCta: main("work", "Link under the projects", "View all work"),
  workEmpty: small("work", "Shown when there's no work yet", "New work is in the edit. Check back soon."),
  workAllTab: small("work", "Tab: everything", "All"),
  workTabVideography: small("work", "Tab: videography", "Videography"),
  workTabEditing: small("work", "Tab: video editing", "Editing"),
  workTabMotion: small("work", "Tab: motion graphics", "Motion"),
  workTabDesign: small("work", "Tab: graphic design", "Design"),
  projectView: small("work", "Button to open a project", "View project"),
  labelRole: small("work", "Label: role", "Role"),
  labelTools: small("work", "Label: tools", "Tools"),

  certificateLabel: small("experience", "Name of the certificate", "Certificate"),
  letterLabel: small("experience", "Name of the letter", "Proof of work"),
  gymFullWork: small("experience", "Home page: button to the gym page", "See full work"),
  gymDates: small("experience", "Label: dates", "Dates"),
  gymDuration: small("experience", "Label: duration", "Duration"),
  gymProjects: small("experience", "Label: number of projects", "Projects"),
  gymSeeWork: small("experience", "Gym page: button to the work", "See the work"),
  gymServicesTitle: small("experience", "Gym page: heading above the services", "What I *did*"),
  gymProofTitle: small("experience", "Gym page: heading above the certificate and letter", "Proof of *work*"),


  toolsTitle: main("tools", "Heading", "The kit behind *the craft.*"),


  contactTitle: main("contact", "Heading", "Have a story to tell? *Let's frame it.*"),
  contactLede: para(
    "contact",
    "Text under it",
    "Tell me about your project — what it is, who it's for and when you need it. The more detail you share, the more useful my first reply will be."
  ),
  contactReply: main("contact", "How fast you reply", "within 24 hours"),
  contactEmail: small("contact", "Label: email", "Email"),
  contactPhone: small("contact", "Label: phone", "Phone"),
  contactWhatsapp: small("contact", "WhatsApp link", "Message on WhatsApp"),
  formRequired: small("contact", "Form: “required” note", "Required"),
  formName: small("contact", "Form: name", "Full name"),
  formEmail: small("contact", "Form: email", "Email address"),
  formPhone: small("contact", "Form: phone", "Phone / WhatsApp"),
  formCompany: small("contact", "Form: company", "Brand / company"),
  formService: small("contact", "Form: service", "Service required"),
  formServiceMany: small("contact", "Form: service choice, several", "More than one"),
  formServiceUnsure: small("contact", "Form: service choice, undecided", "Not sure yet"),
  formDescription: small("contact", "Form: description", "Project description"),
  formDescriptionHint: small("contact", "Form: grey hint in the description", "What are we making, who is it for, and where will it be seen?"),
  formMore: small("contact", "Form: optional details", "Add budget, deadline or a reference"),
  formOptional: small("contact", "Form: “optional” note", "optional"),
  formBudget: small("contact", "Form: budget", "Budget"),
  formBudgetHint: small("contact", "Form: grey hint in the budget", "e.g. NPR 40,000"),
  formDeadline: small("contact", "Form: deadline", "Deadline"),
  formReference: small("contact", "Form: reference", "Reference link"),
  formSend: small("contact", "Form: send button", "Send enquiry"),
  formSending: small("contact", "Form: button while sending", "Sending"),
  formPrivacy: small("contact", "Form: note beside the button", "Only used to reply to you."),
  formDoneLabel: small("contact", "After sending: small label", "That's a wrap"),
  formDoneTitle: small("contact", "After sending: heading ({name} is the visitor)", "Thank you, {name}. Your enquiry is in."),
  contactSuccess: small("contact", "After sending: message", "I'll read through your project and reply to the email you provided."),
  contactUsually: small("contact", "After sending: reply time ({time} is your reply time)", "Usually {time}."),
  formAgain: small("contact", "After sending: link", "Send another enquiry"),

  /* The work page, a discipline's page and a project's page */
  workPageTitle: main("projects", "Work page: heading", "All *work*"),
  projectCta: main("projects", "Project pages: closing line", "Have something like this in mind?"),
  categoryCta: main("projects", "Discipline pages: closing line ({service} is its name)", "Need {service} for your next project?"),
  ctaButton: main("projects", "Button beside the closing line", "Start an enquiry"),
  workPageOpen: small("projects", "Work page: button ({service} is its name)", "Open {service}"),
  workPageEmpty: small("projects", "Work page: a discipline with nothing in it", "New {service} work is on its way."),
  categoryEmpty: small("projects", "Discipline pages: nothing here yet", "New {service} work is in the edit."),
  categoryEmptyText: small("projects", "Discipline pages: text under that", "In the meantime, take a look at the other disciplines or get in touch."),
  categoryGymText: small("projects", "When a discipline only has gym work", "The gym work has a page of its own."),
  categoryGymLink: small("projects", "Link to the gym page", "See the gym work"),
  projectYear: small("projects", "Project pages: year", "Year"),
  projectClient: small("projects", "Project pages: client", "Client"),
  projectRole: small("projects", "Project pages: role", "My role"),
  projectLive: small("projects", "Project pages: link button", "View live"),
  projectMore: small("projects", "Project pages: heading above more pictures", "More from this project"),
  projectSoon: small("projects", "Project pages: shown while empty", "Project details are coming soon."),
  projectAll: small("projects", "Project pages: back link ({service} is its name)", "All {service}"),
  projectAllGym: small("projects", "Gym project pages: back link", "All gym work"),
  projectPrevious: small("projects", "Project pages: previous", "Previous"),
  projectNext: small("projects", "Project pages: next", "Next"),
} satisfies Record<string, TextDef>;

export type SiteCopy = Record<keyof typeof UI_TEXT, string> & Record<FieldTextKey, string>;

const FIELD_TEXT: [FieldTextKey, TextDef][] = CATEGORIES.flatMap((c) =>
  [["type", c.typeLabel], ["software", c.softwareLabel], ...c.fields.map((f) => [f.key, f.label])].map(
    ([key, text]): [FieldTextKey, TextDef] => [fieldText(c.slug, key), small("projects", `${c.label} projects: “${text}”`, text)]
  )
);

/** Everything above in one list, for the admin's editor and its search. */
export const ALL_TEXT = [...Object.entries(UI_TEXT), ...FIELD_TEXT] as [keyof SiteCopy, TextDef][];

export const DEFAULT_COPY = Object.fromEntries(ALL_TEXT.map(([key, def]) => [key, def.text])) as SiteCopy;

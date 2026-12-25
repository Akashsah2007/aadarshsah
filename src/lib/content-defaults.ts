import type { SiteContent } from "./content-types";

/*
 * First-run content. Everything here is editable from Admin → Site content.
 * Contact details are intentionally blank: fill in your Gmail, phone and
 * social links in the admin and they appear across the site.
 */
export const DEFAULT_CONTENT: SiteContent = {
  profile: {
    name: "Aadarsh Sah",
    tagline: "See the world through Addy's lens.",
    greeting: "Hi, I'm",
    intro: "I'm a videographer, video editor, motion graphics artist, and graphic designer.",
    description:
      "An independent creative turning moments, ideas and brands into visual stories — filmed with intent, cut with rhythm and designed to be remembered.",
    location: "",
    portraitId: null,
  },
  about: {
    title: "The person behind the visuals.",
    body: [
      "I'm Aadarsh Sah, an independent creative and content creator passionate about capturing moments, creating visual stories, and bringing ideas to life.",
      "My work combines videography, video editing, motion graphics, and graphic design. I enjoy experimenting with different visual styles, exploring ideas, and continuously improving my creative skills.",
      "For me, every frame has a purpose, every design communicates an idea, and every project is an opportunity to create something meaningful.",
    ].join("\n\n"),
    portraitId: null,
  },
  experience: {
    title: "13 months of creativity & collaboration.",
    description:
      "I had the opportunity to collaborate with a gym community for 13 months, contributing to its digital presence through videography, video editing, graphic design, and creative content.",
    months: 13,
    organisation: "Gym community",
    period: "",
    responsibilities: [
      { title: "Videography", text: "Filming training sessions, events and everyday moments in the community." },
      { title: "Video Editing", text: "Cutting footage into reels and videos for the gym's social channels." },
      { title: "Graphic Design", text: "Designing posters, announcements and social media graphics." },
      { title: "Creative Content", text: "Planning and producing ongoing content for the gym's digital presence." },
    ],
    mediaId: null,
    socials: [],
    letterId: null,
    letterCaption: "",
    certificateId: null,
    certificateCaption: "",
    navLabel: "Gym",
    workTitle: "Work from *the gym*",
    story: "",
    highlights: [],
  },
  contact: {
    email: "",
    phone: "",
    whatsapp: "",
    socials: [
      { platform: "instagram", url: "" },
      { platform: "youtube", url: "" },
      { platform: "behance", url: "" },
    ],
    mediaId: null,
  },
  services: {
    intro:
      "Four disciplines that feed into each other. I shoot with the edit in mind, edit with motion in mind, and design so every frame and layout belongs to the same story.",
    disciplines: [
      {
        slug: "videography",
        title: "Videography",
        tagline: "On location, behind the lens.",
        description:
          "Filming footage that feels intentional — composition, light and movement chosen to serve the story, from events and brand shoots to short films.",
        deliverables: ["Brand & promo shoots", "Event coverage", "Short films", "B-roll for social"],
      },
      {
        slug: "video-editing",
        title: "Video Editing",
        tagline: "Story shaped in the cut.",
        description:
          "Turning raw footage into a clear, well-paced story where structure, rhythm, color and sound work together so the message lands.",
        deliverables: ["Reels & short-form", "Promos & ads", "YouTube videos", "Color & sound"],
      },
      {
        slug: "motion-graphics",
        title: "Motion Graphics",
        tagline: "Ideas set in motion.",
        description:
          "Animated typography, titles and graphics that explain, emphasise and give a video its own visual rhythm.",
        deliverables: ["Kinetic typography", "Titles & lower thirds", "Logo animation", "Animated posts"],
      },
      {
        slug: "graphic-design",
        title: "Graphic Design",
        tagline: "Every layout says something.",
        description:
          "Posters, social campaigns and brand visuals built on clear hierarchy, considered type and one strong idea.",
        deliverables: ["Posters & flyers", "Social media design", "Thumbnails", "Brand visuals"],
      },
    ],
    practices: [
      {
        title: "Visual Storytelling",
        text: "Finding the idea first, so every frame, cut and layout moves the story forward.",
      },
      {
        title: "Content Creation",
        text: "Planning and producing consistent content for brands and communities across platforms.",
      },
    ],
  },
  tools: [
    { name: "DaVinci Resolve", use: "Color grading & editing" },
    { name: "Adobe Premiere Pro", use: "Editing & assembly" },
    { name: "Adobe After Effects", use: "Motion & compositing" },
    { name: "Adobe Photoshop", use: "Image editing & retouching" },
    { name: "Adobe Illustrator", use: "Vector & brand graphics" },
    { name: "Canva", use: "Quick social layouts" },
    { name: "CapCut", use: "Short-form & mobile edits" },
  ],
  showreel: {
    label: "Showreel",
    title: "The *showreel*",
    caption: "",
    mediaId: null,
  },
  faq: {
    label: "Good to know",
    title: "Questions, *answered*",
    lede: "The things people usually ask before we start. Something missing? Just ask.",
    items: [
      {
        q: "What kind of projects do you take on?",
        a: "Videography, video editing, motion graphics and graphic design. You can come to me for one of them, or for a project that needs several.",
      },
      {
        q: "How do I start a project?",
        a: "Send the enquiry form with what you're making, who it's for and when you need it. I'll reply with questions or a first plan.",
      },
      {
        q: "What happens after I get in touch?",
        a: "We talk the idea through and agree the scope and budget. Then the shooting, cutting or designing starts.",
      },
      {
        q: "How much does a project cost?",
        a: "It depends on the scope. Add your budget and deadline to the enquiry form and I'll tell you what's possible within them.",
      },
      {
        q: "Which software do you use?",
        a: "I choose the tool for the job. Everything I work in is listed in the tools section on the home page.",
      },
    ],
  },
  copy: {
    seoTitle: "Aadarsh Sah — Videographer, Video Editor & Graphic Designer | Visuals by Addy",
    seoDescription:
      "Aadarsh Sah is a videographer, video editor, motion graphics artist and graphic designer. See the world through Addy's lens.",
    heroPrimaryCta: "Explore work",
    heroSecondaryCta: "Contact",
    expertiseLabel: "What I do",
    expertiseTitle: "Creative *expertise*",
    expertiseCta: "Discuss a project",
    workLabel: "Selected work",
    workTitle: "Frames, cuts *& compositions.*",
    workCta: "View all work",
    workEmpty: "New work is in the edit. Check back soon.",
    experienceLabel: "Experience & collaboration",
    aboutLabel: "Who I am",
    aboutFollow: "Follow the work",
    toolsLabel: "Tools & software",
    toolsTitle: "The kit behind *the craft.*",
    toolsLede: "The software I work in every day — chosen for the job, not the trend.",
    contactLabel: "Project enquiry",
    contactTitle: "Have a story to tell? *Let's frame it.*",
    contactLede:
      "Tell me about your project — what it is, who it's for and when you need it. The more detail you share, the more useful my first reply will be.",
    contactSuccess: "I'll read through your project and reply to the email you provided.",
    contactReply: "within 24 hours",
    workPageTitle: "All *work*",
    workPageLede: "Every piece is shown at its original aspect ratio — nothing cropped to fit a grid.",
    categoryCta: "Need {service} for your next project?",
    projectCta: "Have something like this in mind?",
    footerNote: "videography, video editing, motion graphics & graphic design.",
  },
  theme: {
    teal: "#00655f",
    accent: "#f08a3c",
  },
};

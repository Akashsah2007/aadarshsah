import type { CategorySlug } from "@/lib/categories";

/*
 * Placeholder projects so the layouts can be reviewed before real work is
 * uploaded. They are flagged `is_sample` and can be removed in one click from
 * Admin → Settings. Artwork lives in /public/samples and deliberately covers
 * several aspect ratios (2.39:1, 16:9, 9:16, 1:1, 4:5, 2:3).
 */

interface SampleMedia {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
}

interface SampleProject {
  slug: string;
  category: CategorySlug;
  title: string;
  type: string;
  summary: string;
  client: string;
  year: string;
  role: string;
  software: string[];
  details: Record<string, string>;
  featured?: boolean;
  collab?: boolean;
  media: SampleMedia[];
}

export const SAMPLE_PROJECTS: SampleProject[] = [
  {
    slug: "ridge-at-dusk",
    category: "videography",
    title: "Ridge at Dusk",
    type: "Short film",
    summary: "A quiet landscape piece filmed in the last twenty minutes of light.",
    client: "Personal project",
    year: "2025",
    role: "Director, camera operator, editor",
    software: ["DaVinci Resolve"],
    details: {
      objective: "Capture the feeling of a day ending in the hills, using nothing but natural light and patience.",
      visualConcept:
        "Wide anamorphic frames that let the landscape breathe, with one small human figure to give the scale meaning.",
      cameraApproach:
        "Locked-off tripod shots for the wides and slow handheld push-ins for the details. Everything filmed at 24 fps with a 180° shutter.",
      compositionLighting:
        "Horizon kept low in the frame so the sky carries the colour. Exposed for the highlights and let the ridge fall into silhouette.",
    },
    featured: true,
    media: [{ src: "/samples/ridge-at-dusk.svg", width: 2390, height: 1000, alt: "Silhouetted ridge at dusk with a lone figure" }],
  },
  {
    slug: "open-day-coverage",
    category: "videography",
    title: "Open Day Coverage",
    type: "Event coverage",
    summary: "Covering a full community open day — warm-ups, demos and the people in between.",
    client: "Gym community",
    year: "2025",
    role: "Videographer",
    software: ["DaVinci Resolve", "Adobe Premiere Pro"],
    details: {
      objective: "Document the day so the community could relive it and new members could see what the place feels like.",
      visualConcept: "Honest, energetic and close to the action — less polish, more presence.",
      cameraApproach: "Gimbal for movement through the crowd, a long lens for candid moments from the side.",
      compositionLighting: "Worked with the mixed indoor light instead of fighting it, framing faces against the brighter windows.",
    },
    collab: true,
    media: [{ src: "/samples/open-day.svg", width: 1920, height: 1080, alt: "Wide shot of a busy gym floor during an event" }],
  },
  {
    slug: "night-walk-reel",
    category: "video-editing",
    title: "Night Walk",
    type: "Vertical reel",
    summary: "A 30-second vertical edit built on rhythm, cut to the beat of the city at night.",
    client: "Personal project",
    year: "2025",
    role: "Editor & colorist",
    software: ["Adobe Premiere Pro", "DaVinci Resolve", "CapCut"],
    details: {
      purpose: "A short-form piece for social, designed to hold attention for the full loop.",
      storytelling: "One walk, start to finish — the edit follows the footsteps and lets the city reveal itself shot by shot.",
      editingApproach: "Built the cut on the music first, then laid shots onto the beat grid and trimmed for momentum.",
      pacing: "Fast match cuts in the first half, slowing into longer holds as the walk ends.",
      colorGrading: "Cool shadows with warm practical lights — a teal-and-amber night look kept subtle so skin tones stay natural.",
      soundDesign: "Footsteps, traffic and room tone layered under the track so the edit feels physical.",
    },
    featured: true,
    media: [{ src: "/samples/night-walk.svg", width: 1080, height: 1920, alt: "Vertical frame of a city street at night" }],
  },
  {
    slug: "strength-series",
    category: "video-editing",
    title: "Strength Series",
    type: "Training reel",
    summary: "A recurring reel format showing members, movement and progress.",
    client: "Gym community",
    year: "2024",
    role: "Editor",
    software: ["Adobe Premiere Pro", "CapCut"],
    details: {
      purpose: "Give the gym a consistent, recognisable reel format for social media.",
      storytelling: "Each episode follows one member through a session, ending on the final rep.",
      editingApproach: "A fixed structure — intro, build, peak, outro — so new episodes could be cut quickly.",
      pacing: "Speed ramps on the heavy lifts, hard cuts on the beat everywhere else.",
      colorGrading: "Punchy contrast with the gym's own colours kept consistent across episodes.",
      soundDesign: "Bar clanks and breath brought up in the mix at the peak moments.",
    },
    collab: true,
    media: [{ src: "/samples/strength-series.svg", width: 1080, height: 1920, alt: "Vertical frame of an athlete lifting a barbell" }],
  },
  {
    slug: "mark-in-motion",
    category: "motion-graphics",
    title: "Mark in Motion",
    type: "Logo animation",
    summary: "A five-second logo reveal built from the shapes inside the mark itself.",
    client: "Concept",
    year: "2025",
    role: "Motion designer",
    software: ["Adobe After Effects", "Adobe Illustrator"],
    details: {
      purpose: "An intro and outro sting that could sit at the start of every video.",
      creativeConcept: "The mark assembles itself from the same geometry it's made of — nothing added from outside.",
      motionStyle: "Snappy overshoot on the build, then a long ease-out into the hold.",
      typography: "Wordmark tracks in letter by letter once the symbol settles.",
      process: "Rebuilt the logo as shape layers in Illustrator, then keyframed and refined the curves in the graph editor.",
    },
    media: [{ src: "/samples/mark-in-motion.svg", width: 1080, height: 1080, alt: "Square frame of a geometric logo mid-animation" }],
  },
  {
    slug: "move-type-study",
    category: "motion-graphics",
    title: "Move",
    type: "Kinetic typography",
    summary: "A type-in-motion study where one word carries the whole piece.",
    client: "Personal project",
    year: "2024",
    role: "Motion designer",
    software: ["Adobe After Effects"],
    details: {
      purpose: "Explore how far a single word can go with only scale, timing and space.",
      creativeConcept: "The letters behave the way the word sounds — pushing, stretching and settling.",
      motionStyle: "Heavy, weighted easing with deliberate pauses between movements.",
      typography: "Condensed bold sans in two colours only, so the motion does all the talking.",
      process: "Timed everything to a spoken-word track, then built the animation phrase by phrase.",
    },
    featured: true,
    media: [{ src: "/samples/move-type.svg", width: 1920, height: 1080, alt: "Large letters spelling MOVE stretched across the frame" }],
  },
  {
    slug: "stronger-together",
    category: "graphic-design",
    title: "Stronger Together",
    type: "Poster series",
    summary: "A poster and social series announcing community events.",
    client: "Gym community",
    year: "2025",
    role: "Graphic designer",
    software: ["Adobe Photoshop", "Adobe Illustrator", "Canva"],
    details: {
      purpose: "Announce events clearly while building one recognisable visual identity across every post.",
      audience: "Current members and people in the area thinking about joining.",
      concept: "Bold type as the hero, with one strong action photo per poster.",
      inspiration: "Sports posters and editorial magazine covers.",
      colorType: "A two-colour palette with a condensed display face for headlines and a clean sans for details.",
      layout: "A fixed grid so new posters could be produced quickly without losing consistency.",
    },
    featured: true,
    collab: true,
    media: [
      { src: "/samples/stronger-together.svg", width: 1080, height: 1350, alt: "Poster reading Stronger Together" },
      { src: "/samples/stronger-together-square.svg", width: 1080, height: 1080, alt: "Square social version of the poster", caption: "Square cut for the feed" },
    ],
  },
  {
    slug: "festival-of-light",
    category: "graphic-design",
    title: "Festival of Light",
    type: "Event poster",
    summary: "A print and digital poster for a night-time festival.",
    client: "Concept",
    year: "2024",
    role: "Graphic designer",
    software: ["Adobe Illustrator", "Adobe Photoshop"],
    details: {
      purpose: "Make the date and place unmissable from across a street.",
      audience: "Families and young people in the city.",
      concept: "Light radiating from a single point, like a lamp being lit.",
      inspiration: "Mid-century travel posters and festival lamps.",
      colorType: "Deep background with warm highlights; a heavy display face for the title.",
      layout: "Centred composition with the information block anchored at the bottom.",
    },
    media: [{ src: "/samples/festival-of-light.svg", width: 1000, height: 1500, alt: "Tall poster with radiating light and festival title" }],
  },
];

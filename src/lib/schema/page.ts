import { z } from "zod";

export const HeroSectionSchema = z.object({
  headline: z.string().default("Pittsburgh's High-Energy Mobile Brass & Drum Powerhouse"),
  subheadline: z.string().default("Parades, festivals, and unforgettable acoustic street brass revelry."),
  ctaText: z.string().default("Book the Band"),
  ctaHref: z.string().default("/book"),
  secondaryCtaText: z.string().default("Upcoming Shows"),
  secondaryCtaHref: z.string().default("/gigs"),
  badgeText: z.string().default("Acoustic Brass & Drums"),
  backgroundImageUrl: z.string().default(""),
});

export const RichTextSectionSchema = z.object({
  title: z.string().default(""),
  body: z.string().default(""),
  alignment: z.enum(["left", "center"]).default("left"),
  stylePreset: z.enum(["standard", "callout", "prose_card"]).default("standard"),
});

export const MediaHighlightSectionSchema = z.object({
  title: z.string().default("Live in Action"),
  description: z.string().default("Catch the raw energy of the brass line and drum battery marching the streets."),
  mediaType: z.enum(["youtube", "image"]).default("youtube"),
  url: z.string().default("https://www.youtube.com/watch?v=v0x-fut30wE"),
  caption: z.string().default("Greenfield Holiday Parade Performance"),
});

export const FeatureItemSchema = z.object({
  icon: z.string().default("Music"),
  title: z.string().default(""),
  description: z.string().default(""),
  ctaText: z.string().default(""),
  ctaHref: z.string().default(""),
});

export const FeaturesSectionSchema = z.object({
  title: z.string().default("Why Book the Eagleburger Band?"),
  subtitle: z.string().default("Mobile, acoustic, and always electrifying."),
  items: z.array(FeatureItemSchema).default(() => [
    {
      icon: "Zap",
      title: "100% Mobile & Acoustic",
      description: "No stage, cables, or outlets required. We march, dance, and blow the roof off anywhere.",
      ctaText: "",
      ctaHref: "",
    },
    {
      icon: "Drum",
      title: "Full Brass & Drumline Battery",
      description: "Sousaphones, trombones, trumpets, saxes, and pounding drums that move the crowd.",
      ctaText: "",
      ctaHref: "",
    },
    {
      icon: "Users",
      title: "Community & Event Focused",
      description: "Parades, street fairs, block parties, weddings, and corporate celebrations.",
      ctaText: "",
      ctaHref: "",
    },
  ]),
});

export const GigFeedPreviewSectionSchema = z.object({
  title: z.string().default("Upcoming Performances"),
  subtitle: z.string().default("Catch the Eagleburger Band live on the streets and stages of Pittsburgh"),
  maxItems: z.number().default(3),
  showVenueAddress: z.boolean().default(true),
  showTicketLinks: z.boolean().default(true),
  ctaText: z.string().default("View Full Performance Schedule"),
  ctaHref: z.string().default("/gigs"),
});

export const BookingFormSectionSchema = z.object({
  headline: z.string().default("Book the Eagleburger Band"),
  subheadline: z.string().default("Bring mobile acoustic brass and high-energy drumline grooves to your festival, parade, or celebration."),
  badgeText: z.string().default("Direct Event Inquiry"),
  defaultEventType: z.string().default("Community Parade & Festival"),
  buttonText: z.string().default("Submit Booking Inquiry"),
});

export const TestimonialItemSchema = z.object({
  quote: z.string().default(""),
  author: z.string().default(""),
  roleOrEvent: z.string().default(""),
  rating: z.number().default(5),
  avatarUrl: z.string().default(""),
  tag: z.string().default("Community Event"),
});

export const TestimonialsSectionSchema = z.object({
  title: z.string().default("What Organizers & Audiences Say"),
  subtitle: z.string().default("From parade routes to street festivals, hear the crowd reaction."),
  items: z.array(TestimonialItemSchema).default(() => [
    {
      quote: "The Eagleburger Band brought unmatched energy to our parade. People were dancing in the streets!",
      author: "Sarah M.",
      roleOrEvent: "Community Festival Coordinator",
      rating: 5,
      avatarUrl: "",
      tag: "Parade",
    },
    {
      quote: "Completely acoustic and mobile. They marched right through the crowd and blew everyone away.",
      author: "David R.",
      roleOrEvent: "Art Festival Director",
      rating: 5,
      avatarUrl: "",
      tag: "Street Festival",
    },
  ]),
});

export const FaqItemSchema = z.object({
  question: z.string().default(""),
  answer: z.string().default(""),
  category: z.string().default("General"),
});

export const FaqSectionSchema = z.object({
  title: z.string().default("Frequently Asked Questions"),
  subtitle: z.string().default("Everything you need to know about booking and performance logistics."),
  items: z.array(FaqItemSchema).default(() => [
    {
      question: "Do you need electrical outlets or a stage?",
      answer: "None! The Eagleburger Band is 100% mobile and acoustic. We perform anywhere — streets, lawns, pavilions, stairwells, and parade routes.",
      category: "Logistics",
    },
    {
      question: "How large is the ensemble?",
      answer: "We typically march with 15 to 25 musicians featuring full brass (trumpets, trombones, sousaphones, saxophones) and a high-impact drumline battery.",
      category: "Ensemble",
    },
    {
      question: "How far in advance should we book?",
      answer: "For summer parades and festival weekends, booking 2 to 6 months in advance is recommended. However, we always welcome inquiries for upcoming events.",
      category: "Booking",
    },
  ]),
});

export const CtaBannerSectionSchema = z.object({
  headline: z.string().default("Ready to Bring Unstoppable Brass Energy to Your Event?"),
  subheadline: z.string().default("Inquire today to check musician availability, rates, and custom parade setlists."),
  buttonText: z.string().default("Book the Band Now"),
  buttonHref: z.string().default("/book"),
  buttonStyle: z.enum(["solid-yellow", "white", "outline"]).default("solid-yellow"),
  secondaryButtonText: z.string().default("View Schedule"),
  secondaryButtonHref: z.string().default("/gigs"),
  secondaryButtonStyle: z.enum(["solid-yellow", "white", "outline"]).default("outline"),
  badgeText: z.string().default("Live Street Brass"),
  variant: z.enum(["primary", "dark", "gradient", "forest"]).default("primary"),
});

export const StatsMetricSchema = z.object({
  value: z.string().default("100%"),
  label: z.string().default("Acoustic & Mobile"),
  description: z.string().default("Zero wires or power needed"),
  icon: z.string().default("Award"),
});

export const StatsCounterSectionSchema = z.object({
  title: z.string().default("By the Numbers"),
  subtitle: z.string().default("Pittsburgh's most dynamic street brass sound."),
  metrics: z.array(StatsMetricSchema).default(() => [
    { value: "100%", label: "Acoustic & Mobile", description: "Zero cables or outlets required", icon: "Award" },
    { value: "50+", label: "Parades & Festivals", description: "Across Western Pennsylvania", icon: "Calendar" },
    { value: "25+", label: "Active Musicians", description: "Horns, saxes, sousaphones & battery", icon: "Users" },
    { value: "10K+", label: "Smiles Brought", description: "Dancing crowds at every downbeat", icon: "Sparkles" },
  ]),
});

export const AuditionCalloutSectionSchema = z.object({
  title: z.string().default("Musician Auditions & Applications"),
  description: z.string().default("Are you a brass player or battery drummer interested in performing with the band?"),
  buttonText: z.string().default("Audition With Us →"),
  buttonHref: z.string().default("/join"),
  badgeText: z.string().default(""),
});

export const IntakeCardsSectionSchema = z.object({
  badgeText: z.string().default("Connect & Collaborate"),
  headline: z.string().default("How Can We Help You?"),
  subheadline: z.string().default("Whether you are coordinating a city parade, sharing your reaction from the sidewalk, or reaching out for press and partnerships, choose an intake path below."),
});

export const AuditionFormSectionSchema = z.object({
  headline: z.string().default("Audition for the Eagleburger Band"),
  subheadline: z.string().default("Do you play brass or battery percussion? Submit an application to march, groove, and blow the roof off Pittsburgh's streets with our brass and drum battery."),
  badgeText: z.string().default("Musician Recruitment & Auditions"),
  buttonText: z.string().default("Submit Audition Request"),
  compact: z.boolean().default(false),
});

export const ContactFormSectionSchema = z.object({
  headline: z.string().default("Contact the Eagleburger Band"),
  subheadline: z.string().default("Have a question about our community appearances, press inquiries, merchandise, or general feedback? Send us a message and our team will get back to you."),
  badgeText: z.string().default("Get in Touch"),
  buttonText: z.string().default("Send Message"),
});

export const PublicGiftsSectionSchema = z.object({
  title: z.string().default("Band Gifts & Community Philanthropy"),
  subtitle: z.string().default("A portion of performance proceeds is awarded as Band Gifts to grassroots organizations across Western Pennsylvania."),
  badgeText: z.string().default("Band Gifts in Action"),
  showCategoryFilter: z.boolean().default(true),
  showSearch: z.boolean().default(true),
  showAmountsIfAllowed: z.boolean().default(true),
  maxItems: z.number().default(12),
  ctaText: z.string().default("Explore All Community Giving"),
  ctaHref: z.string().default("/giving"),
});

export type PublicGiftsSection = z.infer<typeof PublicGiftsSectionSchema>;

export const SectionTypeEnum = z.enum([
  "hero",
  "rich_text",
  "media_highlight",
  "features",
  "gig_feed_preview",
  "booking_form",
  "testimonials",
  "faq",
  "cta_banner",
  "stats_counter",
  "audition_callout",
  "intake_cards",
  "audition_form",
  "contact_form",
  "public_gifts",
]);

export const ContentSectionSchema = z.object({
  id: z.string(),
  type: SectionTypeEnum,
  order: z.number().default(0),
  isVisible: z.boolean().default(true),
  background: z.enum(["default", "surface", "gradient", "muted"]).default("default"),
  padding: z.enum(["compact", "standard", "generous"]).default("standard"),
  hero: HeroSectionSchema.optional(),
  richText: RichTextSectionSchema.optional(),
  mediaHighlight: MediaHighlightSectionSchema.optional(),
  features: FeaturesSectionSchema.optional(),
  gigFeedPreview: GigFeedPreviewSectionSchema.optional(),
  bookingForm: BookingFormSectionSchema.optional(),
  testimonials: TestimonialsSectionSchema.optional(),
  faq: FaqSectionSchema.optional(),
  ctaBanner: CtaBannerSectionSchema.optional(),
  statsCounter: StatsCounterSectionSchema.optional(),
  auditionCallout: AuditionCalloutSectionSchema.optional(),
  intakeCards: IntakeCardsSectionSchema.optional(),
  auditionForm: AuditionFormSectionSchema.optional(),
  contactForm: ContactFormSectionSchema.optional(),
  publicGifts: PublicGiftsSectionSchema.optional(),
});

export const PageSeoSchema = z.object({
  metaTitle: z.string().default(""),
  metaDescription: z.string().default(""),
  keywords: z.string().default(""),
  ogImageUrl: z.string().default(""),
  ogType: z.enum(["website", "article", "music.band"]).default("website"),
  canonicalUrl: z.string().default(""),
  noIndex: z.boolean().default(false),
  noFollow: z.boolean().default(false),
  structuredDataType: z.enum(["none", "MusicGroup", "WebPage", "Event", "custom"]).default("WebPage"),
  structuredDataJson: z.string().default(""),
});

export const PageHeaderImageSchema = z.object({
  imageUrl: z.string().default(""),
  altText: z.string().default(""),
  overlayOpacity: z.number().min(0).max(100).default(50),
  headlineAlignment: z.enum(["left", "center", "right"]).default("center"),
  heightPreset: z.enum(["compact", "standard", "cinematic"]).default("standard"),
  verticalPosition: z.number().min(0).max(100).default(50), // 0% = Top, 50% = Middle, 100% = Bottom
  badgeText: z.string().default(""),
  customTitle: z.string().default(""),
  customSubtitle: z.string().default(""),
  textDropShadow: z.boolean().default(false),
});

export const ContentPageSchema = z.object({
  id: z.string().default("home"),
  slug: z.string().default("home"),
  title: z.string().default("Home"),
  description: z.string().default("The Official Website of the Eagleburger Band"),
  isPublished: z.boolean().default(true),
  headerImage: PageHeaderImageSchema.default(() => PageHeaderImageSchema.parse({})),
  seo: PageSeoSchema.default(() => PageSeoSchema.parse({})),
  sections: z.array(ContentSectionSchema).default(() => []),
  schemaVersion: z.number().default(1),
  createdAt: z.string().default(() => new Date().toISOString()),
  updatedAt: z.string().default(() => new Date().toISOString()),
});

export type SectionType = z.infer<typeof SectionTypeEnum>;
export type ContentSection = z.infer<typeof ContentSectionSchema>;
export type PageSeo = z.infer<typeof PageSeoSchema>;
export type PageHeaderImage = z.infer<typeof PageHeaderImageSchema>;
export type ContentPage = z.infer<typeof ContentPageSchema>;

export const SYSTEM_PAGE_IDS = [
  "home",
  "gigs",
  "book",
  "join",
  "testimonials",
  "giving",
  "contact",
] as const;

export type SystemPageId = (typeof SYSTEM_PAGE_IDS)[number];

export const DEFAULT_SYSTEM_PAGES: Record<SystemPageId, ContentPage> = {
  home: ContentPageSchema.parse({
    id: "home",
    slug: "home",
    title: "Home",
    description: "The Eagleburger Band brings high-energy acoustic street brass and drum powerhouse excitement to parades, festivals, and celebrations across Western PA.",
    isPublished: true,
    headerImage: {
      imageUrl: "",
      altText: "",
      overlayOpacity: 55,
      headlineAlignment: "center",
      heightPreset: "cinematic",
      badgeText: "Acoustic Brass & Percussion Battery",
      customTitle: "EAGLEBURGER BAND",
      customSubtitle: "Pittsburgh's High-Energy Mobile Brass & Drum Powerhouse",
      verticalPosition: 50,
    },
    seo: {
      metaTitle: "Eagleburger Band | Pittsburgh High-Energy Street Brass",
      metaDescription: "The Eagleburger Band brings high-energy acoustic street brass and drum powerhouse excitement to parades, festivals, and celebrations across Western PA.",
      keywords: "brass band, pittsburgh street music, mobile brass, parade band, live music pittsburgh",
      structuredDataType: "MusicGroup",
    },
    sections: [
      {
        id: "sec_hero",
        type: "hero",
        order: 1,
        hero: {
          headline: "Pittsburgh's High-Energy Street Brass & Drum Powerhouse",
          subheadline: "Unstoppable brass fanfares, infectious street percussion, and high-stepping street revelry across Western Pennsylvania.",
          ctaText: "Book the Band",
          ctaHref: "/book",
          secondaryCtaText: "Upcoming Shows",
          secondaryCtaHref: "/gigs",
          badgeText: "Acoustic Brass & Drums",
          backgroundImageUrl: "",
        },
      },
      {
        id: "sec_media",
        type: "media_highlight",
        order: 2,
        mediaHighlight: {
          title: "Live on the March",
          description: "Watch the Eagleburger Band bring the energy to Millvale Music Festival - possibly for the last time!",
          mediaType: "youtube",
          url: "https://www.youtube.com/watch?v=dNK6hFhC-D8",
          caption: "2025 Millvale Music Festival — Brass & Battery & Fire in the Ravine",
        },
      },
      {
        id: "sec_features",
        type: "features",
        order: 3,
        features: {
          title: "Why Book the Eagleburger Band?",
          subtitle: "Mobile, acoustic, and always electrifying.",
          items: [
            {
              icon: "Zap",
              title: "100% Mobile & Acoustic",
              description: "No stage, cables, generators, or PA systems required. We play while marching, dancing, and mingling directly with crowds.",
            },
            {
              icon: "Music",
              title: "Massive Brass & Drumline Sound",
              description: "Sousaphones, trombones, trumpets, saxophones, and marching drums delivering high-decibel acoustic excitement.",
            },
            {
              icon: "Calendar",
              title: "Parades, Festivals & Celebrations",
              description: "Civic parades, street festivals, beer gardens, wedding send-offs, and community block parties across Western PA.",
            },
          ],
        },
      },
      {
        id: "sec_gig_feed",
        type: "gig_feed_preview",
        order: 4,
        gigFeedPreview: {
          title: "Upcoming Performances",
          subtitle: "Catch the Eagleburger Band live on the streets and stages of Pittsburgh",
          maxItems: 3,
          showVenueAddress: true,
          showTicketLinks: true,
          ctaText: "View Full Performance Schedule",
          ctaHref: "/gigs",
        },
      },
      {
        id: "sec_intake_cards",
        type: "intake_cards",
        order: 5,
        isVisible: true,
        intakeCards: {
          badgeText: "Connect & Collaborate",
          headline: "How Can We Help You?",
          subheadline: "Whether you are coordinating a city parade, sharing your reaction from the sidewalk, or reaching out for press and partnerships, choose an intake path below.",
        },
      },
      {
        id: "sec_audition_callout",
        type: "audition_callout",
        order: 6,
        isVisible: true,
        auditionCallout: {
          title: "Musician Auditions & Applications",
          description: "Are you a brass player or battery drummer interested in performing with the band?",
          buttonText: "Audition With Us →",
          buttonHref: "/join",
          badgeText: "",
        },
      },
    ],
  }),

  gigs: ContentPageSchema.parse({
    id: "gigs",
    slug: "gigs",
    title: "Performances",
    description: "Parades, street rallies, outdoor festivals, and community celebrations across the Greater Pittsburgh area. All acoustic, high-decibel, and open to the public.",
    isPublished: true,
    headerImage: {
      imageUrl: "",
      altText: "",
      overlayOpacity: 60,
      headlineAlignment: "center",
      heightPreset: "standard",
      badgeText: "Live Performance Schedule",
      customTitle: "Where to Catch the Band",
      customSubtitle: "Parades, street rallies, outdoor festivals, and community celebrations across Greater Pittsburgh.",
      verticalPosition: 50,
    },
    seo: {
      metaTitle: "Live Performances & Shows | Eagleburger Band Pittsburgh",
      metaDescription: "Find upcoming parade appearances, street festivals, and civic performances with the Eagleburger Band across Western Pennsylvania.",
      keywords: "eagleburger shows, brass band schedule, pittsburgh parade band, live outdoor music",
      structuredDataType: "Event",
    },
    sections: [
      {
        id: "sec_gigs_booking_cta",
        type: "cta_banner",
        order: 1,
        isVisible: true,
        background: "surface",
        padding: "standard",
        ctaBanner: {
          headline: "Want Eagleburger at Your Parade or Festival?",
          subheadline: "We bring high-decibel horns, drum cadences, and street choreography to events across Western PA. Let our gig manager know about your date!",
          badgeText: "Event Coordination",
          buttonText: "Request Booking Availability",
          buttonHref: "/book",
          buttonStyle: "solid-yellow",
          variant: "primary",
        },
      },
    ],
  }),

  book: ContentPageSchema.parse({
    id: "book",
    slug: "book",
    title: "Book the Band",
    description: "Bring mobile acoustic brass and high-energy drumline grooves to your festival, parade, or celebration. Inquire directly with band management.",
    isPublished: true,
    headerImage: {
      imageUrl: "",
      altText: "",
      overlayOpacity: 65,
      headlineAlignment: "center",
      heightPreset: "standard",
      badgeText: "Direct Event Booking",
      customTitle: "Book the Eagleburger Band",
      customSubtitle: "Tell us about your event. We will check band availability, outline performance options, and follow up promptly.",
      verticalPosition: 50,
    },
    seo: {
      metaTitle: "Book the Band | Eagleburger Band Pittsburgh Event Inquiries",
      metaDescription: "Inquire about booking the Eagleburger Band for parades, festivals, block parties, weddings, and celebrations across Western Pennsylvania.",
      keywords: "hire brass band, parade entertainment booking, mobile drumline, event band pittsburgh",
      structuredDataType: "WebPage",
    },
    sections: [
      {
        id: "sec_book_form",
        type: "booking_form",
        order: 1,
        isVisible: true,
        background: "surface",
        padding: "standard",
        bookingForm: {
          headline: "Book the Eagleburger Band",
          subheadline: "Tell us about your event. We will check band availability, outline performance options, and follow up promptly.",
          badgeText: "Direct Event Inquiry",
          defaultEventType: "Community Parade & Festival",
          buttonText: "Submit Booking Request",
        },
      },
      {
        id: "sec_book_faq",
        type: "faq",
        order: 2,
        isVisible: true,
        background: "default",
        padding: "standard",
        faq: {
          title: "Booking & Event Coordination FAQ",
          subtitle: "Everything you need to know about booking the band for your parade, festival, or gathering.",
          items: [
            {
              question: "What equipment or power does the band require?",
              answer: "Zero electrical power, amplifiers, or sound systems are needed! The Eagleburger Band is 100% acoustic and mobile, performing while marching, dancing, or stationary.",
              category: "Logistics",
            },
            {
              question: "How far in advance should we inquire?",
              answer: "For major holiday parades (St. Patrick's Day, Memorial Day, 4th of July, Halloween) we recommend inquiring 2–4 months in advance. For community events and private parties, 3–6 weeks is usually sufficient.",
              category: "Scheduling",
            },
            {
              question: "How long can the band perform?",
              answer: "We typically perform parade routes (1–2 miles) or festival sets ranging from 30 to 75 minutes of high-energy continuous brass and percussion music.",
              category: "Performance",
            },
          ],
        },
      },
    ],
  }),

  join: ContentPageSchema.parse({
    id: "join",
    slug: "join",
    title: "Join the Band",
    description: "Do you play brass or battery percussion? We are always looking for passionate, energetic musicians to blow the roof off Pittsburgh's streets, parades, and festivals.",
    isPublished: true,
    headerImage: {
      imageUrl: "",
      altText: "",
      overlayOpacity: 60,
      headlineAlignment: "center",
      heightPreset: "standard",
      badgeText: "Musician Recruitment & Auditions",
      customTitle: "Join the Eagleburger Band",
      customSubtitle: "March, groove, and blow the roof off Pittsburgh's streets with our brass and drum battery.",
      verticalPosition: 50,
    },
    seo: {
      metaTitle: "Join the Band / Auditions | Eagleburger Band Pittsburgh",
      metaDescription: "Audition and musician recruitment for the Eagleburger Band. Looking for sousaphones, trombones, trumpets, saxophones, and battery percussionists.",
      keywords: "join brass band, marching auditions pittsburgh, drumline auditions, brass players wanted",
      structuredDataType: "WebPage",
    },
    sections: [
      {
        id: "sec_join_highlights",
        type: "features",
        order: 1,
        isVisible: true,
        background: "default",
        padding: "compact",
        features: {
          title: "Why March With Eagleburger?",
          subtitle: "Mobile acoustic excitement, camaraderie, and infectious brass energy.",
          items: [
            {
              icon: "Layers",
              title: "100% Acoustic & Mobile",
              description: "No cords, amps, or stages. We march through crowds, dance down streets, and perform in dynamic open-air spaces across Western PA.",
            },
            {
              icon: "Calendar",
              title: "Rehearsals & Gigs",
              description: "Weekly sectionals and full ensemble rehearsals in Pittsburgh. Gigs range from major holiday parades to art walks and private bashes.",
            },
            {
              icon: "Award",
              title: "Welcoming Culture",
              description: "From former college marching band vets to seasoned brass players and street drummers, we value camaraderie, groove, and heart.",
            },
          ],
        },
      },
      {
        id: "sec_join_form",
        type: "audition_form",
        order: 2,
        isVisible: true,
        background: "surface",
        padding: "standard",
        auditionForm: {
          headline: "Audition Application",
          subheadline: "Tell us about your musical background and what section you want to rock with.",
          badgeText: "Musician Recruitment",
          buttonText: "Submit Audition Request",
          compact: false,
        },
      },
      {
        id: "sec_join_faq",
        type: "faq",
        order: 3,
        isVisible: true,
        background: "default",
        padding: "compact",
        faq: {
          title: "Auditions & Membership FAQ",
          subtitle: "Common questions about auditioning and playing with the Eagleburger Band.",
          items: [
            {
              question: "What instruments do you accept?",
              answer: "Sousaphones, tubas, trombones, trumpets, mellophones/horns, saxophones (alto, tenor, bari), and marching battery percussion (snare, bass, quads, cymbals).",
              category: "Instrumentation",
            },
            {
              question: "What is the rehearsal commitment?",
              answer: "We rehearse weekly during parade seasons in the Pittsburgh area, plus additional sectional rehearsals as needed.",
              category: "Commitment",
            },
            {
              question: "Do I need to own my own instrument?",
              answer: "Most brass players bring their own horns. The band maintains a limited inventory of percussion equipment and sousaphones for active performing members.",
              category: "Gear",
            },
          ],
        },
      },
    ],
  }),

  testimonials: ContentPageSchema.parse({
    id: "testimonials",
    slug: "testimonials",
    title: "Testimonials",
    description: "From thunderous street parades to festival stages and private parties, here is what event organizers and spectators have to say about the Eagleburger Band.",
    isPublished: true,
    headerImage: {
      imageUrl: "",
      altText: "",
      overlayOpacity: 60,
      headlineAlignment: "center",
      heightPreset: "standard",
      badgeText: "Audience & Client Reviews",
      customTitle: "What People Say",
      customSubtitle: "From thunderous street parades to festival stages and private parties, here is what event organizers have to say.",
      verticalPosition: 50,
    },
    seo: {
      metaTitle: "Testimonials & Reviews | Eagleburger Band Pittsburgh",
      metaDescription: "Read real client reviews and audience feedback from parade coordinators, festival directors, and party hosts who booked the Eagleburger Band.",
      keywords: "eagleburger band reviews, parade band testimonials, event entertainment reviews",
      structuredDataType: "WebPage",
    },
    sections: [
      {
        id: "sec_testimonials_cta",
        type: "cta_banner",
        order: 1,
        isVisible: true,
        background: "surface",
        padding: "standard",
        ctaBanner: {
          headline: "Bring This Unforgettable Energy to Your Event",
          subheadline: "Join dozens of satisfied festival directors, parade committees, and party hosts across Western Pennsylvania.",
          badgeText: "Direct Event Booking",
          buttonText: "Check Band Availability",
          buttonHref: "/book",
          buttonStyle: "solid-yellow",
          secondaryButtonText: "View Schedule",
          secondaryButtonHref: "/gigs",
          variant: "primary",
        },
      },
    ],
  }),

  giving: ContentPageSchema.parse({
    id: "giving",
    slug: "giving",
    title: "Community Giving",
    description: "A portion of our performance proceeds is donated to grassroots organizations making Pittsburgh a healthier, more vibrant, and more musical place for everyone.",
    isPublished: true,
    headerImage: {
      imageUrl: "",
      altText: "",
      overlayOpacity: 60,
      headlineAlignment: "center",
      heightPreset: "standard",
      badgeText: "Philanthropy & Regional Support",
      customTitle: "Music on the Streets, Support in the Community",
      customSubtitle: "A portion of our performance proceeds is donated to grassroots organizations across Western Pennsylvania.",
      verticalPosition: 50,
    },
    seo: {
      metaTitle: "Community Giving & Philanthropy | Eagleburger Band",
      metaDescription: "Learn about the Eagleburger Band's charitable contributions and community giving initiatives supporting regional causes in Pittsburgh.",
      keywords: "community giving, charity band, music philanthropy, grassroots pittsburgh support",
      structuredDataType: "WebPage",
    },
    sections: [
      {
        id: "sec_giving_public_gifts",
        type: "public_gifts",
        order: 1,
        isVisible: true,
        background: "default",
        padding: "standard",
        publicGifts: {
          title: "Band Gifts & Community Philanthropy",
          subtitle: "A portion of performance proceeds is awarded as Band Gifts to grassroots organizations across Western Pennsylvania.",
          badgeText: "Band Gifts in Action",
          showCategoryFilter: true,
          showSearch: true,
          showAmountsIfAllowed: true,
          maxItems: 24,
          ctaText: "Book Band for a Benefit",
          ctaHref: "/book",
        },
      },
      {
        id: "sec_giving_cta_benefit",
        type: "cta_banner",
        order: 2,
        isVisible: true,
        background: "surface",
        padding: "standard",
        ctaBanner: {
          headline: "Support These Worthy Causes Directly",
          subheadline: "We invite our fans, parade attendees, and community partners to get involved. Volunteer your time or contribute directly to these inspiring Pittsburgh non-profits.",
          badgeText: "Join the Movement",
          buttonText: "Book Band for a Benefit",
          buttonHref: "/book",
          buttonStyle: "solid-yellow",
          variant: "primary",
        },
      },
      {
        id: "sec_giving_cta_suggest",
        type: "cta_banner",
        order: 3,
        isVisible: true,
        background: "default",
        padding: "standard",
        ctaBanner: {
          headline: "Know an Inspiring Grassroots Cause?",
          subheadline: "We are always looking to partner with worthy non-profits, youth music programs, and community initiatives across Pittsburgh.",
          badgeText: "Community Partnerships",
          buttonText: "Connect with Management",
          buttonHref: "/contact",
          buttonStyle: "outline",
          variant: "dark",
        },
      },
    ],
  }),

  contact: ContentPageSchema.parse({
    id: "contact",
    slug: "contact",
    title: "Contact Us",
    description: "Have a question about our community appearances, press inquiries, merchandise, or general feedback? Send us a message and our team will get back to you.",
    isPublished: true,
    headerImage: {
      imageUrl: "",
      altText: "",
      overlayOpacity: 60,
      headlineAlignment: "center",
      heightPreset: "standard",
      badgeText: "Get in Touch",
      customTitle: "Contact the Eagleburger Band",
      customSubtitle: "Have questions about appearances, press inquiries, merchandise, or general feedback? Reach out directly.",
      verticalPosition: 50,
    },
    seo: {
      metaTitle: "Contact the Band | Eagleburger Band Pittsburgh",
      metaDescription: "Contact the Eagleburger Band management for press inquiries, general questions, media requests, or community collaborations.",
      keywords: "contact eagleburger band, pittsburgh brass band contact, band management email",
      structuredDataType: "WebPage",
    },
    sections: [
      {
        id: "sec_contact_paths",
        type: "features",
        order: 1,
        isVisible: true,
        background: "default",
        padding: "compact",
        features: {
          title: "Need Quick Answers?",
          subtitle: "Choose an intake path below for faster turnaround.",
          items: [
            {
              icon: "Calendar",
              title: "Book the Band",
              description: "Planning a parade, street festival, wedding, or block party? Request booking dates and pricing directly.",
              ctaText: "Book the Band",
              ctaHref: "/book",
            },
            {
              icon: "Music",
              title: "Musician Auditions",
              description: "Brass musician or percussionist looking to play with us? Check our audition process and submit an application.",
              ctaText: "Apply to Audition",
              ctaHref: "/join",
            },
            {
              icon: "Sparkles",
              title: "Client & Fan Reviews",
              description: "Share feedback from a recent show or read testimonials from parade and festival organizers.",
              ctaText: "Read & Share Reviews",
              ctaHref: "/testimonials",
            },
          ],
        },
      },
      {
        id: "sec_contact_form",
        type: "contact_form",
        order: 2,
        isVisible: true,
        background: "surface",
        padding: "standard",
        contactForm: {
          headline: "Send Us a Message",
          subheadline: "Have questions about band merchandise, media requests, or general inquiries? Send our coordination team a note.",
          badgeText: "Direct Band Contact",
          buttonText: "Send Message",
        },
      },
    ],
  }),
};

export const DEFAULT_SYSTEM_PAGES_LIST: ContentPage[] = Object.values(DEFAULT_SYSTEM_PAGES);

const LEGACY_CONTACT_PATH_CTAS: Record<
  string,
  { ctaText: string; ctaHref: string; legacyDescription: string; cleanDescription: string }
> = {
  "/book": {
    ctaText: "Book the Band",
    ctaHref: "/book",
    legacyDescription:
      "Planning a parade, street festival, wedding, or block party? Request booking dates and pricing directly at /book.",
    cleanDescription:
      "Planning a parade, street festival, wedding, or block party? Request booking dates and pricing directly.",
  },
  "/join": {
    ctaText: "Apply to Audition",
    ctaHref: "/join",
    legacyDescription:
      "Brass musician or percussionist looking to play with us? Check our audition process and submit an application at /join.",
    cleanDescription:
      "Brass musician or percussionist looking to play with us? Check our audition process and submit an application.",
  },
  "/testimonials": {
    ctaText: "Read & Share Reviews",
    ctaHref: "/testimonials",
    legacyDescription:
      "Share feedback from a recent show or read testimonials from parade and festival organizers at /testimonials.",
    cleanDescription:
      "Share feedback from a recent show or read testimonials from parade and festival organizers.",
  },
};

/**
 * Ensures pre-existing Firestore `content_pages/contact` documents that saved
 * `sec_contact_paths` before feature item CTA fields existed receive their
 * respective `/book`, `/join`, and `/testimonials` CTA buttons automatically.
 */
export function hydrateContactPathCtas(sections: ContentSection[]): ContentSection[] {
  let anyChanged = false;
  const nextSections = sections.map((section) => {
    if (section.id !== "sec_contact_paths" || section.type !== "features" || !section.features?.items) {
      return section;
    }

    let changed = false;
    const updatedItems = section.features.items.map((item) => {
      if (item.ctaHref?.trim()) return item;

      const titleLower = (item.title || "").toLowerCase();
      const descLower = (item.description || "").toLowerCase();

      let matchedKey: "/book" | "/join" | "/testimonials" | null = null;
      if (descLower.includes("/book") || titleLower.includes("book")) {
        matchedKey = "/book";
      } else if (descLower.includes("/join") || titleLower.includes("audition") || titleLower.includes("join")) {
        matchedKey = "/join";
      } else if (descLower.includes("/testimonials") || titleLower.includes("review") || titleLower.includes("testimonial")) {
        matchedKey = "/testimonials";
      }

      if (!matchedKey) return item;

      const preset = LEGACY_CONTACT_PATH_CTAS[matchedKey];
      changed = true;
      return {
        ...item,
        description:
          item.description?.trim() === preset.legacyDescription
            ? preset.cleanDescription
            : item.description,
        ctaText: item.ctaText?.trim() || preset.ctaText,
        ctaHref: preset.ctaHref,
      };
    });

    if (!changed) return section;
    anyChanged = true;
    return {
      ...section,
      features: {
        ...section.features,
        items: updatedItems,
      },
    };
  });

  return anyChanged ? nextSections : sections;
}


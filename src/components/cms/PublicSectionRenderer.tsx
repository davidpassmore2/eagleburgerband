"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { DocumentData } from "firebase/firestore";
import { ContentSection } from "@/lib/schema/page";
import { sanitizeHtml } from "@/components/cms/WysiwygEditor";
import BookingFormSection from "@/components/public/BookingFormSection";
import IntakeCardsSection from "@/components/public/IntakeCardsSection";
import AuditionFormSection from "@/components/public/AuditionFormSection";
import ContactFormSection from "@/components/public/ContactFormSection";
import { 
  Sparkles, 
  Send, 
  Calendar, 
  Music, 
  Zap, 
  Drum, 
  Users, 
  ArrowRight, 
  Star, 
  ChevronDown, 
  MapPin,
  HelpCircle,
  Quote,
  Award,
  Flame,
  Volume2,
  Heart,
  HeartHandshake,
  Clock,
  Music2,
  Gift,
  ExternalLink,
} from "lucide-react";
import { PublicBeneficiary } from "@/lib/schema/donation";

const ICON_MAP: Record<string, React.ReactNode> = {
  Zap: <Zap className="w-6 h-6 text-yellow-400" />,
  Music: <Music className="w-6 h-6 text-yellow-400" />,
  Drum: <Drum className="w-6 h-6 text-yellow-400" />,
  Users: <Users className="w-6 h-6 text-yellow-400" />,
  Calendar: <Calendar className="w-6 h-6 text-yellow-400" />,
  Sparkles: <Sparkles className="w-6 h-6 text-yellow-400" />,
  Award: <Award className="w-6 h-6 text-yellow-400" />,
  Flame: <Flame className="w-6 h-6 text-yellow-400" />,
  Volume2: <Volume2 className="w-6 h-6 text-yellow-400" />,
  Heart: <Heart className="w-6 h-6 text-yellow-400" />,
  Clock: <Clock className="w-6 h-6 text-yellow-400" />,
  MapPin: <MapPin className="w-6 h-6 text-yellow-400" />,
};

interface PublicGigSummary {
  id: string;
  date: string;
  title: string;
  venue: string;
  city: string;
  admission: string;
}

function getSafeHref(href?: string): string | null {
  const trimmed = href?.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:")
  ) {
    return trimmed;
  }
  return null;
}

function getEmbedUrl(url: string) {
  if (url.includes("watch?v=")) {
    const id = url.split("watch?v=")[1]?.split("&")[0];
    return `https://www.youtube-nocookie.com/embed/${id}`;
  }
  if (url.includes("youtu.be/")) {
    const id = url.split("youtu.be/")[1]?.split("?")[0];
    return `https://www.youtube-nocookie.com/embed/${id}`;
  }
  return url;
}

export default function PublicSectionRenderer({
  section,
  sections,
}: {
  section?: ContentSection;
  sections?: ContentSection[];
}) {
  if (sections && Array.isArray(sections)) {
    const sorted = [...sections].sort((a, b) => a.order - b.order);
    return (
      <>
        {sorted.map((s) => (
          <PublicSectionRenderer key={s.id} section={s} />
        ))}
      </>
    );
  }

  // Visibility guard
  if (!section || section.isVisible === false) {
    return null;
  }

  // Background and padding presets
  const paddingClass =
    section.padding === "compact"
      ? "py-8 first:pt-6"
      : section.padding === "generous"
      ? "py-20 sm:py-28 first:pt-12 first:sm:pt-16"
      : "py-12 sm:py-16 first:pt-8 first:sm:pt-12";

  const backgroundClass =
    section.background === "surface"
      ? "bg-slate-900/60 border-y first:border-t-0 border-slate-800/80"
      : section.background === "gradient"
      ? "bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 border-y first:border-t-0 border-slate-800/80"
      : section.background === "muted"
      ? "bg-slate-950/80"
      : "";

  return (
    <div className={`relative ${backgroundClass} ${paddingClass}`}>
      {/* 1. HERO SECTION */}
      {section.type === "hero" && section.hero && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          {section.hero.badgeText && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 text-xs font-mono font-bold uppercase tracking-wider shadow-inner">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{section.hero.badgeText}</span>
            </div>
          )}

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-arvo font-bold text-white uppercase tracking-tight leading-[1.08]">
            {section.hero.headline}
          </h1>

          {section.hero.subheadline && (
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed font-medium">
              {section.hero.subheadline}
            </p>
          )}

          {(section.hero.ctaText || section.hero.secondaryCtaText) && (
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
              {section.hero.ctaText && (
                <Link
                  href={section.hero.ctaHref || "/book"}
                  suppressHydrationWarning
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-arvo font-bold px-8 py-4 rounded-xl text-sm uppercase tracking-wider transition-all shadow-xl shadow-yellow-400/20 hover:scale-105 active:scale-95 btn-cta"
                >
                  <Send className="w-4 h-4" />
                  {section.hero.ctaText}
                </Link>
              )}
              {section.hero.secondaryCtaText && (
                <Link
                  href={section.hero.secondaryCtaHref || "/gigs"}
                  suppressHydrationWarning
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-yellow-400/50 text-white font-arvo font-bold px-8 py-4 rounded-xl text-sm transition-all"
                >
                  <Calendar className="w-4 h-4 text-yellow-400" />
                  {section.hero.secondaryCtaText}
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. RICH TEXT SECTION */}
      {section.type === "rich_text" && section.richText && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 sm:p-10 space-y-6 ${
              section.richText.alignment === "center" ? "text-center" : "text-left"
            }`}
          >
            {section.richText.title && (
              <h2 className="text-2xl sm:text-3xl font-arvo font-bold text-white uppercase tracking-tight">
                {section.richText.title}
              </h2>
            )}

            <div
              className="prose prose-invert prose-yellow max-w-none text-xs sm:text-sm text-slate-300 leading-relaxed
                [&>h2]:text-xl [&>h2]:font-arvo [&>h2]:font-bold [&>h2]:text-white [&>h2]:mt-6 [&>h2]:mb-3
                [&>h3]:text-base [&>h3]:font-arvo [&>h3]:font-bold [&>h3]:text-yellow-400 [&>h3]:mt-4 [&>h3]:mb-2
                [&>p]:mb-4 [&>p]:leading-relaxed
                [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-4 [&>ul>li]:mb-1
                [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:mb-4 [&>ol>li]:mb-1
                [&>blockquote]:border-l-2 [&>blockquote]:border-yellow-400 [&>blockquote]:pl-4 [&>blockquote]:italic [&>blockquote]:text-slate-400
                [&>a]:text-yellow-400 [&>a]:underline [&>a]:hover:text-yellow-300"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(section.richText.body) }}
            />
          </div>
        </div>
      )}

      {/* 3. MEDIA HIGHLIGHT SECTION */}
      {section.type === "media_highlight" && section.mediaHighlight && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
              <div>
                <span className="text-xs font-extrabold uppercase text-yellow-400 tracking-widest block mb-1">
                  Live Performance Feature
                </span>
                <h2 className="text-2xl sm:text-3xl font-arvo font-bold text-white uppercase tracking-tight">
                  {section.mediaHighlight.title}
                </h2>
              </div>
              {section.mediaHighlight.description && (
                <p className="text-xs sm:text-sm text-slate-400 max-w-md">
                  {section.mediaHighlight.description}
                </p>
              )}
            </div>

            <div className="relative aspect-video w-full rounded-2xl overflow-hidden shadow-2xl border border-slate-700/60 bg-black">
              <iframe
                src={getEmbedUrl(section.mediaHighlight.url)}
                title={section.mediaHighlight.caption || "Performance Showcase"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
              />
            </div>

            {section.mediaHighlight.caption && (
              <div className="text-xs text-slate-400 pt-1 flex items-center justify-between">
                <span>📍 {section.mediaHighlight.caption}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. FEATURES SECTION */}
      {section.type === "features" && section.features && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-3">
            <h2 className="text-2xl sm:text-4xl font-arvo font-bold text-white uppercase tracking-tight">
              {section.features.title}
            </h2>
            {section.features.subtitle && (
              <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
                {section.features.subtitle}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {section.features.items.map((item, idx) => {
              const safeHref = getSafeHref(item.ctaHref);
              const isExternal = Boolean(
                safeHref && (safeHref.startsWith("http://") || safeHref.startsWith("https://"))
              );
              const ctaLabel = item.ctaText?.trim() || "Learn More";

              return (
                <div
                  key={idx}
                  className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6 hover:border-yellow-400/40 transition-colors shadow-lg group"
                >
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400 group-hover:scale-110 transition-transform">
                      {ICON_MAP[item.icon] || <Zap className="w-6 h-6 text-yellow-400" />}
                    </div>
                    <h3 className="text-lg font-arvo font-bold text-white uppercase tracking-wide">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  {safeHref && (
                    <div className="pt-2">
                      {isExternal ? (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-3 px-5 rounded-xl font-arvo font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all bg-yellow-400 hover:bg-yellow-300 text-slate-950 shadow-md shadow-yellow-400/15 hover:scale-[1.01] active:scale-[0.99] btn-cta"
                        >
                          <span>{ctaLabel}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ) : (
                        <Link
                          href={safeHref}
                          suppressHydrationWarning
                          className="w-full py-3 px-5 rounded-xl font-arvo font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all bg-yellow-400 hover:bg-yellow-300 text-slate-950 shadow-md shadow-yellow-400/15 hover:scale-[1.01] active:scale-[0.99] btn-cta"
                        >
                          <span>{ctaLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform shrink-0" />
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. GIG FEED PREVIEW SECTION */}
      {section.type === "gig_feed_preview" && section.gigFeedPreview && (
        <GigFeedSectionComponent config={section.gigFeedPreview} />
      )}

      {/* 6. BOOKING FORM PRESET SECTION */}
      {section.type === "booking_form" && (
        <BookingFormSection
          compact={true}
          headline={section.bookingForm?.headline}
          subheadline={section.bookingForm?.subheadline}
          badgeText={section.bookingForm?.badgeText}
          defaultEventType={section.bookingForm?.defaultEventType}
          buttonText={section.bookingForm?.buttonText}
        />
      )}

      {/* 7. TESTIMONIALS SECTION */}
      {section.type === "testimonials" && section.testimonials && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-3">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-yellow-400 bg-yellow-400/10 px-3 py-1 rounded-full border border-yellow-400/20">
              Community Voices
            </span>
            <h2 className="text-2xl sm:text-4xl font-arvo font-bold text-white uppercase tracking-tight">
              {section.testimonials.title}
            </h2>
            {section.testimonials.subtitle && (
              <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
                {section.testimonials.subtitle}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {section.testimonials.items.map((item, idx) => (
              <div
                key={idx}
                className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 relative shadow-lg flex flex-col justify-between hover:border-yellow-400/30 transition-colors"
              >
                <Quote className="w-8 h-8 text-yellow-400/20 absolute top-6 right-6" />

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 text-yellow-400">
                      {Array.from({ length: item.rating || 5 }).map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                    {item.tag && (
                      <span className="text-[10px] font-mono uppercase tracking-wider font-bold bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 px-2.5 py-0.5 rounded-full">
                        {item.tag}
                      </span>
                    )}
                  </div>

                  <p className="text-sm sm:text-base text-slate-200 italic leading-relaxed">
                    &quot;{item.quote}&quot;
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center gap-3">
                  {item.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.avatarUrl}
                      alt={item.author}
                      className="w-10 h-10 rounded-full object-cover border border-yellow-400/30"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-yellow-400/10 border border-yellow-400/20 text-yellow-400 flex items-center justify-center font-bold text-xs">
                      {item.author ? item.author.charAt(0).toUpperCase() : "E"}
                    </div>
                  )}
                  <div>
                    <div className="font-bold text-white text-xs sm:text-sm">{item.author}</div>
                    {item.roleOrEvent && (
                      <div className="text-xs text-slate-400">{item.roleOrEvent}</div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. FAQ ACCORDION SECTION */}
      {section.type === "faq" && section.faq && (
        <FaqSectionComponent config={section.faq} />
      )}

      {/* 9. CALL TO ACTION BANNER */}
      {section.type === "cta_banner" && section.ctaBanner && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`rounded-3xl p-8 sm:p-14 text-center space-y-6 shadow-2xl relative overflow-hidden portal-exempt ${
              section.ctaBanner.variant === "primary"
                ? "bg-yellow-400 text-slate-950 shadow-yellow-400/10 border border-yellow-300/40"
                : section.ctaBanner.variant === "gradient"
                ? "bg-gradient-to-r from-yellow-500 via-amber-400 to-yellow-400 text-slate-950 shadow-yellow-400/10 border border-yellow-300/40"
                : section.ctaBanner.variant === "forest"
                ? "bg-gradient-to-r from-emerald-950 via-slate-900 to-amber-950 border border-emerald-800/40 text-white"
                : "bg-slate-900 border border-slate-800 text-white"
            }`}
          >
            {section.ctaBanner.badgeText && (
              <div
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold uppercase tracking-wider ${
                  section.ctaBanner.variant === "dark" || section.ctaBanner.variant === "forest"
                    ? "bg-yellow-400/10 text-yellow-400 border border-yellow-400/20"
                    : "bg-slate-950 text-yellow-400 border border-slate-950 shadow-md"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                <span>{section.ctaBanner.badgeText}</span>
              </div>
            )}

            <h2 className="text-3xl sm:text-5xl font-arvo font-bold uppercase tracking-tight leading-tight">
              {section.ctaBanner.headline}
            </h2>

            {section.ctaBanner.subheadline && (
              <p
                className={`text-base sm:text-lg max-w-2xl mx-auto leading-relaxed ${
                  section.ctaBanner.variant === "dark" || section.ctaBanner.variant === "forest"
                    ? "text-slate-300"
                    : "text-slate-950 font-semibold"
                }`}
              >
                {section.ctaBanner.subheadline}
              </p>
            )}

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href={section.ctaBanner.buttonHref || "/book"}
                suppressHydrationWarning
                className={`px-8 py-4 rounded-xl text-xs sm:text-sm font-arvo font-bold uppercase tracking-wider transition-all shadow-xl hover:scale-105 active:scale-95 flex items-center justify-center gap-2.5 btn-cta ${
                  section.ctaBanner.buttonStyle === "white"
                    ? "bg-white !text-slate-950 hover:bg-slate-100 shadow-xl"
                    : section.ctaBanner.buttonStyle === "outline"
                    ? "bg-transparent border-2 border-slate-950 text-slate-950 hover:bg-slate-950 hover:!text-white"
                    : section.ctaBanner.variant === "dark" || section.ctaBanner.variant === "forest"
                    ? "bg-yellow-400 !text-slate-950 hover:bg-yellow-300 shadow-yellow-400/20"
                    : "bg-slate-950 !text-white hover:bg-slate-900 shadow-xl shadow-black/40 hover:shadow-black/60"
                }`}
              >
                <Send className={`w-4 h-4 shrink-0 ${
                  section.ctaBanner.variant === "dark" || section.ctaBanner.variant === "forest"
                    ? "!text-slate-950"
                    : "!text-yellow-400"
                }`} />
                <span className={`tracking-wider font-bold ${
                  section.ctaBanner.variant === "dark" || section.ctaBanner.variant === "forest"
                    ? "!text-slate-950"
                    : "!text-white"
                }`}>
                  {section.ctaBanner.buttonText}
                </span>
              </Link>
              {section.ctaBanner.secondaryButtonText && (
                <Link
                  href={section.ctaBanner.secondaryButtonHref || "/gigs"}
                  suppressHydrationWarning
                  className={`px-6 py-4 rounded-xl text-xs sm:text-sm font-arvo font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                    section.ctaBanner.secondaryButtonStyle === "white"
                      ? "bg-white !text-slate-950 hover:bg-slate-100 shadow-lg"
                      : section.ctaBanner.secondaryButtonStyle === "solid-yellow"
                      ? "bg-yellow-400 !text-slate-950 hover:bg-yellow-300 shadow-yellow-400/20"
                      : section.ctaBanner.variant === "dark" || section.ctaBanner.variant === "forest"
                      ? "text-slate-300 hover:!text-white border border-slate-700 hover:border-slate-500 hover:bg-slate-800/50"
                      : "bg-slate-950/5 hover:bg-slate-950 text-slate-950 hover:!text-white border-2 border-slate-950 shadow-sm"
                  }`}
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>{section.ctaBanner.secondaryButtonText}</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 10. STATS COUNTER SECTION */}
      {section.type === "stats_counter" && section.statsCounter && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-4xl font-arvo font-bold text-white uppercase tracking-tight">
              {section.statsCounter.title}
            </h2>
            {section.statsCounter.subtitle && (
              <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
                {section.statsCounter.subtitle}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {section.statsCounter.metrics.map((metric, idx) => {
              const iconNode = (metric.icon && ICON_MAP[metric.icon]) || (
                <Award className="w-6 h-6 text-yellow-400" />
              );

              return (
                <div
                  key={idx}
                  className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 text-center space-y-3 hover:border-yellow-400/40 transition shadow-lg group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
                    {iconNode}
                  </div>
                  <div className="text-3xl sm:text-5xl font-black text-yellow-400 font-mono tracking-tight">
                    {metric.value}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white uppercase tracking-wide">
                    {metric.label}
                  </div>
                  {metric.description && (
                    <div className="text-[11px] text-slate-400 leading-tight">
                      {metric.description}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 11. INTAKE FLOW CARDS SECTION */}
      {section.type === "intake_cards" && (
        <IntakeCardsSection
          badgeText={section.intakeCards?.badgeText}
          headline={section.intakeCards?.headline}
          subheadline={section.intakeCards?.subheadline}
          showAuditionBanner={false}
        />
      )}

      {/* 12. AUDITION CALLOUT BANNER SECTION */}
      {section.type === "audition_callout" && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800/90 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 flex items-center justify-center shrink-0">
                <Music2 className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-white uppercase tracking-wider block">
                  {section.auditionCallout?.title || "Musician Auditions & Applications"}
                </span>
                <span className="text-xs text-slate-400">
                  {section.auditionCallout?.description || "Are you a brass player or battery drummer interested in performing with the band?"}
                </span>
              </div>
            </div>
            <Link
              href={section.auditionCallout?.buttonHref || "/join"}
              suppressHydrationWarning
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-yellow-400 border border-slate-700 text-xs font-bold whitespace-nowrap transition"
            >
              {section.auditionCallout?.buttonText || "Audition With Us →"}
            </Link>
          </div>
        </div>
      )}

      {/* 13. AUDITION FORM SECTION */}
      {section.type === "audition_form" && (
        <AuditionFormSection
          headline={section.auditionForm?.headline}
          subheadline={section.auditionForm?.subheadline}
          badgeText={section.auditionForm?.badgeText}
          buttonText={section.auditionForm?.buttonText}
          compact={section.padding === "compact"}
        />
      )}

      {/* 14. CONTACT FORM SECTION */}
      {section.type === "contact_form" && (
        <ContactFormSection
          headline={section.contactForm?.headline}
          subheadline={section.contactForm?.subheadline}
          badgeText={section.contactForm?.badgeText}
          buttonText={section.contactForm?.buttonText}
        />
      )}

      {/* 15. PUBLIC BAND GIFTS CMS SECTION */}
      {section.type === "public_gifts" && section.publicGifts && (
        <PublicGiftsSectionComponent config={section.publicGifts} />
      )}
    </div>
  );
}

// Sub-component: GigFeedSectionComponent
function GigFeedSectionComponent({
  config,
}: {
  config: { 
    title: string; 
    subtitle?: string; 
    maxItems: number; 
    showVenueAddress?: boolean; 
    showTicketLinks?: boolean; 
    ctaText: string; 
    ctaHref: string 
  };
}) {
  const [upcomingGigs, setUpcomingGigs] = useState<PublicGigSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadGigs = async () => {
      try {
        const res = await fetch("/api/public/gigs");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { gigs } = (await res.json()) as { gigs: DocumentData[] };
        const todayStr = new Date().toISOString().split("T")[0];
        const list: PublicGigSummary[] = gigs
          .filter(
            (data) =>
              data.status === "confirmed" &&
              data.publicDetails &&
              (!data.date || data.date >= todayStr)
          )
          .sort((a, b) => (a.date > b.date ? 1 : -1))
          .slice(0, config.maxItems || 3)
          .map((data) => ({
            id: data.id,
            date: data.date || "TBA",
            title: data.publicDetails.title || "Eagleburger Gig",
            venue: data.publicDetails.venue || "TBA",
            city: data.publicDetails.city || "Pittsburgh, PA",
            admission: data.publicDetails.admission || "Free",
          }));
        setUpcomingGigs(list);
      } catch (err) {
        console.warn("Could not load preview gigs:", err);
      } finally {
        setLoading(false);
      }
    };
    loadGigs();
  }, [config.maxItems]);

  const rawTitle = (config.title || "").trim();
  const displayTitle =
    !rawTitle || /\b(performances?|shows?|appearances?)\b/i.test(rawTitle)
      ? "Upcoming Gigs"
      : rawTitle;
  const rawCta = (config.ctaText || "").trim();
  const displayCta =
    !rawCta || /\b(performances?|shows?|appearances?)\b/i.test(rawCta)
      ? "View Full Gig Schedule"
      : rawCta;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase text-yellow-400 tracking-wider">
            Public Gigs
          </span>
          <h2 className="text-2xl sm:text-3xl font-arvo font-bold text-white uppercase tracking-tight">
            {displayTitle}
          </h2>
          {config.subtitle && (
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {config.subtitle}
            </p>
          )}
        </div>

        <Link
          href={config.ctaHref || "/gigs"}
          suppressHydrationWarning
          className="text-xs font-arvo font-bold text-yellow-400 hover:text-yellow-300 flex items-center gap-1.5 transition self-start sm:self-end"
        >
          <span>{displayCta}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {loading ? (
          Array.from({ length: config.maxItems || 3 }).map((_, i) => (
            <div key={i} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 h-40 animate-pulse" />
          ))
        ) : upcomingGigs.length === 0 ? (
          <div className="col-span-full bg-slate-900/60 border border-slate-800 rounded-3xl p-8 text-center text-slate-400 text-sm">
            No upcoming gigs
          </div>
        ) : (
          upcomingGigs.map((gig) => (
            <Link
              key={gig.id}
              href={`/gigs/${gig.id}`}
              className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between gap-4 hover:border-yellow-400/40 hover:shadow-xl hover:shadow-yellow-400/5 transition-all shadow-lg group block text-left"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-yellow-400 font-bold bg-yellow-400/10 px-2.5 py-0.5 rounded-full border border-yellow-400/20">
                    {gig.date}
                  </span>
                </div>
                <h3 className="text-base font-arvo font-bold text-white group-hover:text-yellow-400 transition-colors">
                  {gig.title}
                </h3>
              </div>

              {config.showVenueAddress !== false && (
                <div className="text-xs text-slate-400 flex items-center justify-between gap-1.5 pt-2 border-t border-slate-800/80">
                  <div className="flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                    <span className="truncate">{gig.venue}, {gig.city}</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-yellow-400 transition-colors shrink-0" />
                </div>
              )}
            </Link>
          ))
        )}
      </div>
    </div>
  );
}

// Sub-component: FaqSectionComponent
function FaqSectionComponent({
  config,
}: {
  config: { title: string; subtitle?: string; items: { question: string; answer: string; category?: string }[] };
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const toggle = (idx: number) => {
    setOpenIdx((prev) => (prev === idx ? null : idx));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-400/10 border border-yellow-400/20 text-yellow-400 text-xs font-mono font-bold uppercase tracking-wider">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Event Coordination</span>
        </div>
        <h2 className="text-2xl sm:text-4xl font-arvo font-bold text-white uppercase tracking-tight">
          {config.title}
        </h2>
        {config.subtitle && (
          <p className="text-sm sm:text-base text-slate-400 max-w-lg mx-auto">
            {config.subtitle}
          </p>
        )}
      </div>

      <div className="space-y-3">
        {config.items.map((item, idx) => {
          const isOpen = openIdx === idx;

          return (
            <div
              key={idx}
              className={`bg-slate-900/60 border rounded-2xl overflow-hidden transition-colors ${
                isOpen ? "border-yellow-400/40" : "border-slate-800 hover:border-slate-700"
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(idx)}
                className="w-full p-5 text-left flex items-center justify-between gap-4 text-white font-bold text-sm sm:text-base"
              >
                <span>{item.question}</span>
                <ChevronDown
                  className={`w-4 h-4 text-yellow-400 shrink-0 transition-transform duration-200 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isOpen && (
                <div className="px-5 pb-5 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/60 pt-3 animate-in fade-in duration-150">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Sub-component: PublicGiftsSectionComponent
function PublicGiftsSectionComponent({
  config,
}: {
  config: {
    title: string;
    subtitle?: string;
    badgeText?: string;
    showCategoryFilter?: boolean;
    showSearch?: boolean;
    showAmountsIfAllowed?: boolean;
    maxItems?: number;
    ctaText?: string;
    ctaHref?: string;
  };
}) {
  const [beneficiaries, setBeneficiaries] = useState<PublicBeneficiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetch("/api/public/donations")
      .then((res) => {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        return res.json() as Promise<{ beneficiaries: PublicBeneficiary[] }>;
      })
      .then(({ beneficiaries: list }) => {
        if (Array.isArray(list)) {
          setBeneficiaries(list);
        }
      })
      .catch((err) => {
        console.warn("Could not load public gifts for CMS section:", err);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = beneficiaries.filter((b) => {
    const matchesCat = selectedCategory === "all" || b.category === selectedCategory;
    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      b.organizationName.toLowerCase().includes(q) ||
      b.causeDescription.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const displayList = filtered.slice(0, config.maxItems || 12);

  const formatGiftDate = (isoDate?: string) => {
    if (!isoDate) return null;
    try {
      const [y, m, d] = isoDate.split("T")[0].split("-");
      if (!y || !m || !d) return isoDate;
      const dateObj = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
      return dateObj.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
    } catch {
      return isoDate;
    }
  };

  const CATEGORY_TAGS: Record<string, { label: string; color: string }> = {
    arts_music: { label: "Arts & Music", color: "bg-purple-500/10 text-purple-400 border-purple-500/30" },
    community_aid: { label: "Community Aid", color: "bg-blue-500/10 text-blue-400 border-blue-500/30" },
    youth_education: { label: "Youth & Education", color: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
    hunger_relief: { label: "Hunger Relief", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
    environment: { label: "Environment", color: "bg-teal-500/10 text-teal-400 border-teal-500/30" },
    other: { label: "General", color: "bg-slate-500/10 text-slate-400 border-slate-500/30" },
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          {config.badgeText && (
            <span className="text-xs font-mono font-bold uppercase text-yellow-400 tracking-wider">
              {config.badgeText}
            </span>
          )}
          <h2 className="text-2xl sm:text-3xl font-arvo font-bold text-white uppercase tracking-tight mt-1">
            {config.title || "Band Gifts & Community Philanthropy"}
          </h2>
          {config.subtitle && (
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
              {config.subtitle}
            </p>
          )}
        </div>

        {config.ctaText && (
          <Link
            href={config.ctaHref || "/giving"}
            suppressHydrationWarning
            className="text-xs font-arvo font-bold text-yellow-400 hover:text-yellow-300 flex items-center gap-1.5 transition self-start sm:self-end shrink-0"
          >
            <span>{config.ctaText}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      {/* Optional Filters */}
      {(config.showCategoryFilter || config.showSearch) && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {config.showCategoryFilter && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {["all", "arts_music", "community_aid", "youth_education", "hunger_relief", "environment", "other"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 text-xs font-mono rounded-full border transition cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-yellow-400 text-slate-950 border-yellow-400 font-bold"
                      : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {cat === "all" ? "All Causes" : CATEGORY_TAGS[cat]?.label || cat}
                </button>
              ))}
            </div>
          )}

          {config.showSearch && (
            <input
              type="text"
              placeholder="Search gifts & causes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400 w-full md:w-56"
            />
          )}
        </div>
      )}

      {/* List of Full-Width Band Gift Cards */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 h-36 animate-pulse" />
          ))}
        </div>
      ) : displayList.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-8 text-center text-slate-400 text-xs font-mono">
          No public band gifts found matching current filters.
        </div>
      ) : (
        <div className="space-y-4">
          {displayList.map((b) => {
            const cat = CATEGORY_TAGS[b.category] || CATEGORY_TAGS.other;
            const canShowAmount = Boolean(b.showAmountPublicly && config.showAmountsIfAllowed && b.amount > 0);
            const dateGivenFormatted = formatGiftDate(b.dateDonated);

            return (
              <div
                key={b.id}
                className="bg-slate-900 border border-slate-800 hover:border-yellow-400/40 rounded-3xl p-6 sm:p-7 transition-all duration-300 space-y-4 shadow-xl group"
              >
                {/* Top Row: Meta Badges, Date Given, and Gift Amount */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/60">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${cat.color}`}>
                      {cat.label}
                    </span>

                    {b.fiscalYear && (
                      <span className="text-[11px] font-mono text-slate-400 px-2.5 py-0.5 bg-slate-950 border border-slate-800 rounded-full">
                        FY {b.fiscalYear}
                      </span>
                    )}

                    {dateGivenFormatted && (
                      <span className="text-[11px] font-mono text-slate-300 px-2.5 py-0.5 bg-slate-950 border border-slate-800 rounded-full flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Date Given: {dateGivenFormatted}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                    <div className="flex items-center gap-1.5 font-mono text-xs text-slate-400 bg-slate-950 px-3 py-1 rounded-full border border-slate-800">
                      <Gift className="w-3.5 h-3.5 text-yellow-400" />
                      <span>
                        {b.giftsGivenCount || 1} {(b.giftsGivenCount || 1) === 1 ? "Gift Given" : "Gifts Given"}
                      </span>
                    </div>

                    {canShowAmount ? (
                      <span className="text-xs font-mono px-3 py-1 rounded-full bg-yellow-400/15 text-yellow-300 border border-yellow-400/30 font-bold">
                        ${b.amount.toLocaleString()} Band Gift
                      </span>
                    ) : (
                      <span className="text-xs font-mono px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                        Band Gift
                      </span>
                    )}
                  </div>
                </div>

                {/* Organization Title */}
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-white group-hover:text-yellow-400 transition-colors tracking-tight">
                    {b.organizationName}
                  </h3>
                </div>

                {/* Recipient Mission & Community Support (Mission followed after line break by right-aligned CTA with icon) */}
                {(b.organizationMission || b.websiteUrl) && (
                  <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-yellow-400">
                        <Sparkles className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                        <span>Organization Mission</span>
                      </div>
                      {b.organizationMission ? (
                        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                          {b.organizationMission}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400 italic">
                          Discover more about {b.organizationName} and support their community work.
                        </p>
                      )}
                    </div>

                    {b.websiteUrl && (
                      <div className="pt-2 border-t border-slate-800/60 flex justify-end">
                        <a
                          href={b.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs uppercase tracking-wider transition cursor-pointer shadow-md shadow-yellow-400/10"
                        >
                          <HeartHandshake className="w-4 h-4 text-slate-950 shrink-0" />
                          <span>Support &amp; Visit {b.organizationName}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-950/70 shrink-0" />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* Full Notes / Band Gift Rationale (Not Truncated) */}
                {b.causeDescription && (
                  <div className="pt-1">
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                      {b.causeDescription}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}    </div>
  );
}


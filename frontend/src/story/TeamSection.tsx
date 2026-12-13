import { ArrowRight, BriefcaseBusiness, GitBranch, Globe, Mail, MessageCircle, type LucideIcon } from "lucide-react";

import team from "../data/team.json";
import { useCopy } from "../lib/i18n";
import { useAppState } from "../state/store";

type LinkType = "github" | "linkedin" | "facebook" | "website" | "email";
// lucide has no brand marks, so each network gets a plain glyph plus its name in words.
const LINK: Record<LinkType, { icon: LucideIcon; label: string }> = {
  github: { icon: GitBranch, label: "GitHub" },
  linkedin: { icon: BriefcaseBusiness, label: "LinkedIn" },
  facebook: { icon: MessageCircle, label: "Facebook" },
  website: { icon: Globe, label: "Website" },
  email: { icon: Mail, label: "Email" },
};

const COPY = {
  en: {
    title: team.team,
    lede: "The people building KrishiNexus OS: five builders in Bangladesh and an advisor who joins online.",
    portrait: (name: string) => `Portrait of ${name}`,
    on: (name: string, network: string) => `${name} on ${network}`,
    page: "Open the team page",
  },
  bn: {
    title: "টিম হিট ওয়েভ",
    lede: "কৃষিনেক্সাস ওএস যাঁরা তৈরি করছেন: বাংলাদেশে পাঁচজন নির্মাতা, আর অনলাইনে যুক্ত একজন উপদেষ্টা।",
    portrait: (name: string) => `${name}-এর প্রতিকৃতি`,
    on: (name: string, network: string) => `${network}-এ ${name}`,
    page: "দলের পাতা খুলুন",
  },
};

/** The team from src/data/team.json (also the source of the pre-rendered /team/ page and the mobile app's team screen). */
export function TeamSection() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  return (
    <section aria-labelledby="team-heading">
      <div className="mx-auto max-w-[105rem] px-4 pb-12 sm:px-6 sm:pb-14">
        <div className="flex flex-wrap items-end justify-between gap-3 pt-10 sm:pt-14">
          <div className="min-w-0">
            <h2 id="team-heading" lang={lang} className="reveal m-0 text-3xl font-extrabold tracking-tight text-ink sm:text-[2.4rem]">{c.title}</h2>
            <p className="m-0 mt-3 max-w-[44rem] text-base text-muted sm:text-lg">{c.lede}</p>
          </div>
          {/* A real page load: /team/ is a static page written at build time (scripts/prerender.mjs). */}
          <a href={lang === "bn" ? "/team/bn/" : "/team/"} className="reveal inline-flex min-h-12 items-center gap-2 rounded-full border border-[#96c0a4] px-5 text-base font-semibold text-ink no-underline transition-colors hover:bg-white">
            {c.page} <ArrowRight className="size-4" aria-hidden />
          </a>
        </div>
        {/* Phones: one row per person (portrait left, no bio; the full bio is on the team page), so six people do not stack into a tall column. */}
        <div className="reveal-group mt-8 grid gap-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          {team.members.map((member) => {
            const name = member.name[lang];
            return (
              <article key={member.slug} lang={lang} className="surface flex min-w-0 overflow-hidden sm:flex-col">
                <img src={member.photo_small} srcSet={`${member.photo_small} 320w, ${member.photo} 640w`}
                  sizes="(min-width: 1280px) 192px, (min-width: 768px) 30vw, 46vw" width={640} height={800}
                  loading="lazy" decoding="async" alt={c.portrait(name)} className="w-24 shrink-0 bg-slate-100 object-cover object-top sm:aspect-square sm:w-full" />
                <div className="flex min-w-0 flex-1 flex-col p-3.5">
                  <h3 className="m-0 text-base leading-snug font-semibold text-ink">{name}</h3>
                  <p className="m-0 mt-0.5 text-xs font-medium text-emerald-800">{member.role[lang]}</p>
                  <p className="m-0 mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 max-sm:hidden">{member.bio[lang]}</p>
                  {member.links.length > 0 && (
                    <ul className="m-0 mt-auto -ml-2 flex list-none flex-wrap gap-1 p-0 pt-2">
                      {member.links.map((link) => {
                        const kind = LINK[link.type as LinkType] ?? LINK.website;
                        return (
                          <li key={link.url}>
                            <a href={link.url} target="_blank" rel="noopener noreferrer" aria-label={c.on(name, kind.label)}
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-slate-700 no-underline hover:bg-slate-100 hover:text-ink">
                              <kind.icon className="size-4" aria-hidden /> {kind.label}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

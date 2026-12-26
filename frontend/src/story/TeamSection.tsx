import team from "../data/team.json";
import { useCopy } from "../lib/i18n";
import { useAppState } from "../state/store";
import { Head, SECTION } from "./parts";

const COPY = {
  en: {
    title: "Team Heat Wave",
    lede: "Five builders in Bangladesh and an advisor who joins online.",
    roles: ["Team lead", "AI and ML engineer", "Full-stack and backend", "Full-stack developer", "Full-stack and backend", "Advisor, domain and network"],
  },
  bn: {
    title: "টিম হিট ওয়েভ",
    lede: "বাংলাদেশ থেকে এটি বানিয়েছেন পাঁচজন, অনলাইনে সঙ্গে আছেন একজন উপদেষ্টা।",
    roles: ["দলনেতা", "এআই ও এমএল ইঞ্জিনিয়ার", "ফুল-স্ট্যাক ও ব্যাকএন্ড", "ফুল-স্ট্যাক ডেভেলপার", "ফুল-স্ট্যাক ও ব্যাকএন্ড", "উপদেষ্টা, কৃষি ও নেটওয়ার্ক"],
  },
};

/** The six people, with a short role each (in the order of team.json). Their full roles and links are on /team/. */
export function TeamSection() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  return (
    <section aria-labelledby="team-title" className={SECTION}>
      <Head id="team-title" title={c.title} lede={c.lede} />
      <ul className="reveal-group m-0 mt-8 grid list-none gap-3 p-0 sm:grid-cols-3 sm:gap-6 lg:grid-cols-6">
        {team.members.map((m, i) => (
          <li key={m.slug} className="flex items-center gap-4 sm:block">
            <img src={m.photo_small} alt="" loading="lazy" draggable={false} className="k-photo size-14 shrink-0 rounded-full object-cover object-top sm:aspect-[4/5] sm:size-auto sm:w-full sm:rounded-[0.875rem]" />
            <div className="min-w-0 sm:mt-3">
              <h3 className="t-body m-0 font-semibold">{m.name[lang]}</h3>
              <p className="t-small m-0 text-k-muted">{c.roles[i]}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

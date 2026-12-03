/** The five recorded dialect questions the backend ships (`edge_node/bangla_voice.VOICE_PRESETS`). */
export interface StoryPreset {
  id: string;
  farmer: string;
  place: string;
  dialect: string;
  question: string;
  english: string;
}

export const STORY_PRESETS: StoryPreset[] = [
  {
    id: "rangpur_potato_distress", farmer: "Rahim Mia", place: "Mithapukur, Rangpur", dialect: "Rangpuri",
    question: "এলা বেচমু না হিমাগারত থুমু?", english: "Should I sell now, or keep them in cold storage?",
  },
  {
    id: "bogura_chili_syndicate", farmer: "Karim", place: "Sariakandi, Bogura", dialect: "Bogura (Varendri)",
    question: "সিন্ডিকেট ছাড়া ক্যাংকা করি সরাসরি ব্যাচমু?", english: "How do I sell directly, without the syndicate?",
  },
  {
    id: "sunamganj_haor_flood", farmer: "Abdul", place: "Tahirpur, Sunamganj", dialect: "Sylheti",
    question: "অখন কাটমু নি?", english: "Should I cut it now?",
  },
  {
    id: "munshiganj_cold_storage", farmer: "A farmer", place: "Tongibari, Munshiganj", dialect: "Standard Bangla",
    question: "সমিতির মাধ্যমে হিমাগারে জায়গা পাওয়া যাবে?", english: "Can we get cold-storage space through our cooperative?",
  },
  {
    id: "jessore_brinjal_pooling", farmer: "A farmer", place: "Jhikargacha, Jessore", dialect: "Standard Bangla",
    question: "পাশের গ্রামের চাষিদের সাথে মিলে ঢাকায় পাঠাতে চাই।", english: "I want to send it to Dhaka together with farmers from the next village.",
  },
];

export const RAHIM = STORY_PRESETS[0];
export const ABDUL = STORY_PRESETS[2];

/** Questions a farmer might ask in their own words; no recording stands behind them, so the live node answers each one. */
export interface AskExample {
  id: string;
  /** What the chip says, in the page's language. */
  label: { en: string; bn: string };
  question: string;
  english: string;
  dialect?: string;
}

export const ASK_EXAMPLES: AskExample[] = [
  {
    id: "disease", label: { en: "A disease", bn: "রোগ" },
    question: "কুয়াশার পর আলুর পাতায় কালো দাগ পড়ছে। এটা কী রোগ, কী করব?",
    english: "After the fog, black spots are appearing on my potato leaves. What disease is it, and what should I do?",
  },
  {
    id: "dialect", label: { en: "In Rangpuri dialect", bn: "রংপুরের ভাষায়" }, dialect: "Rangpuri",
    question: "বাহে, হিমাগারত আলু কত ডিগ্রিত থুইলে পচি যাইবে না?",
    english: "At what temperature should potatoes be kept in the cold store so that they do not rot?",
  },
  {
    id: "pesticide", label: { en: "Pesticide safety", bn: "কীটনাশকের নিরাপত্তা" },
    question: "বেগুনে কীটনাশক দেওয়ার কত দিন পর তোলা নিরাপদ?",
    english: "How many days after spraying is brinjal safe to pick?",
  },
  {
    id: "flood", label: { en: "Before a flood", bn: "বন্যার আগে" },
    question: "হাওরে ঢল আসার ভয় থাকলে বোরো ধান কতটা পাকলে কেটে ফেলব?",
    english: "With a flash flood feared in the haor, how ripe should Boro rice be before I cut it?",
  },
  {
    id: "sale", label: { en: "Sell or store?", bn: "বেচব, না রাখব?" },
    question: "বগুড়ায় আমার ২০ মণ আলু আছে, ফড়িয়া ১৪ টাকা কেজি বলছে। বেচব, না হিমাগারে রাখব?",
    english: "I have 20 maunds of potato in Bogura and the trader offers Tk 14 a kilo. Sell, or keep it in cold storage?",
  },
];

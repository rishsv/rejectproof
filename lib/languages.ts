// Languages for the translated fix list. "name" is sent to Claude; "label" is shown to the student.
export const LANGUAGES = [
  { name: "English", label: "English" },
  { name: "Hindi", label: "हिन्दी" },
  { name: "Tamil", label: "தமிழ்" },
  { name: "Telugu", label: "తెలుగు" },
  { name: "Kannada", label: "ಕನ್ನಡ" },
  { name: "Malayalam", label: "മലയാളം" },
  { name: "Bengali", label: "বাংলা" },
  { name: "Marathi", label: "मराठी" },
  { name: "Gujarati", label: "ગુજરાતી" },
  { name: "Punjabi", label: "ਪੰਜਾਬੀ" },
  { name: "Odia", label: "ଓଡ଼ିଆ" },
  { name: "Urdu", label: "اردو" },
] as const;
export const TRANSLATABLE: string[] = LANGUAGES.filter((l) => l.name !== "English").map((l) => l.name);

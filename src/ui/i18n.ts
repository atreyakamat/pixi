"use client";
/**
 * Small, honest i18n: the key is the English string, so anything not translated simply stays English.
 * Covers the main surfaces (tabs, modes, settings titles). Not every sentence in the app is translated yet.
 */
import { useSyncExternalStore } from "react";

export type Lang = "en" | "hi" | "mr";
export const LANGS: [Lang, string][] = [["en", "English"], ["hi", "हिन्दी"], ["mr", "मराठी"]];
const KEY = "pixi:lang";

const hi: Record<string, string> = {
  Home: "होम", "Sound and touch": "आवाज़ और स्पर्श",
  Camera: "कैमरा", Looks: "लुक", Roll: "रोल", Build: "बनाएँ",
  Photo: "फ़ोटो", Portrait: "पोर्ट्रेट", Night: "रात", Pro: "प्रो", Video: "वीडियो", Timelapse: "टाइमलैप्स", Booth: "बूथ",
  Settings: "सेटिंग्स", Language: "भाषा", Saving: "सहेजना", Feel: "अनुभव", Advanced: "उन्नत", Performance: "प्रदर्शन", Storage: "स्टोरेज",
  About: "जानकारी", Permissions: "अनुमतियाँ", "Where photos go": "फ़ोटो कहाँ जाएँगी", "Keep it safe": "सुरक्षित रखें",
  "Report a problem": "समस्या बताएँ", "What went wrong?": "क्या गड़बड़ हुई?", "Send report": "रिपोर्ट भेजें", Share: "साझा करें",
  "Camera diagnostics": "कैमरा जाँच", "Cloud backup": "क्लाउड बैकअप", "Photobooth strips": "फ़ोटोबूथ स्ट्रिप",
  "Empty the roll…": "रोल खाली करें…", "Your roll": "आपका रोल", "On this day": "आज के दिन",
  Sound: "आवाज़", Haptics: "कंपन", Level: "लेवल", Continue: "आगे बढ़ें",
};
const mr: Record<string, string> = {
  Home: "होम", "Sound and touch": "आवाज आणि स्पर्श",
  Camera: "कॅमेरा", Looks: "लुक", Roll: "रोल", Build: "बनवा",
  Photo: "फोटो", Portrait: "पोर्ट्रेट", Night: "रात्र", Pro: "प्रो", Video: "व्हिडिओ", Timelapse: "टाइमलॅप्स", Booth: "बूथ",
  Settings: "सेटिंग्ज", Language: "भाषा", Saving: "जतन करणे", Feel: "अनुभव", Advanced: "प्रगत", Performance: "कामगिरी", Storage: "स्टोरेज",
  About: "माहिती", Permissions: "परवानग्या", "Where photos go": "फोटो कुठे जातात", "Keep it safe": "सुरक्षित ठेवा",
  "Report a problem": "अडचण कळवा", "What went wrong?": "काय बिघडले?", "Send report": "अहवाल पाठवा", Share: "शेअर करा",
  "Camera diagnostics": "कॅमेरा तपासणी", "Cloud backup": "क्लाउड बॅकअप", "Photobooth strips": "फोटोबूथ स्ट्रिप",
  "Empty the roll…": "रोल रिकामा करा…", "Your roll": "तुमचा रोल", "On this day": "आजच्या दिवशी",
  Sound: "आवाज", Haptics: "कंपन", Level: "लेव्हल", Continue: "पुढे जा",
};
const DICT: Record<Lang, Record<string, string>> = { en: {}, hi, mr };

let lang: Lang = "en";
const subs = new Set<() => void>();
function init() {
  if (typeof window === "undefined") return;
  try {
    const v = localStorage.getItem(KEY);
    if (v === "hi" || v === "mr") lang = v;
    else if (!v && /^hi\b/i.test(navigator.language)) lang = "hi";
    else if (!v && /^mr\b/i.test(navigator.language)) lang = "mr";
  } catch { /* private mode */ }
}
init();

export function setLang(l: Lang) {
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* private mode */ }
  try { document.documentElement.lang = l; } catch { /* ssr */ }
  subs.forEach((f) => f());
}
export const tr = (s: string, l: Lang = lang) => DICT[l][s] ?? s;

/** Re-renders when the language changes. Server render is always English, so hydration matches. */
export function useLang(): { lang: Lang; t: (s: string) => string } {
  const l = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => lang, () => "en" as Lang);
  return { lang: l, t: (s) => tr(s, l) };
}

import { LanguageCode, LanguageMeta } from "../types";

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  {
    code: "te",
    name: "Telugu",
    native: "తెలుగు",
    speechLocale: "te-IN",
    ttsSupported: true,
    offlineVoiceNote: "Online: Real Telugu gTTS / Bhashini voice. Offline: Browser speech where device supports te-IN.",
    welcomePrompt: "సమీప ఘాట్ మరియు వైద్య శిబిరం ఎక్కడ ఉంది?",
  },
  {
    code: "hi",
    name: "Hindi",
    native: "हिन्दी",
    speechLocale: "hi-IN",
    ttsSupported: true,
    offlineVoiceNote: "Online: Real Hindi gTTS / Bhashini voice. Offline: Browser speech where device supports hi-IN.",
    welcomePrompt: "नजदीकी घाट और शौचालय कहाँ हैं?",
  },
  {
    code: "en",
    name: "English",
    native: "English",
    speechLocale: "en-IN",
    ttsSupported: true,
    offlineVoiceNote: "Online: Real English gTTS / Bhashini voice. Offline: Device Web Speech synthesis.",
    welcomePrompt: "Where is the nearest hospital and drinking water?",
  },
  {
    code: "or",
    name: "Odia",
    native: "ଓଡ଼ିଆ",
    speechLocale: "or-IN",
    ttsSupported: false,
    offlineVoiceNote: "Text & AI RAG supported. Cloud Odia TTS requires Bhashini credentials (gTTS does not support Odia).",
    welcomePrompt: "ନିକଟତମ ପୋଲିସ ହେଲ୍ପଡେସ୍କ କେଉଁଠି ଅଛି?",
  },
  {
    code: "ta",
    name: "Tamil",
    native: "தமிழ்",
    speechLocale: "ta-IN",
    ttsSupported: true,
    offlineVoiceNote: "Online: Real Tamil gTTS / Bhashini voice. Offline: Cached FAQs & device speech if installed.",
    welcomePrompt: "அருகிலுள்ள மருத்துவ முகாம் எங்கே உள்ளது?",
  },
  {
    code: "kn",
    name: "Kannada",
    native: "ಕನ್ನಡ",
    speechLocale: "kn-IN",
    ttsSupported: true,
    offlineVoiceNote: "Online: Real Kannada gTTS / Bhashini voice. Offline: Cached FAQs & device speech if installed.",
    welcomePrompt: "ಹತ್ತಿರದ ಕುಡಿಯುವ ನೀರು ಮತ್ತು ಘಾಟ್ ಎಲ್ಲಿದೆ?",
  },
  {
    code: "ml",
    name: "Malayalam",
    native: "മലയാളം",
    speechLocale: "ml-IN",
    ttsSupported: true,
    offlineVoiceNote: "Online: Real Malayalam gTTS / Bhashini voice. Offline: Cached FAQs & device speech if installed.",
    welcomePrompt: "അടുത്തുള്ള ആശുപത്രി എവിടെയാണ്?",
  },
  {
    code: "bn",
    name: "Bengali",
    native: "বাংলা",
    speechLocale: "bn-IN",
    ttsSupported: true,
    offlineVoiceNote: "Online: Real Bengali gTTS / Bhashini voice. Offline: Cached FAQs & device speech if installed.",
    welcomePrompt: "নিকটতম ঘাট ও পানীয় জল কোথায়?",
  },
  {
    code: "mr",
    name: "Marathi",
    native: "मराठी",
    speechLocale: "mr-IN",
    ttsSupported: true,
    offlineVoiceNote: "Online: Real Marathi gTTS / Bhashini voice. Offline: Cached FAQs & device speech if installed.",
    welcomePrompt: "जवळचे रुग्णालय आणि स्वच्छतागृह कुठे आहे?",
  },
];

export function getLanguageMeta(code: string): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === (code as LanguageCode)) || SUPPORTED_LANGUAGES[2];
}

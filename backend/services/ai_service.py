import json
import math
import re
from collections import Counter
import requests
from configuration.config import Config
from models.models import (
    Ghat,
    Hospital,
    TemporaryMedicalCamp,
    PublicToilet,
    DrinkingWaterPoint,
    PoliceHelpdesk,
    ParkingFacility,
    TransportRoute,
    PublicFacility,
    EmergencyContact,
    KnowledgeRecord,
    FAQ,
)
from utilities.geo import sort_by_distance

try:
    from langdetect import detect as langdetect_detect
except Exception:
    langdetect_detect = None


SCRIPT_RANGES = [
    ("te", re.compile(r"[\u0C00-\u0C7F]")),
    ("or", re.compile(r"[\u0B00-\u0B7F]")),
    ("ta", re.compile(r"[\u0B80-\u0BFF]")),
    ("kn", re.compile(r"[\u0C80-\u0CFF]")),
    ("ml", re.compile(r"[\u0D00-\u0D7F]")),
    ("bn", re.compile(r"[\u0980-\u09FF]")),
    ("hi", re.compile(r"[\u0900-\u097F]")),
]

MARATHI_HINTS = {"कुठे", "आहे", "पाणी", "मदत", "रुग्णालय", "पोलीस", "घाट", "वेळ", "आम्हाला", "शौचालय"}

CODE_MIX_HINTS = {
    "te": {"ekkada", "undi", "neeru", "snanam", "asupatri", "ghatlu", "sahayam", "bidda", "poyindi", "tagadaniki"},
    "hi": {"kahan", "hai", "paani", "aspatal", "shauchalaya", "madad", "bachcha", "kho", "gaya", "samay"},
    "ta": {"enge", "irukku", "thanni", "maruthuvamanai", "kuzhantai"},
    "or": {"keunthi", "achi", "pani", "daktarkhana"},
}

# Multilingual prototype bank for hybrid semantic + lexical intent classification
INTENT_PROTOTYPES = {
    "MEDICAL_EMERGENCY": [
        "emergency ambulance needed immediately", "someone is unconscious bleeding drowning",
        "urgent accident heart attack help 108 112", "అత్యవసర సహాయం ఆంబులెన్స్ కావాలి ప్రమాదం",
        "आपातकाल तुरंत एम्बुलेंस चाहिए दुर्घटना", "அவசர உதவி ஆம்புலன்ஸ் வேண்டும்",
        "ଜରୁରୀ ସାହାଯ୍ୟ ଆମ୍ବୁଲାନ୍ସ ଦରକାର",
    ],
    "MISSING_CHILD": [
        "my child is missing separated lost kid", "cannot find my son daughter child helpline 1098",
        "పిల్లలు తప్పిపోయారు బాబు కనిపించడం లేదు", "मेरा बच्चा खो गया है गुम हो गया लापता",
        "என் குழந்தை காணவில்லை", "ମୋ ପିଲା ହଜିଯାଇଛି ନିଖୋଜ",
    ],
    "LOST_AND_FOUND": [
        "lost my bag wallet phone belongings", "found someone purse lost and found desk",
        "నా బ్యాగ్ ఫోన్ పోగొట్టుకున్నాను", "मेरा बैग पर्स फोन खो गया है",
        "என் பை தொலைந்துவிட்டது", "ମୋ ବ୍ୟାଗ୍ ହଜିଯାଇଛି",
    ],
    "FIND_HOSPITAL": [
        "where is the nearest hospital", "find a hospital near pushkar ghat",
        "government hospital 24x7 trauma care", "దగ్గరలో ఆసుపత్రి ఎక్కడ ఉంది",
        "नजदीकी अस्पताल कहाँ है", "அருகிலுள்ள மருத்துவமனை எங்கே",
        "ନିକଟତମ ଡାକ୍ତରଖାନା କେଉଁଠି ଅଛି", "hospital ekkada undi", "aspatal kahan hai",
    ],
    "FIND_MEDICAL_HELP": [
        "medical camp first aid ors booth fever medicine", "doctor clinic health checkup",
        "వైద్య శిబిరం డాక్టర్ మందులు", "चिकित्सा शिविर डॉक्टर दवाई प्राथमिक उपचार",
        "மருத்துவ முகாம் முதலுதவி", "ଚିକିତ୍ସା ଶିବିର ଡାକ୍ତର",
    ],
    "FIND_WASHROOM": [
        "where is the nearest washroom toilet restroom", "where can i use the bathroom sanitation",
        "washroom ekkada undi toilet", "దగ్గరలో టాయిలెట్ మరుగుదొడ్డి ఎక్కడ ఉంది",
        "शौचालय कहाँ मिलेगा टॉयलेट बाथरूम", "அருகில் கழிப்பறை எங்கே உள்ளது",
        "ନିକଟରେ ଶୌଚାଳୟ କେଉଁଠି ଅଛି", "shauchalaya kahan hai",
    ],
    "FIND_DRINKING_WATER": [
        "where can i find drinking water tap ro water", "thirsty need water kiosk",
        "త్రాగునీరు మంచినీరు ఎక్కడ ఉంది", "पीने का पानी कहाँ मिलेगा प्यास",
        "குடிநீர் தண்ணீர் எங்கே கிடைக்கும்", "ପିଇବା ପାଣି କେଉଁଠି ମିଳିବ",
        "neeru ekkada", "peene ka paani kahan hai",
    ],
    "FIND_POLICE_HELP": [
        "where is the police station outpost helpdesk", "need police security complaint",
        "పోలీస్ స్టేషన్ సహాయం ఎక్కడ ఉంది", "पुलिस थाना चौकी कहाँ है",
        "காவல் நிலையம் போலீஸ் எங்கே", "ପୋଲିସ ଥାନା କେଉଁଠି ଅଛି",
    ],
    "FIND_PARKING": [
        "where is vehicle parking car bus bike parking", "designated parking area",
        "పార్కింగ్ స్థలం ఎక్కడ ఉంది", "गाड़ी पार्किंग कहाँ है",
        "வாகன நிறுத்துமிடம் பார்க்கிங் எங்கே", "ପାର୍କିଂ କେଉଁଠି ଅଛି",
    ],
    "FIND_TRANSPORT": [
        "how to reach railway station bus stand shuttle", "apsrtc bus route train station",
        "రైల్వే స్టేషన్ బస్సు స్టాండ్ ఎక్కడ ఉంది", "रेलवे स्टेशन बस स्टैंड कैसे जाएं",
        "ரயில் நிலையம் பேருந்து நிலையம் எங்கே", "ରେଳ ଷ୍ଟେସନ ବସ୍ ଷ୍ଟାଣ୍ଡ କେଉଁଠି",
    ],
    "FIND_NEAREST_GHAT": [
        "where is the nearest ghat", "find a bathing ghat nearby",
        "సమీప ఘాట్ ఎక్కడ ఉంది", "नजदीकी घाट कहाँ है",
        "அருகிலுள்ள காட் எங்கே", "ନିକଟତମ ଘାଟ କେଉଁଠି ଅଛି",
    ],
    "FIND_GHAT": [
        "list ghats pushkar kotilingala gowthami padmavathi kovvur", "information about bathing ghats",
        "గోదావరి ఘాట్లు పుష్కర్ ఘాట్ కోటిలింగాల ఘాట్", "पुष्कर घाट गोदावरी घाट जानकारी",
    ],
    "GHAT_TIMINGS": [
        "what are the ghat timings snanam aarti schedule 2027", "when does pushkar ghat open close",
        "ఘాట్ సమయాలు స్నానం హారతి 2027", "घाट का समय स्नान आरती 2027 कब है",
        "காட் நேரம் குளியல் எப்போது", "ଘାଟ ସମୟ ସ୍ନାନ କେତେବେଳେ",
    ],
    "EMERGENCY_CONTACT": [
        "emergency helpline numbers 112 108 100 1098 181", "whom to call in emergency",
        "అత్యవసర ఫోన్ నంబర్లు 112 108", "आपातकालीन हेल्पलाइन नंबर 112 108",
    ],
    "FIND_HELPDESK": [
        "talk to human volunteer helpdesk support", "pilgrim assistance desk",
        "హెల్ప్‌డెస్క్ వాలంటీర్ సహాయం", "हेल्पडेस्क स्वयंसेवक सहायता",
    ],
    "GREETING": [
        "namaste hello hi vanakkam namaskaram good morning",
        "నమస్తే నమస్కారం హలో", "नमस्ते नमस्कार", "வணக்கம்", "ନମସ୍କାର",
    ],
}

GHAT_ALIASES = {
    "pushkar": "Pushkar Ghat (Main)",
    "kotilingala": "Kotilingala Ghat",
    "gowthami": "Gowthami Ghat",
    "gautami": "Gowthami Ghat",
    "padmavathi": "Padmavathi Ghat",
    "kovvur": "Kovvur Goshpada Kshetram Ghat",
    "goshpada": "Kovvur Goshpada Kshetram Ghat",
    "పుష్కర్": "Pushkar Ghat (Main)",
    "కోటిలింగాల": "Kotilingala Ghat",
    "గౌతమి": "Gowthami Ghat",
    "पद्मावती": "Padmavathi Ghat",
    "पुष्कर": "Pushkar Ghat (Main)",
}

LOCALIZED_TEMPLATES = {
    "en": {
        "greeting": "Namaste! Welcome to AnvayaSethu. You can ask in Telugu, Hindi, English, Tamil, Odia, or other Indian languages about ghats, hospitals, washrooms, drinking water, transport, and emergency help.",
        "emergency": "URGENT SAFETY NOTICE: Please call 112 (Emergency), 108 (Ambulance), or 100 (Police) directly on your phone. AnvayaSethu cannot automatically place calls or dispatch responders.",
        "missing_child": "MISSING CHILD / PERSON GUIDANCE: Stay calm near a visible landmark, immediately call 112 (Emergency) or 1098 (Childline), and contact the nearest Police Station. You can also submit a protected alert on the Missing Child / Lost & Found page.",
        "lost_found": "LOST & FOUND GUIDANCE: Contact the nearest Police Station or submit a Lost & Found report on the Missing Child / Lost & Found page. Your contact details are kept private.",
        "no_data": "I could not find verified information for this specific question in the AnvayaSethu database. Please rephrase your question or connect with a human helpdesk volunteer.",
        "low_conf": "I could not clearly identify the language of your message. Please repeat your question or select a language.",
        "ask_area": "Location permission is not enabled, so exact walking distance is unavailable. Share your location or select an area on the Maps page for nearest sorting.",
    },
    "te": {
        "greeting": "నమస్తే! అన్వయసేతుకు స్వాగతం. ఘాట్లు, ఆసుపత్రులు, టాయిలెట్లు, త్రాగునీరు, రవాణా మరియు అత్యవసర సహాయం గురించి తెలుగు, హిందీ, ఇంగ్లీష్, తమిళం లేదా ఒడియాలో అడగండి.",
        "emergency": "అత్యవసర సూచన: దయచేసి వెంటనే మీ ఫోన్ నుండి 112 (అత్యవసర), 108 (ఆంబులెన్స్), లేదా 100 (పోలీస్) కు కాల్ చేయండి.",
        "missing_child": "తప్పిపోయిన పిల్లలు / వ్యక్తుల సహాయం: దయచేసి వెంటనే 112 లేదా 1098 (చైల్డ్‌లైన్) కు కాల్ చేసి సమీప పోలీస్ స్టేషన్‌ను సంప్రదించండి.",
        "lost_found": "పోగొట్టుకున్న వస్తువుల సమాచారం: దయచేసి సమీప పోలీస్ స్టేషన్ లేదా Lost & Found పేజీలో నివేదించండి.",
        "no_data": "ప్రస్తుత అన్వయసేతు డేటాబేస్‌లో ఈ ప్రశ్నకు ధృవీకరించిన సమాచారం లేదు. దయచేసి హెల్ప్‌డెస్క్‌ను సంప్రదించండి.",
        "low_conf": "మీ భాషను స్పష్టంగా గుర్తించలేకపోయాను. దయచేసి మళ్లీ అడగండి లేదా భాషను ఎంచుకోండి.",
        "ask_area": "లొకేషన్ అందుబాటులో లేదు కాబట్టి ఖచ్చితమైన దూరం చూపలేకపోయాము. సమీప సౌకర్యాల కోసం Maps పేజీలో మీ ప్రాంతాన్ని ఎంచుకోండి.",
    },
    "hi": {
        "greeting": "नमस्ते! अन्वयसेतु में आपका स्वागत है। आप घाट, अस्पताल, शौचालय, पीने का पानी, परिवहन और आपातकालीन मदद के बारे में पूछ सकते हैं।",
        "emergency": "आपातकालीन सूचना: कृपया तुरंत अपने फोन से 112 (आपातकालीन), 108 (एम्बुलेंस), या 100 (पुलिस) पर कॉल करें।",
        "missing_child": "लापता बच्चे / व्यक्ति की सहायता: कृपया तुरंत 112 या 1098 (चाइल्डलाइन) पर कॉल करें और नजदीकी पुलिस थाने से संपर्क करें।",
        "lost_found": "खोया-पाया सहायता: कृपया नजदीकी पुलिस थाने या Lost & Found पेज पर रिपोर्ट दर्ज करें।",
        "no_data": "अन्वयसेतु डेटाबेस में इस प्रश्न की सत्यापित जानकारी उपलब्ध नहीं है। कृपया हेल्पडेस्क से संपर्क करें।",
        "low_conf": "मैं आपकी भाषा स्पष्ट रूप से पहचान नहीं सका। कृपया प्रश्न दोहराएं या भाषा चुनें।",
        "ask_area": "लोकेशन अनुमति उपलब्ध नहीं है, इसलिए सटीक दूरी नहीं दिखाई जा सकी। निकटतम सुविधाओं के लिए कृपया अपना क्षेत्र चुनें।",
    },
    "ta": {
        "greeting": "வணக்கம்! அன்வயசேதுவிற்கு வரவேற்கிறோம். காட்கள், மருத்துவமனைகள், கழிப்பறைகள், குடிநீர் மற்றும் அவசர உதவி பற்றி கேளுங்கள்.",
        "emergency": "அவசர அறிவிப்பு: உடனடியாக 112 (அவசர உதவி), 108 (ஆம்புலன்ஸ்), அல்லது 100 (போலீஸ்) எண்ணிற்கு அழைக்கவும்.",
        "missing_child": "காணாமல் போன குழந்தை உதவி: உடனடியாக 112 அல்லது 1098 (சைல்டுலைன்) எண்ணிற்கு அழைத்து அருகிலுள்ள காவல் நிலையத்தைத் தொடர்பு கொள்ளவும்.",
        "lost_found": "தொலைந்த பொருட்கள்: அருகிலுள்ள காவல் நிலையம் அல்லது Lost & Found பக்கத்தில் புகார் அளிக்கவும்.",
        "no_data": "இந்தக் கேள்விக்கான சரிபார்க்கப்பட்ட தகவல் தற்போது இல்லை. உதவி மையத்தைத் தொடர்பு கொள்ளவும்.",
        "low_conf": "மொழியைத் தெளிவாகக் கண்டறிய முடியவில்லை. மீண்டும் கேட்கவும்.",
        "ask_area": "இருப்பிட அனுமதி இல்லை என்பதால் சரியான தூரம் காட்டப்படவில்லை.",
    },
    "or": {
        "greeting": "ନମସ୍କାର! ଅନ୍ୱୟସେତୁକୁ ସ୍ୱାଗତ। ଘାଟ, ଡାକ୍ତରଖାନା, ଶୌଚାଳୟ, ପିଇବା ପାଣି ଏବଂ ଜରୁରୀକାଳୀନ ସହାୟତା ବିଷୟରେ ପଚାରନ୍ତୁ।",
        "emergency": "ଜରୁରୀ ସୂଚନା: ଦୟାକରି ତୁରନ୍ତ 112 (ଜରୁରୀକାଳୀନ), 108 (ଆମ୍ବୁଲାନ୍ସ), କିମ୍ବା 100 (ପୋଲିସ) କୁ କଲ୍ କରନ୍ତୁ।",
        "missing_child": "ନିଖୋଜ ଶିଶୁ ସହାୟତା: ଦୟାକରି ତୁରନ୍ତ 112 କିମ୍ବା 1098 (ଚାଇଲ୍ଡଲାଇନ୍) କୁ କଲ୍ କରନ୍ତୁ ଏବଂ ନିକଟସ୍ଥ ପୋଲିସ ଥାନା ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ।",
        "lost_found": "ହଜିଯାଇଥିବା ସାମଗ୍ରୀ: ନିକଟସ୍ଥ ପୋଲିସ ଥାନା କିମ୍ବା Lost & Found ପୃଷ୍ଠାରେ ରିପୋର୍ଟ କରନ୍ତୁ।",
        "no_data": "ଏହି ପ୍ରଶ୍ନ ପାଇଁ ଯାଞ୍ଚ ହୋଇଥିବା ସୂଚନା ଉପଲବ୍ଧ ନାହିଁ। ଦୟାକରି ହେଲ୍ପଡେସ୍କ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ।",
        "low_conf": "ଭାଷା ସ୍ପଷ୍ଟ ଭାବରେ ଚିହ୍ନଟ ହୋଇପାରିଲା ନାହିଁ। ଦୟାକରି ପୁଣି ପଚାରନ୍ତୁ।",
        "ask_area": "ଲୋକେସନ୍ ଉପଲବ୍ଧ ନଥିବାରୁ ସଠିକ୍ ଦୂରତା ଦେଖାଯାଇପାରିଲା ନାହିଁ।",
    },
}


def _t(lang: str, key: str) -> str:
    return LOCALIZED_TEMPLATES.get(lang, LOCALIZED_TEMPLATES["en"]).get(key, LOCALIZED_TEMPLATES["en"][key])


def detect_language_with_confidence(text: str, preferred_language: str = "auto") -> tuple[str, float, bool]:
    if preferred_language and preferred_language != "auto" and preferred_language in Config.SUPPORTED_LANGUAGES:
        return preferred_language, 0.99, False

    clean = (text or "").strip()
    if not clean:
        return "en", 0.35, True

    tokens = set(re.findall(r"[a-zA-Z]+", clean.lower()))

    for code, regex in SCRIPT_RANGES:
        matches = regex.findall(clean)
        if matches:
            if code == "hi" and any(hint in clean for hint in MARATHI_HINTS):
                return "mr", 0.88, False
            ratio = min(0.99, 0.72 + (len(matches) / max(len(clean), 1)) * 0.25)
            return code, round(ratio, 2), False

    for code, hints in CODE_MIX_HINTS.items():
        if tokens & hints:
            return code, 0.78, False

    if len(clean) < 4:
        return "en", 0.45, True

    if langdetect_detect is not None:
        try:
            detected = langdetect_detect(clean)
            if detected in Config.SUPPORTED_LANGUAGES:
                return detected, 0.82, False
        except Exception:
            pass

    if re.search(r"[A-Za-z]", clean):
        return "en", 0.76, False

    return "en", 0.40, True


STOPWORDS = {"where", "can", "i", "is", "the", "a", "an", "near", "nearby", "find", "what", "are", "how", "to", "in", "on", "for", "of", "my", "me", "there", "please", "get", "tell"}


def _char_ngrams(text: str, n: int = 3) -> Counter:
    norm = f" {re.sub(r'[^a-zA-Z0-9\u0900-\u0DFF\s]', ' ', text.lower()).strip()} "
    norm = re.sub(r"\s+", " ", norm)
    grams = Counter()
    for w in norm.split():
        if w in STOPWORDS:
            continue
        grams[f"w:{w}"] += 2.5
        padded = f"^{w}$"
        for i in range(max(1, len(padded) - n + 1)):
            grams[padded[i : i + n]] += 1.0
    return grams


def _cosine_sim(c1: Counter, c2: Counter) -> float:
    if not c1 or not c2:
        return 0.0
    common = set(c1.keys()) & set(c2.keys())
    if not common:
        return 0.0
    dot = sum(c1[k] * c2[k] for k in common)
    n1 = math.sqrt(sum(v * v for v in c1.values()))
    n2 = math.sqrt(sum(v * v for v in c2.values()))
    return dot / (n1 * n2) if n1 and n2 else 0.0


def extract_entities(text: str, user_lat: float | None, user_lon: float | None) -> dict:
    lower = (text or "").lower()
    ghat_name = None
    for alias, canonical in GHAT_ALIASES.items():
        if alias in lower:
            ghat_name = canonical
            break

    dist_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:km|kilometer|kilometre)", lower)
    urgency = "critical" if any(w in lower for w in ("urgent", "emergency", "108", "112", "unconscious", "bleeding", "missing child", "అత్యవసర", "आपातकाल")) else "normal"

    return {
        "ghat_name": ghat_name,
        "preferred_distance_km": float(dist_match.group(1)) if dist_match else None,
        "urgency": urgency,
        "location_granted": user_lat is not None and user_lon is not None,
    }


def classify_intent_hybrid(text: str) -> tuple[str, float]:
    q_vec = _char_ngrams(text)
    best_intent = "GENERAL_PILGRIM_FAQ"
    best_score = 0.0

    for intent, protos in INTENT_PROTOTYPES.items():
        max_proto_sim = max(_cosine_sim(q_vec, _char_ngrams(p)) for p in protos)
        if max_proto_sim > best_score:
            best_score = max_proto_sim
            best_intent = intent

    if best_score < 0.22:
        return "UNKNOWN", round(best_score, 2)
    return best_intent, round(min(0.98, best_score * 1.45), 2)


def _fetch_records_for_intent(intent: str, entities: dict, query: str, user_lat: float | None, user_lon: float | None):
    records = []
    if intent in ("FIND_GHAT", "FIND_NEAREST_GHAT", "GHAT_TIMINGS"):
        ghats = [g.to_dict() for g in Ghat.query.filter_by(is_active=True).all()]
        if entities.get("ghat_name"):
            exact = [g for g in ghats if g["name"] == entities["ghat_name"]]
            if exact:
                ghats = exact
        records.extend(ghats)
        if intent == "GHAT_TIMINGS":
            records.extend([k.to_dict() for k in KnowledgeRecord.query.filter_by(topic="ghat_timings", is_active=True).all()])
    elif intent in ("FIND_HOSPITAL", "FIND_MEDICAL_HELP", "MEDICAL_EMERGENCY"):
        records.extend([h.to_dict() for h in Hospital.query.filter_by(is_active=True).all()])
        records.extend([c.to_dict() for c in TemporaryMedicalCamp.query.filter_by(is_active=True).all()])
        if intent == "MEDICAL_EMERGENCY":
            records.extend([e.to_dict() for e in EmergencyContact.query.filter_by(is_active=True).all() if e.phone_number in ("112", "108")])
    elif intent == "FIND_WASHROOM":
        records.extend([t.to_dict() for t in PublicToilet.query.filter_by(is_active=True).all()])
    elif intent == "FIND_DRINKING_WATER":
        records.extend([w.to_dict() for w in DrinkingWaterPoint.query.filter_by(is_active=True).all()])
    elif intent == "FIND_POLICE_HELP":
        records.extend([p.to_dict() for p in PoliceHelpdesk.query.filter_by(is_active=True).all()])
    elif intent == "FIND_PARKING":
        records.extend([p.to_dict() for p in ParkingFacility.query.filter_by(is_active=True).all()])
    elif intent == "FIND_TRANSPORT":
        records.extend([t.to_dict() for t in TransportRoute.query.filter_by(is_active=True).all()])
    elif intent in ("MISSING_CHILD", "LOST_AND_FOUND"):
        records.extend([e.to_dict() for e in EmergencyContact.query.filter_by(is_active=True).all() if e.phone_number in ("112", "1098", "100")])
        records.extend([p.to_dict() for p in PoliceHelpdesk.query.filter_by(is_active=True).all()])
        records.extend([k.to_dict() for k in KnowledgeRecord.query.filter_by(topic="lost_and_found", is_active=True).all()])
    elif intent == "EMERGENCY_CONTACT":
        records.extend([e.to_dict() for e in EmergencyContact.query.filter_by(is_active=True).all()])
    elif intent == "GENERAL_PILGRIM_FAQ":
        faqs = [f.to_dict() for f in FAQ.query.filter_by(is_active=True).all()]
        q_vec = _char_ngrams(query)
        scored = sorted(faqs, key=lambda f: _cosine_sim(q_vec, _char_ngrams(f["question"] + " " + f["answer"])), reverse=True)
        if scored and _cosine_sim(q_vec, _char_ngrams(scored[0]["question"] + " " + scored[0]["answer"])) >= 0.16:
            records.extend(scored[:2])

    # Distance-sort if user coordinates or named ghat anchor are available
    anchor_lat, anchor_lon = user_lat, user_lon
    if anchor_lat is None and entities.get("ghat_name"):
        ghat = Ghat.query.filter_by(name=entities["ghat_name"], is_active=True).first()
        if ghat:
            anchor_lat, anchor_lon = ghat.latitude, ghat.longitude

    with_coords = [r for r in records if r.get("latitude") is not None and r.get("longitude") is not None]
    without_coords = [r for r in records if r.get("latitude") is None or r.get("longitude") is None]
    if anchor_lat is not None and anchor_lon is not None and with_coords:
        with_coords = sort_by_distance(with_coords, anchor_lat, anchor_lon)
    return (with_coords + without_coords)[:4]


def _format_structured_answer(intent: str, lang: str, records: list[dict], entities: dict) -> str:
    lines = []
    if intent in ("MEDICAL_EMERGENCY", "EMERGENCY_CONTACT"):
        lines.append(_t(lang, "emergency"))
    elif intent == "MISSING_CHILD":
        lines.append(_t(lang, "missing_child"))
    elif intent == "LOST_AND_FOUND":
        lines.append(_t(lang, "lost_found"))

    if not entities.get("location_granted") and intent in ("FIND_NEAREST_GHAT", "FIND_HOSPITAL", "FIND_WASHROOM", "FIND_DRINKING_WATER"):
        lines.append(_t(lang, "ask_area"))

    for idx, r in enumerate(records, 1):
        title = r.get("name") or r.get("question") or "Verified Record"
        desc = r.get("description") or r.get("answer") or ""
        addr = r.get("address") or ""
        hrs = r.get("timings") or r.get("operating_hours") or ""
        phone = r.get("phone_number") or r.get("phone") or ""
        dist = f" • {r['distance_km']} km" if r.get("distance_km") is not None else ""
        label = r.get("public_label") or r.get("verification_status") or ""
        src = r.get("source") or ""
        meta_parts = [p for p in [addr, hrs, f"Tel: {phone}" if phone else "", label] if p]
        lines.append(f"{idx}. {title}{dist}\n   {desc}\n   " + " | ".join(meta_parts) + (f"\n   Source: {src}" if src else ""))

    return "\n\n".join(lines).strip()


def generate_ai_response(
    user_message: str,
    preferred_language: str = "auto",
    history=None,
    user_lat: float | None = None,
    user_lon: float | None = None,
) -> dict:
    lang, lang_conf, low_lang_conf = detect_language_with_confidence(user_message, preferred_language)
    entities = extract_entities(user_message, user_lat, user_lon)
    intent, intent_conf = classify_intent_hybrid(user_message)

    if low_lang_conf and preferred_language == "auto" and len((user_message or "").strip()) < 4:
        return {
            "answer": _t(lang, "low_conf"),
            "language": lang,
            "language_confidence": lang_conf,
            "low_language_confidence": True,
            "intent": "CLARIFICATION",
            "entities": entities,
            "confidence": 0.4,
            "sources": [],
            "is_unanswered": False,
            "escalate_recommended": False,
            "ai_mode": "hybrid_nlu",
        }

    if intent == "GREETING":
        return {
            "answer": _t(lang, "greeting"),
            "language": lang,
            "language_confidence": lang_conf,
            "low_language_confidence": False,
            "intent": "GREETING",
            "entities": entities,
            "confidence": 0.95,
            "sources": [],
            "is_unanswered": False,
            "escalate_recommended": False,
            "ai_mode": "hybrid_nlu",
        }

    records = _fetch_records_for_intent(intent, entities, user_message, user_lat, user_lon)

    if intent == "UNKNOWN" or not records:
        return {
            "answer": _t(lang, "no_data"),
            "language": lang,
            "language_confidence": lang_conf,
            "low_language_confidence": low_lang_conf,
            "intent": intent,
            "entities": entities,
            "confidence": intent_conf,
            "sources": [],
            "is_unanswered": True,
            "escalate_recommended": True,
            "ai_mode": "hybrid_nlu",
        }

    answer = _format_structured_answer(intent, lang, records, entities)
    sources = [
        {
            "name": r.get("name") or r.get("question", "Record"),
            "source": r.get("source", ""),
            "source_url": r.get("source_url"),
            "verification_status": r.get("verification_status", "PENDING"),
            "public_label": r.get("public_label", ""),
            "applicable_year": r.get("applicable_year", ""),
            "last_verified_at": r.get("last_verified_at"),
            "distance_km": r.get("distance_km"),
            "latitude": r.get("latitude"),
            "longitude": r.get("longitude"),
        }
        for r in records
    ]

    return {
        "answer": answer,
        "language": lang,
        "language_confidence": lang_conf,
        "low_language_confidence": low_lang_conf,
        "intent": intent,
        "entities": entities,
        "confidence": max(0.65, intent_conf),
        "sources": sources,
        "is_unanswered": False,
        "escalate_recommended": intent in ("MEDICAL_EMERGENCY", "MISSING_CHILD"),
        "ai_mode": Config.AI_PROVIDER if Config.AI_PROVIDER != "demo" and Config.LLM_API_KEY else "hybrid_nlu",
    }

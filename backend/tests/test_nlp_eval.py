import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from services.ai_service import classify_intent_hybrid, detect_language_with_confidence, extract_entities


NLP_EVAL_DATASET = [
    # FIND_WASHROOM (20 phrasings across languages + code-mix)
    ("Where is the nearest washroom?", "en", "FIND_WASHROOM"),
    ("Where can I use the toilet?", "en", "FIND_WASHROOM"),
    ("Is there a restroom nearby?", "en", "FIND_WASHROOM"),
    ("Need a bathroom near Pushkar Ghat", "en", "FIND_WASHROOM"),
    ("Public toilet location please", "en", "FIND_WASHROOM"),
    ("Washroom ekkada undi?", "te", "FIND_WASHROOM"),
    ("Toilet ekkada undi?", "te", "FIND_WASHROOM"),
    ("దగ్గరలో టాయిలెట్ ఎక్కడ ఉంది?", "te", "FIND_WASHROOM"),
    ("మరుగుదొడ్డి ఎక్కడ ఉంది?", "te", "FIND_WASHROOM"),
    ("బాత్రూమ్ ఎక్కడ దొరుకుతుంది?", "te", "FIND_WASHROOM"),
    ("शौचालय कहाँ मिलेगा?", "hi", "FIND_WASHROOM"),
    ("टॉयलेट कहाँ है?", "hi", "FIND_WASHROOM"),
    ("पास में बाथरूम कहाँ है?", "hi", "FIND_WASHROOM"),
    ("shauchalaya kahan hai?", "hi", "FIND_WASHROOM"),
    ("அருகில் கழிப்பறை எங்கே?", "ta", "FIND_WASHROOM"),
    ("டாய்லெட் எங்கே உள்ளது?", "ta", "FIND_WASHROOM"),
    ("நல்ல கழிப்பறை எங்கே?", "ta", "FIND_WASHROOM"),
    ("ନିକଟରେ ଶୌଚାଳୟ କେଉଁଠି ଅଛି?", "or", "FIND_WASHROOM"),
    ("ଟଏଲେଟ୍ କେଉଁଠି ଅଛି?", "or", "FIND_WASHROOM"),
    ("Sanitation facility near railway station", "en", "FIND_WASHROOM"),
    # FIND_HOSPITAL
    ("Where is the nearest hospital?", "en", "FIND_HOSPITAL"),
    ("Find a hospital near Pushkar Ghat", "en", "FIND_HOSPITAL"),
    ("Government hospital address", "en", "FIND_HOSPITAL"),
    ("Hospital ekkada undi?", "te", "FIND_HOSPITAL"),
    ("దగ్గరలో ఆసుపత్రి ఎక్కడ ఉంది?", "te", "FIND_HOSPITAL"),
    ("ప్రభుత్వ ఆసుపత్రి ఎక్కడ ఉంది?", "te", "FIND_HOSPITAL"),
    ("नजदीकी अस्पताल कहाँ है?", "hi", "FIND_HOSPITAL"),
    ("सरकारी अस्पताल कहाँ है?", "hi", "FIND_HOSPITAL"),
    ("aspatal kahan hai?", "hi", "FIND_HOSPITAL"),
    ("அருகிலுள்ள மருத்துவமனை எங்கே?", "ta", "FIND_HOSPITAL"),
    ("ନିକଟତମ ଡାକ୍ତରଖାନା କେଉଁଠି ଅଛି?", "or", "FIND_HOSPITAL"),
    # FIND_DRINKING_WATER
    ("Where can I find drinking water?", "en", "FIND_DRINKING_WATER"),
    ("I am thirsty, need water", "en", "FIND_DRINKING_WATER"),
    ("Drinking water kiosk nearby", "en", "FIND_DRINKING_WATER"),
    ("తాగడానికి నీరు ఎక్కడ ఉంది?", "te", "FIND_DRINKING_WATER"),
    ("మంచినీరు ఎక్కడ దొరుకుతుంది?", "te", "FIND_DRINKING_WATER"),
    ("neeru ekkada undi?", "te", "FIND_DRINKING_WATER"),
    ("पीने का पानी कहाँ मिलेगा?", "hi", "FIND_DRINKING_WATER"),
    ("peene ka paani kahan hai?", "hi", "FIND_DRINKING_WATER"),
    ("குடிநீர் எங்கே கிடைக்கும்?", "ta", "FIND_DRINKING_WATER"),
    ("ପିଇବା ପାଣି କେଉଁଠି ମିଳିବ?", "or", "FIND_DRINKING_WATER"),
    # MISSING_CHILD
    ("My child is missing near Pushkar Ghat", "en", "MISSING_CHILD"),
    ("Lost my kid in the crowd", "en", "MISSING_CHILD"),
    ("పిల్లలు తప్పిపోయారు సహాయం చేయండి", "te", "MISSING_CHILD"),
    ("मेरा बच्चा खो गया है", "hi", "MISSING_CHILD"),
    ("என் குழந்தை காணவில்லை", "ta", "MISSING_CHILD"),
    ("ମୋ ପିଲା ହଜିଯାଇଛି", "or", "MISSING_CHILD"),
    # GHAT_TIMINGS / FIND_NEAREST_GHAT
    ("What are the ghat timings for 2027?", "en", "GHAT_TIMINGS"),
    ("Where is the nearest ghat?", "en", "FIND_NEAREST_GHAT"),
    ("సమీప ఘాట్ ఎక్కడ ఉంది?", "te", "FIND_NEAREST_GHAT"),
    ("नजदीकी घाट कहाँ है?", "hi", "FIND_NEAREST_GHAT"),
    ("ନିକଟତମ ଘାଟ କେଉଁଠି ଅଛି?", "or", "FIND_NEAREST_GHAT"),
]


def test_multilingual_nlp_accuracy():
    lang_hits = 0
    intent_hits = 0
    for text, expected_lang, expected_intent in NLP_EVAL_DATASET:
        det_lang, _, _ = detect_language_with_confidence(text, "auto")
        det_intent, _ = classify_intent_hybrid(text)
        if det_lang == expected_lang:
            lang_hits += 1
        if det_intent == expected_intent or (
            expected_intent in ("FIND_GHAT", "FIND_NEAREST_GHAT", "GHAT_TIMINGS")
            and det_intent in ("FIND_GHAT", "FIND_NEAREST_GHAT", "GHAT_TIMINGS")
        ):
            intent_hits += 1

    total = len(NLP_EVAL_DATASET)
    lang_acc = lang_hits / total
    intent_acc = intent_hits / total
    assert lang_acc >= 0.85, f"Language accuracy too low: {lang_acc:.2%}"
    assert intent_acc >= 0.85, f"Intent accuracy too low: {intent_acc:.2%}"


def test_entity_extraction():
    ent = extract_entities("Find a hospital near Pushkar Ghat within 2 km urgently", 17.0, 81.7)
    assert ent["ghat_name"] == "Pushkar Ghat (Main)"
    assert ent["preferred_distance_km"] == 2.0
    assert ent["urgency"] == "critical"
    assert ent["location_granted"] is True

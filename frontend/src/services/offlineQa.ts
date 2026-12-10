import { FacilityRecord, OfflineBundle } from "../types";

export function detectOfflineLanguage(text: string): string {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0B00-\u0B7F]/.test(text)) return "or";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml";
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return "en";
}

export function answerOfflineQuestion(
  query: string,
  bundle: OfflineBundle | null,
  language: string
): { answer: string; matched: boolean; detectedLanguage: string } {
  const detectedLanguage = language === "auto" ? detectOfflineLanguage(query) : language;

  if (!bundle) {
    return {
      matched: false,
      detectedLanguage,
      answer:
        "You are offline and no offline data has been downloaded yet. Please connect to the internet once and tap 'Download for Offline Use', or call 112 / 108 / 100 for emergencies.",
    };
  }

  const q = query.toLowerCase();
  const allFacilities: FacilityRecord[] = [
    ...bundle.ghats,
    ...bundle.medical_facilities,
    ...bundle.police_stations,
    ...bundle.public_facilities,
  ];

  // Check FAQs first
  if (bundle.faqs?.length) {
    const words = q.split(/\s+/).filter((w) => w.length > 3);
    const matchedFaq = bundle.faqs.find((f) =>
      words.some((w) => f.question.toLowerCase().includes(w))
    );
    if (matchedFaq) {
      return {
        matched: true,
        detectedLanguage,
        answer: `[OFFLINE CACHED FAQ]\n${matchedFaq.question}\n${matchedFaq.answer}\nSource: ${matchedFaq.source}`,
      };
    }
  }

  let hits: Array<{ name: string; details: string }> = [];

  if (/emergency|ambulance|108|112|police|accident|అత్యవసర|ఆంబులెన్స్|आपातकाल|एम्बुलेंस/.test(q)) {
    hits = bundle.emergency_contacts.slice(0, 4).map((c) => ({
      name: `${c.name} (${c.phone_number})`,
      details: c.description,
    }));
  } else if (/ghat|snanam|aarti|timing|ఘాట్|घाट|ଘାଟ|காட்|ಘಾಟ್/.test(q)) {
    hits = bundle.ghats.slice(0, 4).map((g) => ({
      name: g.name,
      details: `${g.address} | ${g.timings}`,
    }));
  } else if (/hospital|medical|doctor|clinic|ఆసుపత్రి|వైద్య|अस्पताल|चिकित्सा|ଡାକ୍ତରଖାନା|மருத்துவ/.test(q)) {
    hits = bundle.medical_facilities.slice(0, 3).map((m) => ({
      name: m.name,
      details: `${m.address} | ${m.operating_hours} | Tel: ${m.phone || "108"}`,
    }));
  } else if (/water|drink|thirst|నీరు|త్రాగునీరు|पानी|ପାଣି|தண்ணீர்|ನೀರು/.test(q)) {
    hits = allFacilities
      .filter((f) => f.category === "drinking_water")
      .slice(0, 3)
      .map((f) => ({ name: f.name, details: `${f.address} | ${f.operating_hours || ""}` }));
  } else if (/toilet|washroom|restroom|టాయిలెట్|शौचालय|ଟଏଲେଟ୍/.test(q)) {
    hits = allFacilities
      .filter((f) => f.category === "toilet")
      .slice(0, 3)
      .map((f) => ({ name: f.name, details: `${f.address} | ${f.operating_hours || ""}` }));
  } else if (/parking|bus|train|railway|food|stay|shelter|బస్సు|पार्किंग|बस/.test(q)) {
    hits = allFacilities
      .filter((f) => ["parking", "bus_stop", "railway_station", "food", "accommodation"].includes(f.category))
      .slice(0, 4)
      .map((f) => ({ name: f.name, details: `${f.address} | ${f.operating_hours || ""}` }));
  } else {
    const words = q.split(/\s+/).filter((w) => w.length > 3);
    hits = allFacilities
      .filter((f) => words.some((w) => f.name.toLowerCase().includes(w) || f.description.toLowerCase().includes(w)))
      .slice(0, 3)
      .map((f) => ({ name: f.name, details: `${f.address} | ${f.operating_hours || f.timings || ""}` }));
  }

  if (hits.length === 0) {
    return {
      matched: false,
      detectedLanguage,
      answer:
        "[OFFLINE MODE] No cached record matched your question. Your question can be queued for online sync, or please call 112 / 108 / 100 for urgent help.",
    };
  }

  const formatted = hits.map((h, i) => `${i + 1}. ${h.name} — ${h.details}`).join("\n");
  return {
    matched: true,
    detectedLanguage,
    answer: `[OFFLINE CACHED DATA — Last synced: ${bundle.synced_at.slice(0, 10)}]\n${formatted}\n${bundle.data_notice || "Includes verified permanent facilities and historical Pushkaralu references."}`,
  };
}

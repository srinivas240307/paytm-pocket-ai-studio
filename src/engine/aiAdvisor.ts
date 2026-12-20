import { State, day, date, MapN } from "../data/seedData";
import { active, balance, money as M, Action, parse } from "./walletEngine";
import { stats } from "./safeToSpend";
const rows =
  `How much can I spend today?|आज कितना खर्च कर सकता हूँ?|ఈరోజు ఎంత ఖర్చు చేయగలను?|ಇಂದು ಎಷ್ಟು ಖರ್ಚು ಮಾಡಬಹುದು?
Where did my money go this month?|इस महीने पैसा कहाँ गया?|ఈ నెల నా డబ్బు ఎక్కడ ఖర్చైంది?|ಈ ತಿಂಗಳು ನನ್ನ ಹಣ ಎಲ್ಲಿಗೆ ಹೋಯಿತು?
Can I afford a ₹2,500 shopping purchase?|क्या ₹2,500 की खरीदारी कर सकता हूँ?|₹2,500 కొనుగోలు చేయగలనా?|₹2,500 ಖರೀದಿಸಬಹುದೇ?
Help me save ₹2,000 next month.|अगले महीने ₹2,000 बचाएँ|వచ్చే నెల ₹2,000 ఆదా చేయాలి|ಮುಂದಿನ ತಿಂಗಳು ₹2,000 ಉಳಿಸಿ
Reduce my food expenses by 20%.|खाने का खर्च 20% घटाएँ|ఆహార ఖర్చు 20% తగ్గించండి|ಆಹಾರ ವೆಚ್ಚ 20% ಇಳಿಸಿ
Which merchants offer rewards near me?|पास के ऑफर दिखाएँ|దగ్గరలో ఆఫర్లు ఏవి?|ಹತ್ತಿರದ ಕೊಡುಗೆಗಳು ಯಾವುವು?
Create a travel pocket for Goa.|गोवा यात्रा पॉकेट बनाएँ|గోవా ప్రయాణ పాకెట్ సృష్టించండి|ಗೋವಾ ಪ್ರಯಾಣ ಪಾಕೆಟ್ ರಚಿಸಿ
Explain my budget in Telugu.|तेलुगु में बजट समझाएँ|నా బడ్జెట్ తెలుగులో వివరించండి|ತೆಲುಗಿನಲ್ಲಿ ಬಜೆಟ್ ವಿವರಿಸಿ
Home|होम|హోమ్|ಮುಖಪುಟ
Pockets|पॉकेट|పాకెట్లు|ಪಾಕೆಟ್
Scan & Pay|स्कैन करें|స్కాన్ చేయండి|ಸ್ಕ್ಯಾನ್ ಮಾಡಿ
Ramya AI|Ramya AI|Ramya AI|Ramya AI
Activity|गतिविधि|లావాదేవీలు|ಚಟುವಟಿಕೆ
Wallet balance|वॉलेट बैलेंस|వాలెట్ నిల్వ|ವಾಲೆಟ್ ಮೊತ್ತ
Add Money|पैसे जोड़ें|జమ చేయండి|ಹಣ ಸೇರಿಸಿ
Send Money|भेजें|పంపండి|ಕಳಿಸಿ
History|इतिहास|చరిత్ర|ಇತಿಹಾಸ
Safe to spend|खर्च की सीमा|ఖర్చు పరిమితి|ಖರ್ಚಿನ ಮಿತಿ
Why?|क्यों?|ఎందుకు?|ಏಕೆ?
Today|आज|ఈ రోజు|ಇಂದು
You're safe to spend|खर्च की सीमा|ఖర్చు పరిమితి|ವೆಚ್ಚದ ಮಿತಿ
Protected|सुरक्षित|భద్రం|ಸುರಕ್ಷಿತ
days left|दिन शेष|రోజులు మిగిలాయి|ದಿನ ಬಾಕಿ
Smart Pockets|स्मार्ट पॉकेट|స్మార్ట్ పాకెట్లు|ಸ್ಮಾರ್ಟ್ ಪಾಕೆಟ್
View all|सभी देखें|అన్నీ|ಎಲ್ಲಾ
Food|भोजन|ఆహారం|ಆಹಾರ
Travel|यात्रा|ప్రయాణం|ಪ್ರಯಾಣ
Shopping|खरीदारी|షాపింగ్|ಖರೀದಿ
Entertainment|मनोरंजन|వినోదం|ಮನರಂಜನೆ
Savings|बचत|పొదుపు|ಉಳಿತಾಯ
Emergency|आपातकाल|అత్యవసరం|ತುರ್ತು
Pocket|पॉकेट|పాకెట్|ಪಾಕೆಟ್
Enter amount|राशि भरें|మొత్తం|ಮೊತ್ತ
Amount ₹|राशि ₹|మొత్తం ₹|ಮೊತ್ತ ₹
Review payment|भुगतान देखें|చెల్లింపు చూడండి|ಪಾವತಿ ಪರಿಶೀಲಿಸಿ
✨ AI Payment Recommendation|✨ AI भुगतान सुझाव|✨ AI చెల్లింపు సూచన|✨ AI ಪಾವತಿ ಸಲಹೆ
Available|उपलब्ध|అందుబాటులో|ಲಭ್ಯ
After Payment|भुगतान के बाद|చెల్లింపు తర్వాత|ಪಾವತಿ ನಂತರ
🎁 Merchant Reward|🎁 इनाम|🎁 బహుమతి|🎁 ಬಹುಮಾನ
🟢 Within daily budget|🟢 बजट में|🟢 బడ్జెట్ లోపల|🟢 ಮಿತಿಯೊಳಗೆ
Above daily budget|बजट से अधिक|బడ్జెట్ మించింది|ಮಿತಿ ಮೀರಿದೆ
Safe to spend after payment|भुगतान के बाद सीमा|చెల్లింపు తర్వాత పరిమితి|ಪಾವತಿ ನಂತರ ಮಿತಿ
Confirm & Pay|भुगतान करें|చెల్లించండి|ಪಾವತಿಸಿ
Change Payment Pocket|पॉकेट बदलें|పాకెట్ మార్చండి|ಪಾಕೆಟ್ ಬದಲಿಸಿ
This payment fits within your food budget and earns a ₹10 merchant-funded reward.|भोजन बजट में है और दुकानदार से ₹10 इनाम मिलेगा।|ఆహార బడ్జెట్‌లో ఉంది. వ్యాపారి ₹10 ఇస్తారు.|ಆಹಾರ ಮಿತಿಯೊಳಗೆ ಇದೆ. ವ್ಯಾಪಾರಿ ₹10 ನೀಡುತ್ತಾರೆ.
✨ Pocket AI Alert|✨ पॉकेट AI चेतावनी|✨ పాకెట్ AI హెచ్చరిక|✨ ಪಾಕೆಟ್ AI ಎಚ್ಚರಿಕೆ
Over budget|बजट से अधिक|బడ్జెట్ మించిన మొత్తం|ಮಿತಿ ಮೀರಿದ ಮೊತ್ತ
Your emergency money is safe.|आपकी आपात राशि सुरक्षित है।|అత్యవసర నిధి భద్రంగా ఉంది.|ತುರ್ತು ನಿಧಿ ಸುರಕ್ಷಿತವಾಗಿದೆ.
Suggested alternatives|सुझाए गए विकल्प|ప్రత్యామ్నాయాలు|ಪರ್ಯಾಯಗಳು
Create a Savings Goal|बचत लक्ष्य बनाएँ|పొదుపు లక్ష్యం|ಉಳಿತಾಯ ಗುರಿ
Adjust My Budget|बजट बदलें|బడ్జెట్ మార్చండి|ಬಜೆಟ್ ಬದಲಿಸಿ
Remind Me Next Month|अगले महीने याद दिलाएँ|వచ్చే నెల గుర్తు చేయండి|ಮುಂದಿನ ತಿಂಗಳು ನೆನಪಿಸಿ
Review Payment Options|भुगतान विकल्प देखें|చెల్లింపు ఎంపికలు|ಪಾವತಿ ಆಯ್ಕೆಗಳು
Payment successful|भुगतान सफल|చెల్లింపు విజయవంతం|ಪಾವತಿ ಯಶಸ್ವಿ
Done|पूर्ण|పూర్తి|ಮುಗಿದಿದೆ
Apply Plan|योजना लागू करें|అమలు చేయండి|ಯೋಜನೆ ಅನ್ವಯಿಸಿ
Next cycle|अगला चक्र|తదుపరి చక్రం|ಮುಂದಿನ ಚಕ್ರ
Current cycle|इस महीने|ఈ నెల|ಈ ತಿಂಗಳು
Good morning|सुप्रभात|శుభోదయం|ಶುಭೋದಯ
Simulated scanner · Select a demo QR|डेमो QR चुनें|డెమో QR ఎంచుకోండి|ಡೆಮೊ QR ಆಯ್ಕೆ ಮಾಡಿ
Matched by merchant category|व्यापारी श्रेणी|వ్యాపారి వర్గం|ವ್ಯಾಪಾರಿ ವರ್ಗ
Left today|आज शेष|ఈరోజు మిగిలింది|ಇಂದು ಉಳಿದಿದೆ
Food remaining|भोजन शेष|ఆహార నిల్వ|ಆಹಾರ ಬಾಕಿ
Cafe stamps|कैफ़े स्टैम्प|కేఫ్ స్టాంపులు|ಕೆಫೆ ಸ್ಟಾಂಪ್
Download receipt|रसीद डाउनलोड करें|రసీదు పొందండి|ರಶೀದಿ ಪಡೆಯಿರಿ
Welcome back|स्वागत है|స్వాగతం|ಸ್ವಾಗತ`
    .split("\n")
    .map((z) => z.split("|"));
export const translate = (t: string, l: number) =>
  rows.find((r) => r[0] === t)?.[l] || t;
export const chips = rows.slice(0, 8);
export function intent(q: string) {
  const i = chips.findIndex((r) => r.includes(q));
  return i >= 0
    ? i
    : [
        /today|daily/i,
        /where|month.*spend/i,
        /afford|headphone/i,
        /2,?000|next month/i,
        /food|20%/i,
        /reward|offer/i,
        /goa/i,
        /telugu/i,
        /last|longevity/i,
        /trend|review|discretionary/i,
        /5,?000|goal/i,
      ].findIndex((r) => r.test(q));
}
export function history(s: State, u: string) {
  return [
    ...s.log.filter((e) => e.u === u && e.k === "History"),
    ...active(s, u),
  ].filter((e) => e.t >= s.t - 90 * day);
}
// The purchase amount in a question, in paise. Unmarked numbers need 3+ digits.
export function askedAmount(q: string) {
  const m =
    q.match(/(?:₹|\brs\.?|\binr)\s*(\d[\d,]*(?:\.\d{1,2})?)/i) ||
    q.match(/\b(\d[\d,]{2,}(?:\.\d{1,2})?)\b/);
  if (!m) return undefined;
  try {
    return parse(m[1].replaceAll(",", ""));
  } catch {
    return undefined;
  }
}
export function advise(s: State, u: string, l: number, i: number, x = 250000) {
  const t = stats(s, u, x),
    b = balance(s, u),
    h = history(s, u);
  const sums: MapN = {};
  for (const e of h)
    if (date(e.t).slice(0, 7) === date(s.t).slice(0, 7))
      sums[e.category || "Other"] =
        (sums[e.category || "Other"] || 0) - e.principal;
  const tr = (...a: string[]) => a[l],
    T = (x: string) => translate(x, l);
  let action: Omit<Action, "u" | "id"> | undefined;
  let answer = tr(
    "Ask about today’s budget or choose a topic below.",
    "आज के बजट पर पूछें",
    "ఈరోజు బడ్జెట్ అడగండి",
    "ಇಂದಿನ ಮಿತಿ ಕೇಳಿ",
  );
  if (i === 0)
    answer = T("Safe to spend") + " · " + M(t.left) + " / " + M(t.allowance);
  if (i === 1)
    answer =
      Object.entries(sums)
        .map(([k, v]) => T(k) + " " + M(v))
        .join(" · ") || "₹0";
  if (i === 2)
    answer =
      M(x) +
      " · " +
      T("Shopping") +
      " " +
      M(b.Shopping || 0) +
      " · " +
      tr("Short by", "कमी", "లోటు", "ಕೊರತೆ") +
      " " +
      M(t.short) +
      " · " +
      M(t.forecast) +
      "/day";
  if (i === 3 || i === 4) {
    const x = i === 3 ? 90000 : Math.floor((b.Food || 0) / 5),
      parts: MapN =
        i === 3
          ? {
              Food: -x,
              Shopping: -70000,
              Entertainment: -40000,
              Savings: 200000,
            }
          : { Food: -x, Savings: x };
    answer =
      T(i === 3 ? "Next cycle" : "Current cycle") +
      " · " +
      T("Savings") +
      " +" +
      M(parts.Savings);
    if (
      x &&
      Object.entries(parts).every(
        ([p, v]) => v >= 0 || (!s.meta[u][p]?.lock && b[p] >= -v),
      )
    )
      action = { k: i === 3 ? "Rule" : "Move", parts };
    else
      answer = tr(
        "Insufficient open funds. Try a smaller food reduction.",
        "कम कटौती चुनें",
        "తక్కువ మొత్తం ఎంచుకోండి",
        "ಕಡಿಮೆ ಮೊತ್ತ ಆಯ್ಕೆಮಾಡಿ",
      );
  }
  if (i === 5)
    answer = [
      "Bengaluru Cafe · ₹10 / ₹100+",
      ...s.offers
        .filter((o) => o.start <= date(s.t) && o.end >= date(s.t))
        .map((o) => o.shop + " · " + o.title),
    ].join(" • ");
  if (i === 6) {
    answer = "Goa · " + T("Travel");
    action = { k: "Edit", name: "Goa" };
  }
  if (i === 7)
    answer =
      "మీ వాలెట్‌లో " +
      M(t.wallet) +
      ". రక్షిత మొత్తం " +
      M(t.locked) +
      ". ఈరోజు ఖర్చు పరిమితి " +
      M(t.left) +
      ".";
  if (i === 8)
    answer = Math.floor(t.free / (t.allowance || 1)) + " " + T("days left");
  if (i === 9)
    answer = [0, 30]
      .map((n) =>
        M(
          h
            .filter((e) => s.t - e.t >= n * day && s.t - e.t < (n + 30) * day)
            .reduce((a, e) => a - e.principal, 0),
        ),
      )
      .join(" vs ");
  if (i === 10) {
    answer = T("Create a Savings Goal") + " ₹5,000";
    action = {
      k: "Goal",
      name: "Savings",
      x: 500000,
      when: date(s.t + 90 * day),
    };
  }
  return { answer, action: action && { ...action, version: s.log.length } };
}

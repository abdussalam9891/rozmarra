/** Privacy page text. Keep it true to the code, and change every language together. */
import { AI_POINT } from "./ai-point";

export const hinglish = {
  updated: "Aakhri badlav: 14 December 2026",
  intro:
    "Rozmarra ghar ka kharcha likhne ke liye hai. Hum sirf wahi data rakhte hain jo app chalane ke liye chahiye. Na ads hain, na tracking, aur hum aapka data bechte nahi.",
  sections: [
    {
      title: "Kya save hota hai",
      points: [
        "Login: aapka email. Google se login karo to Google se aapka naam aur profile photo ka link bhi milta hai. Aapka Google password humein kabhi nahi milta.",
        "Ghar: ghar ka naam, aapka naam, aur kaun us ghar mein hai.",
        "Kharcha: amount, tareekh, category, items, payment ka tareeka, note, aur kisne likha.",
        "Technical jaankari: server ke logs mein IP address aur phone ya browser ki jaankari aa sakti hai. Yeh login aur security ke liye hai.",
        "Reminder: agar aap roz ka reminder on karte ho, to aapke phone ka notification address (push subscription) save hota hai. Settings mein reminder band karne pe ya logout karne pe yeh delete ho jata hai.",
        "Errors: agar app mein save fail ho ya koi screen na khule, to error ka chhota sa message aur aapka user ID save hota hai, taaki galti theek ki ja sake. Isme aapke kharche ki details nahi hoti.",
      ],
    },
    {
      title: "Kaun dekh sakta hai",
      points: [
        "Aapke ghar ke sab members us ghar ka poora kharcha aur sabke naam dekh sakte hain, purani entries bhi, aur pichhle 30 din mein delete ki hui entries bhi.",
        "Invite code se koi bhi aapke ghar mein jud sakta hai, isliye code sirf apnon ko do.",
        "Doosre gharon ke log aapka data nahi dekh sakte.",
        "App chalane wala database sambhalta hai, isliye woh technically data dekh sakta hai. Aisa sirf app theek karne ya aapki request poori karne ke liye hota hai.",
      ],
    },
    {
      title: "Data kahan rehta hai",
      points: [
        "Database aur login Supabase pe hai, aur app Vercel pe chalta hai. Google login Google se hota hai. Yeh companies app chalane ke liye data process karti hain.",
        "Database Mumbai mein hai. In companies ka kuch kaam India ke bahar ke servers pe bhi ho sakta hai.",
        AI_POINT,
      ],
    },
    {
      title: "Cookies aur aapka phone",
      points: [
        "Cookies sirf login, bhasha, theme aur chune hue ghar ko yaad rakhne ke liye hain. Tracking wali koi cookie nahi.",
        "App bina internet ke khule, isliye kuch pages phone pe save hote hain, aur yeh bhi ki kis ghar ke monthly bill aakhri baar daale gaye. Logout karne pe yeh hat jaate hain.",
        "Jo entries abhi sync nahi hui, woh logout ke baad bhi phone pe rehti hain, taaki kho na jaayein. Woh tabhi save hoti hain jab likhne wala is phone pe dobara login kare. Browser ya app ka data clear karne se woh bhi hat jaati hain.",
      ],
    },
    {
      title: "Data nikalna aur hatana",
      points: [
        "Settings se kisi bhi mahine ka kharcha CSV file mein nikal sakte ho.",
        "Delete ki hui entry 30 din tak rehti hai, taaki Settings → Haal mein delete kiye se wapas la sako. Uske baad woh database se apne aap hamesha ke liye hat jaati hai.",
        "Account hatane ke liye Settings mein sabse neeche “Account delete karo” dabao. Aapka login, email aur naam turant hat jaata hai. Jis ghar mein sirf aap ho, uska poora hisaab bhi hat jaata hai.",
        "Ghar mein aur log hain to aapki likhi entries unke hisaab mein bina naam ke rehti hain. Woh bhi hatwani hain to account delete karne se pehle humein likho.",
      ],
    },
  ],
  /** Replaces AI_POINT, for the AI company that LLM_PROVIDER names. */
  aiPoint: {
    anthropic: "“Likh ke daalo” mein likha text: pehle app khud padhta hai. Jo samajh na aaye, woh text ek AI company (Anthropic) ko sirf padhne ke liye bheja jata hai. Rozmarra woh text save nahi karta, sirf yeh ginti rakhta hai ki din mein kitni baar AI use hua.",
    gemini: "“Likh ke daalo” mein jo text aap likhte ho, woh padhne ke liye Google Gemini ko bheja jata hai. Google ise apne products behtar banane ke liye istemal kar sakta hai, aur uske reviewers ise padh sakte hain, isliye wahan kuch private mat likho. Rozmarra yeh text save nahi karta, sirf yeh ginti rakhta hai ki din mein kitni baar AI use hua.",
  },
  contactTitle: "Sawaal ya request",
  contactBefore: "Data dekhne, sudharne ya hatwane ke liye yahan likho:",
  contactFallback: "Data dekhne, sudharne ya hatwane ke liye usse baat karo jisne aapko Rozmarra diya.",
  changes: "Yeh page badlega to upar ki tareekh bhi badlegi.",
};

export type PrivacyCopy = typeof hinglish;

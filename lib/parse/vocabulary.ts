/**
 * Words the rule parser knows, by category: Hinglish spellings, English and
 * Hindi. A word that isn't here is left to the AI, so only add words that
 * clearly belong to one category.
 */
import { CATEGORY_KEYS, type CategoryKey } from "./categories";

const WORDS: Record<CategoryKey, string> = {
  groceries: `ration rashan kirana grocery groceries atta aata maida suji sooji besan poha chawal rice daal dal
    rajma chana chole sugar cheeni chini shakkar gud namak salt tel oil sarson masala masale haldi mirchi jeera dhaniya-powder
    chaipatti patti tea-leaves coffee bread pav biscuit biscuits namkeen maggi noodles anda ande egg eggs chicken murga
    mutton gosht keema machli fish meat soap sabun shampoo detergent surf vim dishwash toothpaste colgate brush jhadu
    phenyl harpic tissue pani water can bisleri ketchup jam achar papad dryfruits kaju badam
    राशन किराना आटा मैदा सूजी बेसन पोहा चावल दाल राजमा चना चीनी गुड़ नमक तेल मसाला हल्दी चायपत्ती ब्रेड बिस्कुट नमकीन
    मैगी अंडा अंडे चिकन मटन मछली साबुन शैम्पू टूथपेस्ट पानी`,
  dairy: `doodh dudh milk dahi curd paneer makhan butter ghee chaas lassi cheese cream malai amul
    दूध दही पनीर मक्खन घी छाछ लस्सी`,
  vegetables: `sabzi sabji subzi vegetables vegetable veggies aloo aalu potato pyaz pyaaz onion tamatar tomato bhindi gobi gobhi
    palak matar mirch gajar mooli baingan lauki karela adrak ginger lehsun lahsun garlic nimbu lemon dhaniya pudina
    fruit fruits phal kela kele banana seb apple aam mango angoor grapes santra orange anar papaya tarbooz
    सब्ज़ी सब्जी आलू प्याज प्याज़ टमाटर भिंडी गोभी पालक मटर गाजर अदरक लहसुन नींबू धनिया फल केला केले सेब आम`,
  eating_out: `chai tea samosa samose swiggy zomato pizza burger momo momos dosa idli biryani roll chaat golgappe panipuri
    vada vadapav pavbhaji restaurant hotel dhaba khana lunch dinner breakfast nashta nasta snacks juice icecream ice mithai
    jalebi paan coldrink coldrinks colddrink dominos kfc mcdonalds thali paratha
    चाय समोसा समोसे पिज़्ज़ा मोमो डोसा बिरयानी चाट खाना नाश्ता जूस मिठाई जलेबी पान`,
  bills: `bijli electricity light recharge mobile phone jio airtel vi wifi broadband internet net dth gas cylinder silinder
    newspaper akhbar paper netflix hotstar
    बिजली रिचार्ज मोबाइल फोन फ़ोन गैस सिलेंडर अख़बार अखबार`,
  travel: `petrol diesel cng fuel auto rickshaw riksha ola uber rapido taxi cab bus train metro ticket kiraya-auto parking toll
    fastag puncture flight
    पेट्रोल डीज़ल डीजल ऑटो रिक्शा टैक्सी बस ट्रेन मेट्रो टिकट`,
  shopping: `kapde kapda clothes shirt tshirt jeans pant kurta kurti saree sari suit dupatta joote jute shoes chappal sandal
    amazon flipkart myntra meesho bag belt watch ghadi khilona toys toy
    कपड़े कपड़ा शर्ट कुर्ता साड़ी जूते चप्पल खिलौना`,
  health: `dawai dawa dawaai dawaiyan medicine medicines medical doctor dr hospital clinic test checkup crocin syrup bandage gym
    दवाई दवा डॉक्टर अस्पताल`,
  education: `school fees fee tuition coaching kitab kitaab book books copy pen pencil stationery college exam
    स्कूल फीस फ़ीस ट्यूशन किताब कॉपी`,
  rent: `rent kiraya emi loan kist
    किराया लोन किस्त`,
  other: "",
};

const BY_WORD = new Map<string, CategoryKey>(
  CATEGORY_KEYS.flatMap((key) =>
    WORDS[key]
      .normalize("NFC")
      .split(/\s+/)
      .filter((w) => w && !w.includes("-"))
      .map((w) => [w, key] as const),
  ),
);

/** Known only next to something else: "gas bill", "hara dhaniya", "school bag". Never decides the category alone. */
const COMPANIONS = new Set(
  `bill wala wali wale packet ka-packet patta cold drink drinks hari hara fresh chota bada ghar room bachche bachchon
   बिल वाला वाली हरा हरी घर`
    .normalize("NFC")
    .split(/\s+/),
);

/** Category of an item, or null when any of its words is unknown. */
export function knownCategory(words: string[]): CategoryKey | null {
  const found: CategoryKey[] = [];
  for (const w of words) {
    const key = BY_WORD.get(w);
    if (key) found.push(key);
    else if (!COMPANIONS.has(w)) return null;
  }
  if (found.length === 0) return null;
  // "school bag" / "mobile cover": two different categories, so it's a guess.
  return found.every((k) => k === found[0]) ? found[0] : null;
}

/**
 * "hari mirch dhaniya matar" → "hari mirch, dhaniya, matar": vegetables written in a row
 * are several things, each with the words in front of it ("hari"). Other categories
 * stay one name: "school fees" and "sarson tel" are one thing each.
 */
export function listedVegetables(words: string[]): string {
  const groups: string[][] = [];
  let current: string[] = [];
  for (const w of words) {
    current.push(w);
    if (BY_WORD.get(w.toLowerCase().normalize("NFC")) === "vegetables") {
      groups.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    if (groups.length === 0) return words.join(" ");
    groups.at(-1)!.push(...current);
  }
  return groups.map((g) => g.join(" ")).join(groups.length >= 2 ? ", " : " ");
}

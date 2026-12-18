export type IngredientType =
  | "hop"
  | "citrus"
  | "grain"
  | "bean"
  | "nib"
  | "oat"
  | "mango"
  | "salt"
  | "berry"
  | "kokum";

export type MotifType =
  | "flames"
  | "waves"
  | "stars"
  | "rays"
  | "halftone"
  | "rings";

export type BreathType =
  | "fire"
  | "frost"
  | "steam"
  | "sparkle"
  | "juice"
  | "sour";

export interface BeerMark {
  phrase: string;
  noteTitle: string;
  noteText: string;
  style: "band" | "underline" | "ring";
}

export interface TastingNote {
  title: string;
  text: string;
  splatColor: string;
}

export interface BeerIngredient {
  type: IngredientType;
  label: string;
  color?: string;
}

export interface BeerColors {
  can: string;
  canAlt: string;
  labelInk: string;
  accent: string;
  deep: string;
  lid: string;
  liquid: string;
  foam: string;
  wash: string;
}

export interface Beer {
  id: string;
  index: number;
  code: string;
  name: string;
  style: string;
  canWord: string;
  release: string;
  abv: number;
  ibu: number;
  volume: string;
  price: number;
  serveTemp: number;
  features: [string, string, string];
  blurb: string;
  description: string;
  marks: [BeerMark, BeerMark, BeerMark];
  notes: [TastingNote, TastingNote, TastingNote];
  pourNote: string;
  colors: BeerColors;
  motif: MotifType;
  ingredients: [BeerIngredient, BeerIngredient, BeerIngredient];
  breath: BreathType;
  windUnit: string;
}

export const BEERS: Beer[] = [
  {
    id: "ember",
    index: 0,
    code: "01",
    name: "Ember",
    style: "West Coast IPA",
    canWord: "EMBER",
    release: "Batch 04 · Core",
    abv: 6.5,
    ibu: 62,
    volume: "500 ml",
    price: 240,
    serveTemp: 5,
    features: ["Double Dry-Hopped", "Unfiltered", "Cryo Citra"],
    blurb:
      "Our loudest can. Piney resin up front, a flash of grapefruit, and a bitterness that knows exactly when to leave.",
    description:
      "Our loudest can. Piney resin up front, a flash of grapefruit, and a bitterness that knows exactly when to leave. Brewed for people who read the hop bill first.",
    marks: [
      {
        phrase: "loudest can.",
        noteTitle: "Loudest can",
        noteText: "Double dry-hopped in the brite tank for straight-up aromatic punch.",
        style: "band",
      },
      {
        phrase: "flash of grapefruit,",
        noteTitle: "Flash of grapefruit",
        noteText: "Pithy citrus from a heavy whirlpool of Citra.",
        style: "underline",
      },
      {
        phrase: "hop bill",
        noteTitle: "The hop bill",
        noteText: "Simcoe, Mosaic and Columbus — all printed right here.",
        style: "ring",
      },
    ],
    notes: [
      {
        title: "GRAPEFRUIT",
        text: "Pithy citrus from a heavy whirlpool of Citra.",
        splatColor: "#f39c4b",
      },
      {
        title: "PINE RESIN",
        text: "Mosaic dry-hop, sticky and green.",
        splatColor: "#2a6e3f",
      },
      {
        title: "TOASTED MALT",
        text: "A thin crust of caramel to hold it all up.",
        splatColor: "#16120e",
      },
    ],
    pourNote: "ember pours bright gold",
    colors: {
      can: "#d23a22",
      canAlt: "#f09f24",
      labelInk: "#ffffff",
      accent: "#d23a22",
      deep: "#6e170a",
      lid: "#d9dfe5",
      liquid: "#c85b18",
      foam: "#f8ecd7",
      wash: "#f2cfc6",
    },
    motif: "flames",
    ingredients: [
      { type: "hop", label: "Hop Cone", color: "#7db83d" },
      { type: "citrus", label: "Pink Grapefruit", color: "#ef6c57" },
      { type: "grain", label: "Roasted Malt", color: "#8c4a27" },
    ],
    breath: "fire",
    windUnit: "HOPS / SEC",
  },
  {
    id: "tide",
    index: 1,
    code: "02",
    name: "Tide",
    style: "Coastal Lager",
    canWord: "TIDE",
    release: "Batch 11 · Core",
    abv: 4.8,
    ibu: 18,
    volume: "500 ml",
    price: 190,
    serveTemp: 3,
    features: ["6-Week Lagering", "Sea Salt", "Key Lime"],
    blurb:
      "Lagered for six slow weeks and finished with a pinch of sea salt. Clean, cold and gone before you notice.",
    description:
      "Lagered for six slow weeks and finished with a pinch of sea salt. Clean, crisp and gone before you notice, with a snap of lime peel at the rim.",
    marks: [
      {
        phrase: "six slow weeks",
        noteTitle: "Six slow weeks",
        noteText: "Horizontal tank lagering at 1°C until every rough edge drops clear.",
        style: "band",
      },
      {
        phrase: "pinch of sea salt.",
        noteTitle: "Pinch of sea salt",
        noteText: "Hand-harvested Gokarna sea salt wakes up the finish.",
        style: "underline",
      },
      {
        phrase: "lime peel",
        noteTitle: "Lime peel",
        noteText: "Freshly zested Gondhoraj lime added at knockout.",
        style: "ring",
      },
    ],
    notes: [
      {
        title: "KEY LIME",
        text: "Bright zesty snap across the front of the tongue.",
        splatColor: "#78c242",
      },
      {
        title: "SEA SPRAY",
        text: "Clean mineral salinity that makes the next sip faster.",
        splatColor: "#2457d6",
      },
      {
        title: "CRISP PILS",
        text: "Water-cracker lightness, bone dry and snappy.",
        splatColor: "#16120e",
      },
    ],
    pourNote: "tide pours crystal pale",
    colors: {
      can: "#2457d6",
      canAlt: "#8bb8ff",
      labelInk: "#ffffff",
      accent: "#2457d6",
      deep: "#0f2970",
      lid: "#d9dfe5",
      liquid: "#e5b83b",
      foam: "#faf7ef",
      wash: "#c8d7f5",
    },
    motif: "waves",
    ingredients: [
      { type: "citrus", label: "Green Lime", color: "#68b030" },
      { type: "salt", label: "Sea Salt", color: "#c9e2f5" },
      { type: "grain", label: "Pilsner Malt", color: "#e0c27a" },
    ],
    breath: "frost",
    windUnit: "LIMES / SEC",
  },
  {
    id: "nightjar",
    index: 2,
    code: "03",
    name: "Nightjar",
    style: "Coffee Oat Stout",
    canWord: "NIGHTJAR",
    release: "Batch 07 · Dark",
    abv: 7.2,
    ibu: 35,
    volume: "500 ml",
    price: 260,
    serveTemp: 9,
    features: ["Estate Cold Brew", "Flaked Oats", "Cacao Nibs"],
    blurb:
      "Midnight in a can. Cold-brewed estate coffee, a silky oat body and roasted cacao nibs.",
    description:
      "Midnight in a can. Cold-brewed Coorg estate coffee folded into a silky oat body, finished with roasted cacao nibs that linger like dark chocolate.",
    marks: [
      {
        phrase: "estate coffee",
        noteTitle: "Coorg estate coffee",
        noteText: "Single-origin washed Arabica steeped cold for 18 hours.",
        style: "band",
      },
      {
        phrase: "silky oat body,",
        noteTitle: "Silky oat body",
        noteText: "Twenty percent flaked oats give it a velvet cushion.",
        style: "underline",
      },
      {
        phrase: "cacao nibs",
        noteTitle: "Roasted cacao nibs",
        noteText: "Idukki cacao cracked warm and steeped post-fermentation.",
        style: "ring",
      },
    ],
    notes: [
      {
        title: "COLD BREW",
        text: "Freshly cracked espresso crema without the harsh roast.",
        splatColor: "#c9962f",
      },
      {
        title: "DARK CACAO",
        text: "Bittersweet 75% chocolate bark on the back palate.",
        splatColor: "#5a3220",
      },
      {
        title: "VELVET OAT",
        text: "Creamy texture that drinks lighter than 7.2% should.",
        splatColor: "#16120e",
      },
    ],
    pourNote: "nightjar pours pitch black",
    colors: {
      can: "#15120f",
      canAlt: "#c9962f",
      labelInk: "#f4d17a",
      accent: "#c9962f",
      deep: "#4a3309",
      lid: "#d4a644",
      liquid: "#1c120d",
      foam: "#d9ba8c",
      wash: "#ebdec0",
    },
    motif: "stars",
    ingredients: [
      { type: "bean", label: "Coffee Bean", color: "#4d2c19" },
      { type: "nib", label: "Cacao Nib", color: "#3b2217" },
      { type: "oat", label: "Rolled Oat", color: "#dfc99b" },
    ],
    breath: "steam",
    windUnit: "BEANS / SEC",
  },
  {
    id: "golden-hour",
    index: 3,
    code: "04",
    name: "Golden Hour",
    style: "Czech Pilsner",
    canWord: "GOLDEN HOUR",
    release: "Batch 09 · Core",
    abv: 5.0,
    ibu: 32,
    volume: "500 ml",
    price: 200,
    serveTemp: 4,
    features: ["Whole-Cone Saaz", "Floor Malted", "Decoction Mash"],
    blurb:
      "Brewed with Saaz hops and floor-malted barley. Golden, snappy and bright.",
    description:
      "Brewed with whole-cone Saaz hops and floor-malted barley. Golden, snappy and bright as five o'clock sun hitting an empty glass on the terrace.",
    marks: [
      {
        phrase: "Saaz hops",
        noteTitle: "Whole-cone Saaz",
        noteText: "Noble Czech flowers bringing spicy meadow herb aromatics.",
        style: "band",
      },
      {
        phrase: "floor-malted barley.",
        noteTitle: "Floor-malted barley",
        noteText: "Rich honey-biscuit depth from a double decoction mash.",
        style: "underline",
      },
      {
        phrase: "snappy and bright",
        noteTitle: "Snappy & bright",
        noteText: "Firm noble bitterness that resets your palate every sip.",
        style: "ring",
      },
    ],
    notes: [
      {
        title: "LEMON BLOSSOM",
        text: "Herbal citrus lift straight out of the Saaz cones.",
        splatColor: "#e9a800",
      },
      {
        title: "WARM BISCUIT",
        text: "Golden crustiness from Czech floor-malted pilsner grain.",
        splatColor: "#c87a19",
      },
      {
        title: "CRISP SNAP",
        text: "Dry, spicy noble finish built for round two.",
        splatColor: "#16120e",
      },
    ],
    pourNote: "golden hour pours sunlit gold",
    colors: {
      can: "#e9a800",
      canAlt: "#d96a16",
      labelInk: "#16120e",
      accent: "#e9a800",
      deep: "#734e00",
      lid: "#d9dfe5",
      liquid: "#eab11e",
      foam: "#fff8ea",
      wash: "#f7e3ab",
    },
    motif: "rays",
    ingredients: [
      { type: "citrus", label: "Meyer Lemon", color: "#f2c629" },
      { type: "hop", label: "Saaz Hop", color: "#7bb038" },
      { type: "grain", label: "Barley Ear", color: "#d6ac53" },
    ],
    breath: "sparkle",
    windUnit: "HOPS / SEC",
  },
  {
    id: "haze",
    index: 4,
    code: "05",
    name: "Haze",
    style: "Mango NEIPA",
    canWord: "HAZE",
    release: "Batch 14 · Seasonal",
    abv: 6.8,
    ibu: 25,
    volume: "500 ml",
    price: 250,
    serveTemp: 6,
    features: ["Alphonso Mango", "Galaxy Hops", "Pillow Oats"],
    blurb:
      "Alphonso mango folded into a cloud of oats and Galaxy hops. Juicy, soft and opaque.",
    description:
      "Alphonso mango folded into a cloud of rolled oats and Galaxy hops. Juicy, pillow-soft and unapologetically opaque from the first pour to the last.",
    marks: [
      {
        phrase: "Alphonso mango",
        noteTitle: "Ratnagiri Alphonso",
        noteText: "Puree added at high krausen so it ferments clean without cloying.",
        style: "band",
      },
      {
        phrase: "rolled oats",
        noteTitle: "Cloud of oats",
        noteText: "Heavy oat and wheat grist creates permanent tropical haze.",
        style: "underline",
      },
      {
        phrase: "Galaxy hops.",
        noteTitle: "Galaxy hops",
        noteText: "Australian passionfruit and peach aromatics over a soft finish.",
        style: "ring",
      },
    ],
    notes: [
      {
        title: "RIPE ALPHONSO",
        text: "Lush tropical nectar right on the nose.",
        splatColor: "#ff7a45",
      },
      {
        title: "PASSIONFRUIT",
        text: "Galaxy and Citra swirl into bright stone-fruit juice.",
        splatColor: "#e6497a",
      },
      {
        title: "PILLOW SOFT",
        text: "Zero astringency, velvety foam down the glass.",
        splatColor: "#16120e",
      },
    ],
    pourNote: "haze pours thick nectar",
    colors: {
      can: "#ff7a45",
      canAlt: "#e6427d",
      labelInk: "#16120e",
      accent: "#ff7a45",
      deep: "#7a2c0c",
      lid: "#d9dfe5",
      liquid: "#f39221",
      foam: "#fff2de",
      wash: "#ffd3bf",
    },
    motif: "halftone",
    ingredients: [
      { type: "mango", label: "Alphonso Mango", color: "#f08a24" },
      { type: "hop", label: "Galaxy Hop", color: "#79b43b" },
      { type: "oat", label: "Flaked Oat", color: "#ebd7ac" },
    ],
    breath: "juice",
    windUnit: "MANGOES / SEC",
  },
  {
    id: "kokum",
    index: 5,
    code: "06",
    name: "Kokum",
    style: "Pink-Salt Sour",
    canWord: "KOKUM",
    release: "Batch 12 · Tart",
    abv: 4.2,
    ibu: 8,
    volume: "500 ml",
    price: 220,
    serveTemp: 4,
    features: ["Konkan Kokum", "Pink Salt", "Kettle Soured"],
    blurb:
      "Kettle-soured and steeped with wild Konkan kokum, then seasoned with pink salt.",
    description:
      "Kettle-soured overnight and steeped with wild Konkan kokum, then seasoned with crushed pink salt and tart forest berries for a razor-sharp finish.",
    marks: [
      {
        phrase: "Kettle-soured",
        noteTitle: "Kettle-soured",
        noteText: "Lactobacillus drops the pH to 3.4 before a short, clean boil.",
        style: "band",
      },
      {
        phrase: "wild Konkan kokum,",
        noteTitle: "Wild Konkan kokum",
        noteText: "Sun-dried rinds bring ruby colour and tangy, earthy spice.",
        style: "underline",
      },
      {
        phrase: "pink salt",
        noteTitle: "Crushed pink salt",
        noteText: "Balances the tart lactic zip like a coastal kokum solkadhi.",
        style: "ring",
      },
    ],
    notes: [
      {
        title: "TART KOKUM",
        text: "Tangy sun-dried rind with deep plum acidity.",
        splatColor: "#9b2f7c",
      },
      {
        title: "WILD BERRY",
        text: "Cranberry and crushed raspberry brightness.",
        splatColor: "#d93b78",
      },
      {
        title: "PINK SALT",
        text: "Mouth-watering saline snap that cleans the palate.",
        splatColor: "#16120e",
      },
    ],
    pourNote: "kokum pours ruby bright",
    colors: {
      can: "#9b2f7c",
      canAlt: "#df60b8",
      labelInk: "#ffffff",
      accent: "#9b2f7c",
      deep: "#4a1039",
      lid: "#d9dfe5",
      liquid: "#a82466",
      foam: "#f7dceb",
      wash: "#e4c2db",
    },
    motif: "rings",
    ingredients: [
      { type: "kokum", label: "Konkan Kokum", color: "#4e183b" },
      { type: "salt", label: "Pink Salt", color: "#ef9ab5" },
      { type: "berry", label: "Tart Berry", color: "#b82555" },
    ],
    breath: "sour",
    windUnit: "KOKUM / SEC",
  },
];

export function formatINR(amount: number): string {
  return "₹" + amount.toLocaleString("en-IN");
}

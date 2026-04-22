require("dotenv").config();
const { query } = require("./index");

const categories = [
  { name_cz: "Rozvoz",    name_en: "Delivery",  emoji: "car",      sort: 1 },
  { name_cz: "Oprava",    name_en: "Repair",    emoji: "wrench",   sort: 2 },
  { name_cz: "Uklid",     name_en: "Cleaning",  emoji: "broom",    sort: 3 },
  { name_cz: "Stehovani", name_en: "Moving",    emoji: "box",      sort: 4 },
  { name_cz: "IT pomoc",  name_en: "IT help",   emoji: "laptop",   sort: 5 },
  { name_cz: "Zahrada",   name_en: "Garden",    emoji: "tree",     sort: 6 },
  { name_cz: "Mazlicci",  name_en: "Pets",      emoji: "dog",      sort: 7 },
  { name_cz: "Ostatni",   name_en: "Other",     emoji: "plus",     sort: 8 },
];

const emojis = { car:"car", wrench:"wrench", broom:"broom", box:"package",
                 laptop:"laptop", tree:"tree", dog:"dog", plus:"plus" };

const emojiChars = {
  "Rozvoz":"car", "Oprava":"wrench", "Uklid":"broom", "Stehovani":"box",
  "IT pomoc":"laptop", "Zahrada":"tree", "Mazlicci":"dog", "Ostatni":"plus"
};

async function seed() {
  console.log("Seeding categories...");
  const emojiMap = { "Rozvoz":"car","Oprava":"wrench","Uklid":"broom",
    "Stehovani":"box","IT pomoc":"laptop","Zahrada":"tree","Mazlicci":"dog","Ostatni":"plus" };

  for (const cat of categories) {
    await query(
      "INSERT INTO categories (name_cz, name_en, emoji, sort_order) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [cat.name_cz, cat.name_en, cat.emoji, cat.sort]
    );
  }

  // Fix emojis to actual emoji characters
  const emojiCharsMap = {
    "car":"car","wrench":"wrench","broom":"broom","box":"box",
    "laptop":"laptop","tree":"tree","dog":"dog","plus":"plus"
  };

  await query("UPDATE categories SET emoji = chr(128663) WHERE name_cz = 'Rozvoz'");
  await query("UPDATE categories SET emoji = chr(128296) WHERE name_cz = 'Oprava'");
  await query("UPDATE categories SET emoji = chr(129529) WHERE name_cz = 'Uklid'");
  await query("UPDATE categories SET emoji = chr(128230) WHERE name_cz = 'Stehovani'");
  await query("UPDATE categories SET emoji = chr(128187) WHERE name_cz = 'IT pomoc'");
  await query("UPDATE categories SET emoji = chr(127807) WHERE name_cz = 'Zahrada'");
  await query("UPDATE categories SET emoji = chr(128054) WHERE name_cz = 'Mazlicci'");
  await query("UPDATE categories SET emoji = chr(10133)  WHERE name_cz = 'Ostatni'");

  console.log("Seed complete!");
  process.exit(0);
}

seed().catch(err => { console.error("Seed failed:", err); process.exit(1); });
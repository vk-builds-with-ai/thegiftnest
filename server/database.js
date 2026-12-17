import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const databaseFile = path.resolve(process.env.DATABASE_FILE || "./data/the-gift-nest.sqlite");
fs.mkdirSync(path.dirname(databaseFile), { recursive: true });

export const db = new Database(databaseFile);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS gifts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL CHECK (price >= 0),
    image_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const categoryCount = db.prepare("SELECT COUNT(*) AS count FROM categories").get().count;
const seedState = db.prepare("SELECT value FROM app_meta WHERE key = 'catalog_seeded'").get();

if (!seedState && categoryCount === 0) {
  const addCategory = db.prepare("INSERT INTO categories (name, description) VALUES (?, ?)");
  const addGift = db.prepare(
    "INSERT INTO gifts (category_id, name, description, price, image_url) VALUES (?, ?, ?, ?, ?)"
  );
  const seed = db.transaction(() => {
    const categories = [
      {
        name: "Birthday",
        description: "Make their next trip around the sun extra special.",
        gifts: [
          ["The Celebration Box", "A cheerful collection of treats, candles and little surprises.", 42, "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=900&q=85"],
          ["Sunday Blooms", "A fresh seasonal bouquet wrapped with love.", 35, "https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=900&q=85"],
          ["A Little Sweetness", "Hand-finished chocolate truffles in a keepsake box.", 28, "https://images.unsplash.com/photo-1548907040-4d42bfc2bdaf?auto=format&fit=crop&w=900&q=85"]
        ]
      },
      {
        name: "Cradle",
        description: "A warm welcome for the newest little love.",
        gifts: [
          ["Little Dreamer Set", "Soft organic cotton essentials for sleepy beginnings.", 48, "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=900&q=85"],
          ["Snuggle Bunny", "A gentle, cloud-soft companion for tiny hands.", 26, "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=900&q=85"],
          ["Welcome, Little One", "A thoughtful hamper of baby-care favourites.", 56, "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=900&q=85"]
        ]
      },
      {
        name: "Engagement",
        description: "Celebrate the beginning of their forever.",
        gifts: [
          ["The Toast Set", "Two elegant glasses for their next happy toast.", 44, "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85"],
          ["Golden Hour Candle", "A softly scented candle for slow evenings together.", 32, "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=85"],
          ["Ever After Keepsake", "A handcrafted box for notes, photographs and memories.", 52, "https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=900&q=85"]
        ]
      },
      {
        name: "Marriage",
        description: "A little something lovely for their new chapter.",
        gifts: [
          ["Home Together", "A curated set of everyday pieces for a home of their own.", 68, "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85"],
          ["Love in Bloom", "A graceful arrangement for a day worth remembering.", 46, "https://images.unsplash.com/photo-1523438885200-e635ba2c371e?auto=format&fit=crop&w=900&q=85"],
          ["The Date Night Edit", "A cosy evening-in kit made for two.", 58, "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85"]
        ]
      },
      {
        name: "Baby Shower",
        description: "Gather a bundle of joy for the parents-to-be.",
        gifts: [
          ["Tiny Treasures Hamper", "Useful, gentle essentials for those first weeks.", 62, "https://images.unsplash.com/photo-1516627145497-ae6968895b74?auto=format&fit=crop&w=900&q=85"],
          ["First Storybook", "A beautifully illustrated bedtime story to keep.", 22, "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=85"],
          ["Soft Landing Blanket", "A beautifully soft layer for stroller walks and naps.", 39, "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=900&q=85"]
        ]
      }
    ];

    for (const category of categories) {
      const { lastInsertRowid: categoryId } = addCategory.run(category.name, category.description);
      for (const gift of category.gifts) addGift.run(categoryId, ...gift);
    }
    db.prepare("INSERT INTO app_meta (key, value) VALUES ('catalog_seeded', 'true')").run();
  });
  seed();
} else if (!seedState) {
  db.prepare("INSERT INTO app_meta (key, value) VALUES ('catalog_seeded', 'true')").run();
}

export function getCatalog() {
  const categories = db.prepare("SELECT id, name, description FROM categories ORDER BY id").all();
  const gifts = db.prepare("SELECT id, category_id, name, description, price, image_url FROM gifts ORDER BY id").all();
  return categories.map((category) => ({
    ...category,
    gifts: gifts.filter((gift) => gift.category_id === category.id)
  }));
}

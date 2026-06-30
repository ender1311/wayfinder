import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import postgres from "postgres";

// Init Firebase
initializeApp({
  projectId: "youversion-marketing",
  credential: applicationDefault(),
});
const db = getFirestore();

// Init Postgres from .env.local
const envFile = Bun.file(".env.local");
const envText = await envFile.text();
const connMatch = envText.match(/POSTGRES_URL_NON_POOLING=["']?(.+?)["']?\s*$/m)
  || envText.match(/POSTGRES_URL=["']?(.+?)["']?\s*$/m);

if (!connMatch) {
  console.error("No POSTGRES_URL found in .env.local");
  process.exit(1);
}

const sql = postgres(connMatch[1], { prepare: false });

// Read all Firestore docs
console.log("Reading from Firestore...");
const snapshot = await db.collection("plan_collections").get();
console.log(`Found ${snapshot.size} documents`);

if (snapshot.empty) {
  console.log("Nothing to migrate.");
  await sql.end();
  process.exit(0);
}

// Collect valid mappings
const mappings: { plan_id: string; set_id: string; title: string }[] = [];
let skipped = 0;

for (const doc of snapshot.docs) {
  const { plan_id, set_id, title } = doc.data();
  if (!plan_id || !set_id || !title) {
    skipped++;
    continue;
  }
  mappings.push({ plan_id: String(plan_id), set_id: String(set_id), title: String(title) });
}

console.log(`Inserting ${mappings.length} mappings (skipped ${skipped})...`);

// Batch insert
const BATCH = 100;
for (let i = 0; i < mappings.length; i += BATCH) {
  const batch = mappings.slice(i, i + BATCH);
  await sql`
    INSERT INTO plan_collections ${sql(batch, 'plan_id', 'set_id', 'title')}
    ON CONFLICT (plan_id, set_id) DO UPDATE
    SET title = EXCLUDED.title, updated_at = NOW()
  `;
  console.log(`  ${Math.min(i + BATCH, mappings.length)}/${mappings.length}`);
}

console.log("Done!");
await sql.end();

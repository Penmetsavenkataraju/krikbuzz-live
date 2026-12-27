import "dotenv/config";
import { closeDatabase, connectDatabase } from "../src/config/db";
import { seedDatabase } from "../src/app";

async function seed(): Promise<void> {
  await connectDatabase();
  await seedDatabase();
  await closeDatabase();
  console.log("MongoDB seed completed.");
}

seed().catch((error) => {
  console.error("MongoDB seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});

import { Collection, Db, MongoClient } from "mongodb";

let client: MongoClient | undefined;
let database: Db | undefined;

export function getDatabase(): Db {
  if (!database) throw new Error("MongoDB has not been connected. Call connectDatabase() during startup.");
  return database;
}

export async function connectDatabase(): Promise<Db> {
  if (database) return database;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required. Add it to backend/.env.");

  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  await client.db("admin").command({ ping: 1 });
  database = client.db(process.env.MONGODB_DB_NAME || "krikbuzz");

  await Promise.all([
    users().createIndex({ email: 1 }, { unique: true }),
    balls().createIndex({ match_id: 1, seq: 1 }, { unique: true }),
    predictions().createIndex({ match_id: 1, user_id: 1, innings: 1, over: 1 }, { unique: true }),
    chatMessages().createIndex({ match_id: 1, id: 1 }),
    inningsSummaries().createIndex({ match_id: 1, innings: 1 }, { unique: true })
  ]);
  return database;
}

export async function closeDatabase(): Promise<void> {
  await client?.close();
  client = undefined;
  database = undefined;
}

export const users = (): Collection<any> => getDatabase().collection("users");
export const matches = (): Collection<any> => getDatabase().collection("matches");
export const balls = (): Collection<any> => getDatabase().collection("balls");
export const predictions = (): Collection<any> => getDatabase().collection("predictions");
export const chatMessages = (): Collection<any> => getDatabase().collection("chat_messages");
export const inningsSummaries = (): Collection<any> => getDatabase().collection("innings_summaries");

export async function nextSequence(name: string): Promise<number> {
  const result = await getDatabase().collection<{ _id: string; seq: number }>("counters").findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );
  return result?.seq ?? 1;
}

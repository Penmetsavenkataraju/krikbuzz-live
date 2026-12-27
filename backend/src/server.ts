import "dotenv/config";
import { createServer } from "http";
import { app, seedDatabase } from "./app";
import { setupWebSocket } from "./ws/hub";
import { startSimulator } from "./services/simulator.service";
import { connectDatabase } from "./config/db";

const port = Number(process.env.PORT || 3001);

async function start(): Promise<void> {
  await connectDatabase();
  await seedDatabase();
  const server = createServer(app);
  setupWebSocket(server);
  if (process.env.SIMULATE !== "false") startSimulator("demo");
  server.listen(port, "0.0.0.0", () => {
    console.log(`Krikbuzz Live API listening on http://0.0.0.0:${port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start Krikbuzz Live:", error instanceof Error ? error.message : error);
  process.exit(1);
});

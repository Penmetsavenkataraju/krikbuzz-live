import { createServer } from "http";
import { app } from "./app";
import { setupWebSocket } from "./ws/hub";
import { startSimulator } from "./services/simulator.service";

const port = Number(process.env.PORT || 3001);
const server = createServer(app);
setupWebSocket(server);
if (process.env.SIMULATE !== "false") {
  startSimulator("demo");
}

server.listen(port, "0.0.0.0", () => {
  console.log(`Krikbuzz Live API listening on http://0.0.0.0:${port}`);
});

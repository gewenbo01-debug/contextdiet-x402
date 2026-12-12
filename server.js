import http from "node:http";
import { routeRequest } from "./src/router.js";

const PORT = Number(process.env.PORT || 3041);

const server = http.createServer(async (req, res) => {
  await routeRequest(req, res);
});

server.listen(PORT, () => {
  console.log(`ContextDiet x402 listening on http://127.0.0.1:${PORT}`);
});

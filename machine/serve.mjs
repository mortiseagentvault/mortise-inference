// The machine's door: its card, and one path that takes a sealed question and gives a sealed answer. Whoever runs the
// network in front of it, or this host outside the machine, handles sealed bytes only. Nothing is written or logged.
import { createServer } from "node:http";

const MAX = 64 * 1024;

export function serve(machine, { port, host = "127.0.0.1" }) {
  const server = createServer(async (req, res) => {
    const send = (code, type, body) => res.writeHead(code, { "content-type": type, "cache-control": "no-store" }).end(body);
    const refuse = (code, why) => send(code, "text/plain", why);
    if (req.method === "GET" && req.url === "/card") {
      try {
        return send(200, "application/json", JSON.stringify(machine.card()));
      } catch {
        return refuse(500, "no card");
      }
    }
    if (req.method !== "POST" || req.url !== "/ask") return refuse(404, "GET /card or POST /ask");
    const parts = [];
    let size = 0;
    try {
      for await (const part of req) {
        if ((size += part.length) > MAX) return refuse(413, "the sealed question is over 64 KB");
        parts.push(part);
      }
    } catch {
      return;
    }
    try {
      send(200, "application/octet-stream", await machine.answer(Buffer.concat(parts)));
    } catch {
      // Only bytes this machine cannot open, or has opened before, end here. What it reads and refuses, it says under seal.
      refuse(400, "not a new question sealed to this machine");
    }
  });
  server.maxConnections = 64;
  server.requestTimeout = server.headersTimeout = 15_000;
  return new Promise((ready) => server.listen(port, host, () => ready(server)));
}

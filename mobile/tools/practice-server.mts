import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { practice, PRACTICE_CODE } from "./practice.ts";

/** Runs the pretend society server on this computer: npm run practice */
const PORT = 3901;
const server = practice();

createServer(async (request, response) => {
  // For the browser preview. Only made-up data is served here.
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Staff-Phone, X-App-Version");
  if (request.method === "OPTIONS") return void response.writeHead(204).end();
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of request) {
    if ((size += part.length) > 4_000_000) return void request.destroy();
    parts.push(part);
  }
  const all = Buffer.concat(parts);
  const type = request.headers["content-type"] ?? "";
  let body = {};
  try {
    // A report comes as a form, because it can hold a picture.
    body = type.startsWith("multipart/form-data")
      ? Object.fromEntries(await new Response(all, { headers: { "Content-Type": type } }).formData())
      : JSON.parse(all.toString() || "{}");
  } catch {
    // an empty body then
  }
  const { status, body: answer } = server.answer(request.method ?? "GET", request.url ?? "/", request.headers as Record<string, string>, body);
  console.log(`${status} ${request.method} ${request.url?.split("?")[0]}`);
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(answer));
}).listen(PORT, () => {
  const addresses = Object.values(networkInterfaces()).flatMap((list) => list ?? []).filter((x) => x.family === "IPv4" && !x.internal);
  console.log(`Practice server with made-up members, on port ${PORT}`);
  console.log(`Addresses: ${addresses.map((x) => x.address).join(", ")}`);
  console.log(`Phone code: ${PRACTICE_CODE}`);
  console.log("User IDs: staff, twostep (code 123456), newstep, noright, off. Password for all: practice");
  console.log("Stop it with Ctrl+C");
});

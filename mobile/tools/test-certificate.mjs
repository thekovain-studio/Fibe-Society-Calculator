/*
 * A throwaway certificate for trying the app with a test server on this PC.
 * It has nothing to do with Kova's real master: only an app built with
 * SOCIETY_TEST_APP=1 trusts it. Never use it for a society.
 *
 * 1. In the desktop app, Staff Phones > Connection: make and copy the request
 * 2. Run: npm run testcert
 * 3. Paste into the same window and click Install
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, networkInterfaces, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
/** Outside the project, so the key can never end up in Git or in the app. */
const home = process.env.SOCIETY_TEST_KEYS ?? join(homedir(), ".society-test-certificate");
const forApp = process.env.SOCIETY_TEST_APP_CERT ?? join(here, "..", "certs", "test-master.crt");
const key = join(home, "test-master.key");
const master = join(home, "test-master.crt");

const stop = (text) => {
  console.error(`\n${text}\n`);
  process.exit(1);
};
const program = ["C:/Program Files/Git/mingw64/bin/openssl.exe", "C:/Program Files/Git/usr/bin/openssl.exe"].find(existsSync) ?? "openssl";
const openssl = (...args) => execFileSync(program, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const shell = (command, input) => execFileSync("powershell.exe", ["-NoProfile", "-Command", command], { encoding: "utf8", input });

const addresses = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a.family === "IPv4" && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))
  .map((a) => a.address);
if (!addresses.length) stop("This PC is on no office or home network.");

mkdirSync(home, { recursive: true });
const config = join(home, "test.cnf");
if (!existsSync(key) || !existsSync(master)) {
  writeFileSync(
    config,
    `[req]\nprompt = no\ndistinguished_name = name\nx509_extensions = master\n[name]\nO = TEST ONLY\nCN = Society App Test Master\n[master]\nbasicConstraints = critical, CA:TRUE, pathlen:0\nkeyUsage = critical, keyCertSign, cRLSign\nsubjectKeyIdentifier = hash\n`
  );
  openssl("genpkey", "-algorithm", "EC", "-pkeyopt", "ec_paramgen_curve:P-256", "-out", key);
  openssl("req", "-x509", "-new", "-key", key, "-sha256", "-days", "365", "-config", config, "-out", master);
}
copyFileSync(master, forApp);
console.log(`The test app will trust: ${forApp}`);
if (process.argv.includes("--master-only")) process.exit(0);

const [from, to] = [process.argv[2], process.argv[3]];
const request = from ? readFileSync(from, "utf8") : shell("Get-Clipboard -Raw");
if (!/-----BEGIN CERTIFICATE REQUEST-----[\s\S]+-----END CERTIFICATE REQUEST-----/.test(request))
  stop('No certificate request found. In Staff Phones > Connection click "Copy the request", then run this again.');

const work = join(tmpdir(), `society-test-${process.pid}`);
mkdirSync(work);
try {
  const [csr, crt, sign] = ["request.csr", "server.crt", "sign.cnf"].map((x) => join(work, x));
  writeFileSync(csr, `${request.trim().replace(/\r\n/g, "\n")}\n`);
  openssl("req", "-in", csr, "-noout", "-verify");
  const id = openssl("req", "-in", csr, "-noout", "-subject").match(/CN\s*=\s*([a-z0-9-]+)/)?.[1];
  if (!id) stop("The request has no server ID.");
  writeFileSync(
    sign,
    `[server]\nbasicConstraints = critical, CA:FALSE\nkeyUsage = critical, digitalSignature\nextendedKeyUsage = serverAuth\nsubjectKeyIdentifier = hash\nauthorityKeyIdentifier = keyid\nsubjectAltName = ${addresses.map((x) => `IP:${x}`).join(", ")}, DNS:${id}\n`
  );
  openssl("x509", "-req", "-in", csr, "-CA", master, "-CAkey", key, "-sha256", "-days", "90", "-extfile", sign, "-extensions", "server", "-out", crt);
  openssl("verify", "-CAfile", master, "-purpose", "sslserver", "-verify_ip", addresses[0], crt);
  if (to) copyFileSync(crt, to);
  else shell("$input | Set-Clipboard", readFileSync(crt, "utf8"));
  console.log(`Test certificate for "${id}" at ${addresses.join(", ")}, valid for 90 days.`);
  console.log(to ? `Saved as ${to}` : "It is copied. Paste it into Staff Phones > Connection and click Install.");
} finally {
  rmSync(work, { recursive: true, force: true });
}

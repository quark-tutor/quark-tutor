// HTTPS dev server for testing on a real iPad over home Wi-Fi (`npm run dev:ipad`).
// Runs on port 3010 (and cert helper on 3011) so it never collides with Quark v1 on 3000/3001.
// Bonus convenience: if `../quark/certificates` already has a valid certificate for this laptop's current Wi-Fi IP,
// it copies those certificates so an iPad already paired with Quark v1 trusts https://<ip>:3010 immediately!

import { spawn, spawnSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces, tmpdir } from "node:os";
import { join, resolve } from "node:path";

const DIR = "certificates";
const CA = join(DIR, "quark-dev-ca.crt");
const KEY = join(DIR, "ipad-key.pem");
const CERT = join(DIR, "ipad.pem");
const APP_PORT = "3010";
const CERT_PORT = 3011;

function homeAddress(): string {
  if (process.env.DEV_ORIGIN) return process.env.DEV_ORIGIN;
  const found: { name: string; address: string }[] = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family !== "IPv4" || a.internal) continue;
      if (!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) continue;
      if (/vEthernet|WSL|VirtualBox|VMware|Hyper-V|Loopback/i.test(name)) continue;
      found.push({ name, address: a.address });
    }
  }
  const best = found.find((f) => /Wi-?Fi|Wireless|WLAN/i.test(f.name)) ?? found[0];
  if (!best) throw new Error("No home-network IPv4 address found. Set DEV_ORIGIN to the laptop's IP address.");
  return best.address;
}

function openssl(): string {
  const candidates = [
    "openssl",
    "C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe",
    "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
  ];
  const found = candidates.find((c) => spawnSync(c, ["version"], { stdio: "ignore" }).status === 0);
  if (!found) throw new Error("openssl was not found; Git for Windows includes one.");
  return found;
}

function run(bin: string, args: string[]) {
  const r = spawnSync(bin, args, { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`openssl ${args[0]} failed: ${r.stderr}`);
}

function certCoversIp(certPath: string, caPath: string, keyPath: string, address: string): boolean {
  if (!existsSync(caPath) || !existsSync(keyPath) || !existsSync(certPath)) return false;
  try {
    return new X509Certificate(readFileSync(certPath)).checkIP(address) !== undefined;
  } catch {
    return false;
  }
}

function tryReuseSiblingQuarkCert(address: string): boolean {
  const siblingDir = resolve("..", "quark", "certificates");
  const sCa = join(siblingDir, "quark-dev-ca.crt");
  const sKey = join(siblingDir, "ipad-key.pem");
  const sCert = join(siblingDir, "ipad.pem");
  if (!certCoversIp(sCert, sCa, sKey, address)) return false;
  mkdirSync(DIR, { recursive: true });
  copyFileSync(sCa, CA);
  copyFileSync(sKey, KEY);
  copyFileSync(sCert, CERT);
  console.log(`Reused existing trusted certificate for ${address} from ../quark/certificates (no iPad re-install needed!).`);
  return true;
}

function makeCertificate(address: string) {
  const bin = openssl();
  mkdirSync(DIR, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "quark-tutor-ca-"));
  const caKey = join(work, "ca.key");
  try {
    run(bin, [
      "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "825",
      "-keyout", caKey, "-out", CA,
      "-subj", `/CN=Quark Tutor dev (${address})`,
      "-addext", "basicConstraints=critical,CA:TRUE",
      "-addext", "keyUsage=critical,keyCertSign,cRLSign",
    ]);
    const csr = join(work, "ipad.csr");
    run(bin, ["req", "-newkey", "rsa:2048", "-nodes", "-sha256", "-keyout", KEY, "-out", csr, "-subj", `/CN=${address}`]);
    const ext = join(work, "ext.cnf");
    writeFileSync(
      ext,
      `subjectAltName=IP:${address},IP:127.0.0.1,DNS:localhost\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n`,
    );
    run(bin, [
      "x509", "-req", "-in", csr, "-CA", CA, "-CAkey", caKey,
      "-set_serial", `0x${Date.now().toString(16)}`,
      "-sha256", "-days", "397", "-out", CERT, "-extfile", ext,
    ]);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const address = homeAddress();
if (!certCoversIp(CERT, CA, KEY, address)) {
  if (!tryReuseSiblingQuarkCert(address)) {
    makeCertificate(address);
    console.log(`Created a new certificate for ${address}. Install it once on the iPad from http://${address}:${CERT_PORT}.`);
  }
}

createServer((_req, res) => {
  res.writeHead(200, {
    "Content-Type": "application/x-x509-ca-cert",
    "Content-Disposition": 'attachment; filename="quark-tutor-dev.crt"',
  });
  res.end(readFileSync(CA));
}).listen(CERT_PORT, "0.0.0.0");

console.log(`\nQuark Tutor iPad Testbench Ready:\n  1. (If not already trusted): http://${address}:${CERT_PORT}\n  2. Open on iPad Safari:      https://${address}:${APP_PORT}\n`);

const bin = join("node_modules", "next", "dist", "bin", "next");
const next = spawn(
  process.execPath,
  [
    bin, "dev",
    "--hostname", "0.0.0.0",
    "--port", APP_PORT,
    "--experimental-https",
    "--experimental-https-key", KEY,
    "--experimental-https-cert", CERT,
  ],
  {
    stdio: "inherit",
    env: { ...process.env, DEV_ORIGIN: address },
  },
);
next.on("exit", (code) => process.exit(code ?? 0));

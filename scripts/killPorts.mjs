import { execSync } from "node:child_process";

const ports = process.argv
  .slice(2)
  .flatMap((arg) => arg.split(","))
  .map((p) => Number(p.trim()))
  .filter((p) => Number.isFinite(p) && p > 0);

const targetPorts = ports.length ? ports : [3000, 3001];

function getPidsForPort(port) {
  try {
    const out = execSync(`netstat -ano | findstr ":${port}" | findstr LISTENING`, {
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8"
    });
    return out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(/\s+/).at(-1))
      .map((pid) => Number(pid))
      .filter((pid) => Number.isFinite(pid) && pid > 0);
  } catch {
    return [];
  }
}

const killed = [];

for (const port of targetPorts) {
  const pids = [...new Set(getPidsForPort(port))];
  for (const pid of pids) {
    try {
      execSync(`taskkill /PID ${pid} /F`, { stdio: ["ignore", "pipe", "ignore"] });
      killed.push({ port, pid });
    } catch {
      // ignore
    }
  }
}

if (killed.length) {
  console.log(`Freed ports: ${[...new Set(killed.map((k) => k.port))].join(", ")}`);
} else {
  console.log(`Ports already free: ${targetPorts.join(", ")}`);
}


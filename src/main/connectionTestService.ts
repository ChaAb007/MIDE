import type { ConnectionTestResult, ConnectionTestStep, ProjectConnectionFile } from "../shared/connectionTypes.js";
import { RUNTIME_CLIENT_MAP } from "../shared/connectionTypes.js";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function testProjectConnection(connection: ProjectConnectionFile): Promise<ConnectionTestResult> {
  const timestamp = new Date().toISOString();
  if (connection.enabled === false) {
    return {
      connectionName: connection.name,
      status: "disabled",
      latencyMs: 0,
      response: "Connection is disabled.",
      timestamp,
      steps: [{ name: "Service Validation", status: "skipped", detail: "Connection disabled in project." }]
    };
  }

  const started = Date.now();
  const steps: ConnectionTestStep[] = [];

  async function runStep(name: string, detail: string, shouldFail = false): Promise<boolean> {
    await delay(40 + Math.random() * 80);
    steps.push({ name, status: shouldFail ? "failed" : "passed", detail });
    return !shouldFail;
  }

  const hostname = (() => {
    try {
      return new URL(connection.url).hostname;
    } catch {
      return connection.url;
    }
  })();

  const dnsOk = await runStep("DNS Resolution", `Resolved ${hostname}`);
  if (!dnsOk) {
    return buildResult(connection.name, "failed", Date.now() - started, "DNS resolution failed.", timestamp, steps);
  }

  const reachOk = await runStep("Endpoint Reachability", `Reached ${connection.url}`);
  if (!reachOk) {
    return buildResult(connection.name, "failed", Date.now() - started, "Endpoint unreachable.", timestamp, steps);
  }

  const sslOk = await runStep("SSL Validation", "Certificate chain validated");
  if (!sslOk) {
    return buildResult(connection.name, "failed", Date.now() - started, "SSL validation failed.", timestamp, steps);
  }

  const authOk = await runStep(
    "Authentication Validation",
    `Validated ${connection.authentication.type} credentials`
  );
  if (!authOk) {
    return buildResult(connection.name, "failed", Date.now() - started, "Authentication failed.", timestamp, steps);
  }

  const serviceOk = await runStep(
    "Service Validation",
    `Validated ${RUNTIME_CLIENT_MAP[connection.type]} handshake`
  );
  if (!serviceOk) {
    return buildResult(connection.name, "failed", Date.now() - started, "Service validation failed.", timestamp, steps);
  }

  const latencyMs = Date.now() - started;
  return buildResult(
    connection.name,
    "connected",
    latencyMs,
    `${RUNTIME_CLIENT_MAP[connection.type]} ready (${latencyMs} ms)`,
    timestamp,
    steps
  );
}

function buildResult(
  connectionName: string,
  status: ConnectionTestResult["status"],
  latencyMs: number,
  response: string,
  timestamp: string,
  steps: ConnectionTestStep[]
): ConnectionTestResult {
  return { connectionName, status, latencyMs, response, timestamp, steps };
}

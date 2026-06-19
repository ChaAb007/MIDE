import type { ConnectionTelemetryEvent, ProjectConnectionFile, ProjectConnectionType } from "../connectionTypes.js";
import { RUNTIME_CLIENT_MAP } from "../connectionTypes.js";
import { parseConnectionFile } from "../connectionFileFormat.js";

export interface MeridianConnectionClient {
  connectionName: string;
  connectionType: ProjectConnectionType;
  clientClass: string;
  invoke<T = unknown>(operation: string, payload?: Record<string, unknown>): Promise<T>;
}

type ClientFactory = (connection: ProjectConnectionFile) => MeridianConnectionClient;

function createRequestId(): string {
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const clientRegistry = new Map<ProjectConnectionType, ClientFactory>();

export function registerConnectionClient(type: ProjectConnectionType, factory: ClientFactory): void {
  clientRegistry.set(type, factory);
}

function createPlaceholderClient(connection: ProjectConnectionFile): MeridianConnectionClient {
  return {
    connectionName: connection.name,
    connectionType: connection.type,
    clientClass: RUNTIME_CLIENT_MAP[connection.type],
    async invoke<T>(operation: string, payload?: Record<string, unknown>): Promise<T> {
      if (connection.enabled === false) {
        throw new Error(`Connection "${connection.name}" is disabled.`);
      }

      emitConnectionTelemetry({
        connectionName: connection.name,
        operation,
        durationMs: 0,
        status: "rejected",
        timestamp: new Date().toISOString(),
        requestId: createRequestId()
      });

      void payload;
      throw new Error(
        `Meridian runtime client "${RUNTIME_CLIENT_MAP[connection.type]}" is not yet bound for operation "${operation}".`
      );
    }
  };
}

const telemetryListeners: Array<(event: ConnectionTelemetryEvent) => void> = [];

export function onConnectionTelemetry(listener: (event: ConnectionTelemetryEvent) => void): () => void {
  telemetryListeners.push(listener);
  return () => {
    const index = telemetryListeners.indexOf(listener);
    if (index >= 0) {
      telemetryListeners.splice(index, 1);
    }
  };
}

export function emitConnectionTelemetry(event: ConnectionTelemetryEvent): void {
  telemetryListeners.forEach((listener) => listener(event));
}

export class Connections {
  private readonly files = new Map<string, ProjectConnectionFile>();

  registerFile(path: string, content: string): void {
    const name = path.split("/").pop()?.replace(/\.conn$/, "") ?? "connection";
    this.files.set(name, parseConnectionFile(content, name));
  }

  get(connectionName: string): MeridianConnectionClient {
    const connection = this.files.get(connectionName);
    if (!connection) {
      throw new Error(`Connection "${connectionName}" was not found under connections/.`);
    }

    const factory = clientRegistry.get(connection.type) ?? createPlaceholderClient;
    return factory(connection);
  }

  list(): string[] {
    return [...this.files.keys()];
  }
}

export function resolveConnectionClientClass(type: ProjectConnectionType): string {
  return RUNTIME_CLIENT_MAP[type];
}

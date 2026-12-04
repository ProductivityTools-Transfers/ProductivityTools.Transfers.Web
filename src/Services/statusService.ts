export type StatusType = "pending" | "success" | "error" | "warn" | "info";

export interface StatusEntry {
  id: number;
  message: string;
  type: StatusType;
  timestamp: Date;
  startTime?: number;
  durationMs?: number;
  completedAt?: Date;
}

export interface StatusState {
  current: StatusEntry | null;
  history: StatusEntry[];
  pendingCount: number;
}

type StatusListener = (state: StatusState) => void;

class StatusService {
  private listeners = new Set<StatusListener>();
  private history: StatusEntry[] = [];
  private activeOps = new Map<number, StatusEntry>();
  private counter = 0;
  private current: StatusEntry | null = null;

  private notify() {
    const state = this.getState();
    this.listeners.forEach((listener) => {
      try {
        listener(state);
      } catch (err) {
        console.error("StatusService listener error:", err);
      }
    });
  }

  getState(): StatusState {
    return {
      current: this.current,
      history: [...this.history],
      pendingCount: this.activeOps.size,
    };
  }

  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  start(message: string): number {
    const id = ++this.counter;
    const startTime = performance.now();
    const entry: StatusEntry = {
      id,
      message,
      type: "pending",
      timestamp: new Date(),
      startTime,
    };
    this.activeOps.set(id, entry);
    this.current = entry;
    this.history.unshift(entry);
    if (this.history.length > 50) {
      this.history.pop();
    }
    this.notify();
    return id;
  }

  success(idOrMessage: number | string, maybeMessage?: string): StatusEntry {
    let id: number | null = null;
    let message = "Completed";

    if (maybeMessage !== undefined && typeof idOrMessage === "number") {
      id = idOrMessage;
      message = maybeMessage || "Completed";
    } else if (typeof idOrMessage === "number") {
      id = idOrMessage;
      message = "Completed";
    } else if (typeof idOrMessage === "string") {
      message = idOrMessage;
    }

    const now = performance.now();
    let durationMs: number | undefined;
    if (id && this.activeOps.has(id)) {
      const op = this.activeOps.get(id)!;
      durationMs = Math.round(now - (op.startTime ?? now));
      this.activeOps.delete(id);
    }

    const entryId = id || ++this.counter;
    const completedEntry: StatusEntry = {
      id: entryId,
      message,
      type: "success",
      timestamp: new Date(),
      durationMs,
    };

    if (id) {
      const histItem = this.history.find((item) => item.id === id);
      if (histItem) {
        histItem.message = message;
        histItem.type = "success";
        histItem.durationMs = durationMs;
        histItem.completedAt = new Date();
      }
    } else {
      this.history.unshift(completedEntry);
      if (this.history.length > 50) {
        this.history.pop();
      }
    }

    this.current = completedEntry;
    this.notify();
    return completedEntry;
  }

  error(idOrMessage: number | string, maybeMessage?: string): StatusEntry {
    let id: number | null = null;
    let message = "Operation failed";

    if (maybeMessage !== undefined && typeof idOrMessage === "number") {
      id = idOrMessage;
      message = maybeMessage || "Operation failed";
    } else if (typeof idOrMessage === "number") {
      id = idOrMessage;
      message = "Operation failed";
    } else if (typeof idOrMessage === "string") {
      message = idOrMessage;
    }

    const now = performance.now();
    let durationMs: number | undefined;
    if (id && this.activeOps.has(id)) {
      const op = this.activeOps.get(id)!;
      durationMs = Math.round(now - (op.startTime ?? now));
      this.activeOps.delete(id);
    }

    const entryId = id || ++this.counter;
    const errorEntry: StatusEntry = {
      id: entryId,
      message,
      type: "error",
      timestamp: new Date(),
      durationMs,
    };

    if (id) {
      const histItem = this.history.find((item) => item.id === id);
      if (histItem) {
        histItem.message = message;
        histItem.type = "error";
        histItem.durationMs = durationMs;
        histItem.completedAt = new Date();
      }
    } else {
      this.history.unshift(errorEntry);
      if (this.history.length > 50) {
        this.history.pop();
      }
    }

    this.current = errorEntry;
    this.notify();
    return errorEntry;
  }

  info(message: string): number {
    return this.report(message, "info");
  }

  warn(message: string): number {
    return this.report(message, "warn");
  }

  report(message: string, type: StatusType = "info"): number {
    const id = ++this.counter;
    const entry: StatusEntry = {
      id,
      message,
      type,
      timestamp: new Date(),
    };
    this.current = entry;
    this.history.unshift(entry);
    if (this.history.length > 50) {
      this.history.pop();
    }
    this.notify();
    return id;
  }

  clearHistory() {
    this.history = [];
    this.notify();
  }
}

const statusService = new StatusService();
export default statusService;

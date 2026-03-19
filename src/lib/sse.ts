type SSECallback = (event: string, data: unknown) => void;

const subscribers = new Set<SSECallback>();

export function emitEvent(event: string, data: unknown): void {
  for (const cb of subscribers) {
    try {
      cb(event, data);
    } catch {
      // Ignore errors from individual subscribers
    }
  }
}

export function subscribe(callback: SSECallback): () => void {
  subscribers.add(callback);
  return () => unsubscribe(callback);
}

export function unsubscribe(callback: SSECallback): void {
  subscribers.delete(callback);
}

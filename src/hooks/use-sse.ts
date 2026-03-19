"use client";

import { useEffect, useRef, useState } from "react";

export interface SSEEvent {
  type: string;
  data: unknown;
  timestamp: string;
}

const SSE_EVENT_TYPES = [
  "trace:created",
  "trace:completed",
  "span:created",
  "span:completed",
  "metrics:updated",
] as const;

export function useSSE() {
  const [events, setEvents] = useState<SSEEvent[]>([]);
  const [latest, setLatest] = useState<SSEEvent | null>(null);
  const [connected, setConnected] = useState(false);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const es = new EventSource("/api/v1/stream");
    esRef.current = es;

    es.onopen = () => setConnected(true);

    es.onerror = () => {
      setConnected(false);
    };

    function handleEvent(e: MessageEvent) {
      try {
        const event: SSEEvent = JSON.parse(e.data);
        setLatest(event);
        setEvents((prev) => [event, ...prev].slice(0, 100));
      } catch {
        // ignore parse errors
      }
    }

    for (const eventType of SSE_EVENT_TYPES) {
      es.addEventListener(eventType, handleEvent);
    }

    return () => {
      for (const eventType of SSE_EVENT_TYPES) {
        es.removeEventListener(eventType, handleEvent);
      }
      es.close();
      setConnected(false);
    };
  }, []);

  return { events, latest, connected };
}

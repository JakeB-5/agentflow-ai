import { subscribe } from "@/lib/sse";

export const dynamic = "force-dynamic";

export function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Send initial ping
      controller.enqueue(encoder.encode(": ping\n\n"));

      const unsubscribe = subscribe((event, data) => {
        const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          // Stream was closed
        }
      });

      // Keep-alive interval
      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          clearInterval(keepAlive);
          unsubscribe();
        }
      }, 30000);

      // Store cleanup refs on controller for cancel()
      (controller as unknown as { _cleanup: () => void })._cleanup = () => {
        clearInterval(keepAlive);
        unsubscribe();
      };
    },
    cancel(controller) {
      const ctrl = controller as unknown as { _cleanup?: () => void };
      if (ctrl._cleanup) {
        ctrl._cleanup();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

import { DurableObject } from "cloudflare:workers";
import type { Env } from "./types";

interface SocketAttachment {
  visitor_id: string;
  org_id: string;
}

/**
 * 실시간 출석 환영 알림 허브 (Durable Object + WebSocket Hibernation).
 * - 연결 시 Worker가 기기 토큰(device_secret)을 검증한 뒤 visitor_id를 x-visitor-id 헤더로 전달한다.
 * - 각 소켓에는 본인의 visitor_id 이벤트만 전송해 타인 출석 정보 노출을 막는다.
 */
export class AttendanceHub extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/connect" && request.headers.get("Upgrade") === "websocket") {
      const visitor_id = request.headers.get("x-visitor-id");
      const org_id = request.headers.get("x-org-id");
      if (!visitor_id || !org_id) return new Response("Unauthorized", { status: 401 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ visitor_id, org_id } satisfies SocketAttachment);
      return new Response(null, { status: 101, webSocket: client });
    }
    return new Response("Not Found", { status: 404 });
  }

  async notify_check_in(org_id: string, events: Array<{
    visitor_id: string;
    status: "ok" | "duplicate";
    checked_in_at: string;
    attendance_count: number;
    companion_ids?: string[];
  }>): Promise<void> {
    if (!events.length) return;
    const by_visitor = new Map(events.map((e) => [e.visitor_id, e]));
    for (const socket of this.ctx.getWebSockets()) {
      const att = socket.deserializeAttachment() as SocketAttachment | null;
      if (!att || att.org_id !== org_id) continue;
      const event = by_visitor.get(att.visitor_id);
      if (!event) continue;
      try {
        socket.send(JSON.stringify({ type: "check_in", ...event }));
      } catch {
        try {
          socket.close(1011, "send_failed");
        } catch {
          /* 이미 닫힘 */
        }
      }
    }
  }

  webSocketMessage(): void {
    /* ping/pong 외 클라이언트 수신 메시지는 무시 */
  }

  webSocketClose(ws: WebSocket, code: number, reason: string): void {
    try {
      ws.close(code, reason);
    } catch {
      /* 이미 닫힘 */
    }
  }
}

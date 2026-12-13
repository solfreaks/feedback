import { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { resolveUserFromToken } from "./middleware/auth";

const clients = new Map<string, Set<WebSocket>>();

export function setupWebSocket(server: HttpServer) {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", async (ws, req) => {
    // Authenticate via query param token
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const token = url.searchParams.get("token");

    if (!token) {
      ws.close(4001, "Missing token");
      return;
    }

    try {
      const user = await resolveUserFromToken(token);
      if (!user) {
        ws.close(4002, "Invalid token");
        return;
      }
      if (user.isBanned) {
        ws.close(4003, "Account is banned");
        return;
      }
      const userId = user.id;

      // Register client
      if (!clients.has(userId)) {
        clients.set(userId, new Set());
      }
      clients.get(userId)!.add(ws);

      // Send confirmation
      ws.send(JSON.stringify({ type: "connected", userId }));

      ws.on("close", () => {
        const userClients = clients.get(userId);
        if (userClients) {
          userClients.delete(ws);
          if (userClients.size === 0) clients.delete(userId);
        }
      });

      ws.on("error", () => {
        const userClients = clients.get(userId);
        if (userClients) {
          userClients.delete(ws);
          if (userClients.size === 0) clients.delete(userId);
        }
      });
    } catch {
      ws.close(4002, "Invalid token");
    }
  });

  return wss;
}

export function broadcastToUser(userId: string, message: object) {
  const userClients = clients.get(userId);
  if (!userClients) return;

  const data = JSON.stringify(message);
  for (const ws of userClients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  }
}

export function broadcastToAll(message: object) {
  const data = JSON.stringify(message);
  for (const [, userClients] of clients) {
    for (const ws of userClients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    }
  }
}

import { WebSocketServer, WebSocket } from "ws";
import { Server } from "http";
import { db } from "./db";
import { batchImageSessions, batchImageSessionParticipants } from "@shared/schema";
import { eq, and } from "drizzle-orm";

interface WSClient {
  ws: WebSocket;
  sessionId: string;
  userId: string;
  username?: string;
}

interface WSMessage {
  type: "join" | "leave" | "update" | "sync" | "cursor" | "presence";
  sessionId: string;
  userId?: string;
  username?: string;
  data?: any;
}

const clients: Map<WebSocket, WSClient> = new Map();
const sessions: Map<string, Set<WebSocket>> = new Map();

export function setupBatchImageWebSocket(server: Server) {
  const wss = new WebSocketServer({ 
    server, 
    path: "/ws/batch-image" 
  });

  wss.on("connection", (ws: WebSocket) => {
    console.log("New WebSocket connection for batch image collaboration");

    ws.on("message", async (message: string) => {
      try {
        const msg: WSMessage = JSON.parse(message.toString());

        switch (msg.type) {
          case "join":
            handleJoin(ws, msg);
            break;
          case "leave":
            handleLeave(ws);
            break;
          case "update":
            handleUpdate(ws, msg);
            break;
          case "cursor":
            handleCursor(ws, msg);
            break;
          case "presence":
            handlePresence(ws, msg);
            break;
          case "sync":
            handleSync(ws, msg);
            break;
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    });

    ws.on("close", () => {
      handleLeave(ws);
    });

    ws.on("error", (error) => {
      console.error("WebSocket error:", error);
      handleLeave(ws);
    });
  });

  // Heartbeat to clean up stale connections
  setInterval(() => {
    wss.clients.forEach((ws) => {
      if ((ws as any).isAlive === false) {
        handleLeave(ws);
        return ws.terminate();
      }
      (ws as any).isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on("connection", (ws) => {
    (ws as any).isAlive = true;
    ws.on("pong", () => {
      (ws as any).isAlive = true;
    });
  });

  return wss;
}

async function handleJoin(ws: WebSocket, msg: WSMessage) {
  const { sessionId, userId, username } = msg;
  
  // Require userId for authentication
  if (!userId || userId === "anonymous") {
    ws.send(JSON.stringify({
      type: "error",
      data: { message: "Authentification requise" }
    }));
    return;
  }
  
  // Verify user is a participant in the session
  try {
    const [participant] = await db.select()
      .from(batchImageSessionParticipants)
      .where(and(
        eq(batchImageSessionParticipants.sessionId, sessionId),
        eq(batchImageSessionParticipants.userId, userId)
      ));
    
    if (!participant) {
      ws.send(JSON.stringify({
        type: "error",
        data: { message: "Vous n'êtes pas membre de cette session" }
      }));
      return;
    }
  } catch (error) {
    console.error("Error verifying participant:", error);
    ws.send(JSON.stringify({
      type: "error",
      data: { message: "Erreur de vérification" }
    }));
    return;
  }
  
  // Store client info
  clients.set(ws, { ws, sessionId, userId, username });
  
  // Add to session room
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, new Set());
  }
  sessions.get(sessionId)!.add(ws);

  // Update last active in database
  db.update(batchImageSessionParticipants)
    .set({ lastActiveAt: new Date() })
    .where(and(
      eq(batchImageSessionParticipants.sessionId, sessionId),
      eq(batchImageSessionParticipants.userId, userId)
    ))
    .catch(console.error);

  // Notify others in session
  broadcastToSession(sessionId, {
    type: "presence",
    sessionId,
    userId,
    username,
    data: { action: "joined", participants: getSessionParticipants(sessionId) }
  }, ws);

  // Send current participants to the joining user
  ws.send(JSON.stringify({
    type: "presence",
    sessionId,
    data: { action: "init", participants: getSessionParticipants(sessionId) }
  }));
}

function handleLeave(ws: WebSocket) {
  const client = clients.get(ws);
  if (!client) return;

  const { sessionId, userId, username } = client;
  
  // Remove from session room
  const sessionClients = sessions.get(sessionId);
  if (sessionClients) {
    sessionClients.delete(ws);
    if (sessionClients.size === 0) {
      sessions.delete(sessionId);
    }
  }
  
  // Remove client record
  clients.delete(ws);

  // Notify others
  broadcastToSession(sessionId, {
    type: "presence",
    sessionId,
    userId,
    username,
    data: { action: "left", participants: getSessionParticipants(sessionId) }
  });
}

async function handleUpdate(ws: WebSocket, msg: WSMessage) {
  const client = clients.get(ws);
  if (!client) return;

  const { sessionId, data } = msg;
  const { field, value } = data;

  // Verify user has edit permissions
  try {
    const [participant] = await db.select()
      .from(batchImageSessionParticipants)
      .where(and(
        eq(batchImageSessionParticipants.sessionId, sessionId),
        eq(batchImageSessionParticipants.userId, client.userId)
      ));
    
    if (!participant || participant.role === "viewer") {
      ws.send(JSON.stringify({
        type: "error",
        data: { message: "Permission refusée - mode lecture seule" }
      }));
      return;
    }
  } catch (error) {
    console.error("Error checking permissions:", error);
    return;
  }

  // Update database
  try {
    const updateData: any = { updatedAt: new Date() };
    if (field && value !== undefined) {
      updateData[field] = value;
    }

    await db.update(batchImageSessions)
      .set(updateData)
      .where(eq(batchImageSessions.id, sessionId));

    // Broadcast update to all in session (including sender for confirmation)
    broadcastToSession(sessionId, {
      type: "update",
      sessionId,
      userId: client.userId,
      username: client.username,
      data: { field, value }
    });
  } catch (error) {
    console.error("Error updating session:", error);
    ws.send(JSON.stringify({
      type: "error",
      data: { message: "Erreur lors de la mise à jour" }
    }));
  }
}

function handleCursor(ws: WebSocket, msg: WSMessage) {
  const client = clients.get(ws);
  if (!client) return;

  // Broadcast cursor position to others (not to sender)
  broadcastToSession(msg.sessionId, {
    type: "cursor",
    sessionId: msg.sessionId,
    userId: client.userId,
    username: client.username,
    data: msg.data
  }, ws);
}

function handlePresence(ws: WebSocket, msg: WSMessage) {
  const client = clients.get(ws);
  if (!client) return;

  // Update last active
  if (client.userId) {
    db.update(batchImageSessionParticipants)
      .set({ lastActiveAt: new Date() })
      .where(and(
        eq(batchImageSessionParticipants.sessionId, client.sessionId),
        eq(batchImageSessionParticipants.userId, client.userId)
      ))
      .catch(console.error);
  }
}

async function handleSync(ws: WebSocket, msg: WSMessage) {
  const { sessionId } = msg;

  try {
    const [session] = await db.select()
      .from(batchImageSessions)
      .where(eq(batchImageSessions.id, sessionId));

    if (session) {
      ws.send(JSON.stringify({
        type: "sync",
        sessionId,
        data: session
      }));
    }
  } catch (error) {
    console.error("Error syncing session:", error);
  }
}

function broadcastToSession(sessionId: string, message: any, excludeWs?: WebSocket) {
  const sessionClients = sessions.get(sessionId);
  if (!sessionClients) return;

  const messageStr = JSON.stringify(message);
  sessionClients.forEach((ws) => {
    if (ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
      ws.send(messageStr);
    }
  });
}

function getSessionParticipants(sessionId: string): Array<{ userId: string; username?: string }> {
  const sessionClients = sessions.get(sessionId);
  if (!sessionClients) return [];

  const participants: Array<{ userId: string; username?: string }> = [];
  sessionClients.forEach((ws) => {
    const client = clients.get(ws);
    if (client) {
      participants.push({ userId: client.userId, username: client.username });
    }
  });
  return participants;
}

// Runs Socket.IO inside the Nitro server, so chat ships in the same Node process as the site.
// Based on https://socket.io/how-to/use-with-nuxt
import { Server as Engine } from "engine.io";
import { Server } from "socket.io";
import { defineEventHandler } from "h3";
import {
  openChatDb,
  createUser,
  findUserByToken,
  setMissingCountry,
  insertMessage,
  listMessages,
  getReplyTarget,
  NicknameTakenError,
} from "../chat/db";
import { lookupCountry } from "../chat/geo";
import { socketClientInfo } from "../chat/client-info";
import {
  parseRoom,
  parseNickname,
  isReservedNickname,
  parseReplyTo,
  parseBody,
  parseMatchPhase,
  parseMentions,
} from "../chat/validate";
import { getPick, voterOf } from "../predictions/store.js";

// Each user may send RATE_LIMIT_COUNT messages per RATE_LIMIT_WINDOW_MS.
const RATE_LIMIT_COUNT = 5;
const RATE_LIMIT_WINDOW_MS = 10_000;

export default defineNitroPlugin((nitroApp) => {
  const config = useRuntimeConfig();
  const db = openChatDb(config.chatDbPath);

  const engine = new Engine();
  const io = new Server();
  io.bind(engine);

  const recentSends = new Map(); // user id -> timestamps of recent messages

  function isRateLimited(userId) {
    const now = Date.now();
    const sends = (recentSends.get(userId) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    const limited = sends.length >= RATE_LIMIT_COUNT;
    if (!limited) sends.push(now);
    recentSends.set(userId, sends);
    return limited;
  }

  setInterval(() => {
    const now = Date.now();
    for (const [userId, sends] of recentSends) {
      if (sends.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) recentSends.delete(userId);
    }
  }, 60_000).unref();

  // Anyone can connect and read. A valid token is only needed to send messages.
  io.use((socket, next) => {
    socket.data.user = findUserByToken(socket.handshake.auth?.token);
    next();
  });

  io.on("connection", async (socket) => {
    socket.emit("session", { user: socket.data.user });

    // Wraps a handler (sync or async) so it always answers the client's acknowledgement callback.
    const on = (eventName, handler) => {
      socket.on(eventName, async (payload, ack) => {
        const reply = typeof ack === "function" ? ack : () => {};
        try {
          reply((await handler(payload || {})) ?? { ok: true });
        } catch (error) {
          console.error(`[chat] ${eventName} failed`, error);
          reply({ ok: false, error: "server_error" });
        }
      });
    };

    // The flag comes from the IP when the nickname is created; clients cannot pick it.
    // Nicknames are permanent: there is no rename.
    const currentCountry = () => lookupCountry(socket.handshake, config.chatClientIpHeader);

    on("session:create", async ({ nickname }) => {
      const name = parseNickname(nickname);
      if (!name) return { ok: false, error: "invalid_nickname" };
      if (isReservedNickname(name)) return { ok: false, error: "nickname_taken" };
      const country = await currentCountry();
      try {
        const { user, token } = createUser(name, country);
        socket.data.user = user;
        return { ok: true, user, token };
      } catch (e) {
        if (e instanceof NicknameTakenError) return { ok: false, error: "nickname_taken" };
        throw e;
      }
    });

    on("room:join", ({ room }) => {
      const name = parseRoom(room);
      if (!name) return { ok: false, error: "invalid_room" };
      socket.join(name);
      return { ok: true, ...listMessages(name) };
    });

    on("room:leave", ({ room }) => {
      const name = parseRoom(room);
      if (name) socket.leave(name);
    });

    on("room:history", ({ room, beforeId }) => {
      const name = parseRoom(room);
      if (!name || !Number.isSafeInteger(beforeId)) return { ok: false, error: "invalid_request" };
      return { ok: true, ...listMessages(name, beforeId) };
    });

    // In a match's chat, the side this visitor predicted. Read from what they really picked: the browser sends
    // its prediction key, never the side. The key isn't kept with the message.
    const pickFor = (room, key) => (room.startsWith("match:") ? getPick(db, Number(room.slice(6)), voterOf(key)) : null);

    on("message:send", ({ room, body, mentions, matchPhase, replyTo, predictionKey }) => {
      const user = socket.data.user;
      if (!user) return { ok: false, error: "no_session" };
      const name = parseRoom(room);
      const text = parseBody(body);
      if (!name || !text) return { ok: false, error: "invalid_message" };
      if (!socket.rooms.has(name)) return { ok: false, error: "not_in_room" };
      // A reply must quote someone else's message in the same room.
      const reply = parseReplyTo(replyTo);
      if (!reply.ok) return { ok: false, error: "invalid_message" };
      if (reply.id) {
        const target = getReplyTarget(reply.id, name);
        if (!target || target.userId === user.id) return { ok: false, error: "invalid_message" };
      }
      if (isRateLimited(user.id)) return { ok: false, error: "rate_limited" };

      const message = insertMessage({
        room: name,
        userId: user.id,
        body: text,
        mentions: parseMentions(mentions, text),
        matchPhase: parseMatchPhase(name, matchPhase),
        replyToId: reply.id,
        pick: pickFor(name, predictionKey),
        client: socketClientInfo(socket.handshake, config.chatClientIpHeader),
      });
      io.to(name).emit("message:new", message);
      return { ok: true, message };
    });

    // Runs after every handler is registered, so nothing the client sends meanwhile is lost.
    // Users who signed up when their country was unknown get a flag on their next visit.
    if (socket.data.user && !socket.data.user.country) {
      const country = await currentCountry();
      if (country && socket.connected && !socket.data.user.country) {
        setMissingCountry(socket.data.user.id, country);
        socket.data.user = { ...socket.data.user, country };
        socket.emit("session", { user: socket.data.user });
      }
    }
  });

  nitroApp.router.use(
    "/socket.io/",
    defineEventHandler({
      handler(event) {
        engine.handleRequest(event.node.req, event.node.res);
        event._handled = true;
      },
      websocket: {
        open(peer) {
          // engine.io takes over the raw WebSocket that crossws accepted.
          const { nodeReq, ws } = peer._internal;
          engine.prepare(nodeReq);
          engine.onWebSocket(nodeReq, nodeReq.socket, ws);
        },
      },
    })
  );
});

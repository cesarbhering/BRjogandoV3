// The visitor deletes all their predictions: DELETE /api/predictions, x-prediction-key: the browser's key
// x-chat-token, when they have a nickname: also removes the picks shown beside their chat messages.
import { findUserByToken, openChatDb } from "../../chat/db";
import { deletePickMarks, deletePicks, voterOf } from "../../predictions/store.js";

export default defineEventHandler((event) => {
  const voter = voterOf(getHeader(event, "x-prediction-key"));
  if (!voter) throw createError({ statusCode: 400, statusMessage: "Invalid key" });
  const db = openChatDb(useRuntimeConfig(event).chatDbPath);
  const user = findUserByToken(getHeader(event, "x-chat-token"));
  if (user) deletePickMarks(db, user.id);
  return { deleted: deletePicks(db, voter) };
});

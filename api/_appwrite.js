
import {
  Account,
  Client,
  TablesDB,
  ID,
  Query,
  Permission,
  Role
} from "node-appwrite";

const endpoint = process.env.APPWRITE_ENDPOINT;
const projectId = process.env.APPWRITE_PROJECT_ID;
const databaseId = process.env.APPWRITE_DATABASE_ID;
const apiKey = process.env.APPWRITE_API_KEY;

if (!endpoint || !projectId || !databaseId || !apiKey) {
  throw new Error("Configuration Appwrite incomplète.");
}

export const IDS = {
  profiles: "6b350043003968254262",
  manuals: "6b35004a0037b685a046",
  libraries: "6b3500520019bd0c0eee",
  conversations: "6b3500570013f2965638",
  messages: "6b35005c001a2efcbd5d",
  members: "conversation_members"
};

export { databaseId, ID, Query, Permission, Role };

const serverClient = new Client()
  .setEndpoint(endpoint)
  .setProject(projectId)
  .setKey(apiKey);

export const tables = new TablesDB(serverClient);

export async function requireUser(req) {
  const authorization = req.headers.authorization || "";
  const jwt = authorization.replace(/^Bearer\s+/i, "");

  if (!jwt) {
    throw new Error("Authentification nécessaire.");
  }

  const userClient = new Client()
    .setEndpoint(endpoint)
    .setProject(projectId)
    .setJWT(jwt);

  const account = new Account(userClient);
  return await account.get();
}

export async function findRows(tableId, queries = []) {
  const result = await tables.listRows({
    databaseId,
    tableId,
    queries: [...queries, Query.limit(100)]
  });

  return result.rows || [];
}

export async function findOne(tableId, queries = []) {
  const rows = await findRows(tableId, queries);
  return rows[0] || null;
}

export async function getProfile(userId) {
  return await findOne(IDS.profiles, [
    Query.equal("userId", userId)
  ]);
}

export async function ensureProfile(user, displayName) {
  let profile = await getProfile(user.$id);

  if (profile) return profile;

  const name = String(displayName || user.name || "Membre")
    .trim()
    .slice(0, 80);

  profile = await tables.createRow({
    databaseId,
    tableId: IDS.profiles,
    rowId: ID.unique(),
    data: {
      userId: user.$id,
      displayName: name || "Membre",
      createdAt: new Date().toISOString(),
      isAdmin: false
    },
    permissions: [
      Permission.read(Role.users()),
      Permission.update(Role.user(user.$id))
    ]
  });

  return profile;
}

export function sendError(res, error) {
  const message = error?.message || "Erreur serveur.";

  const status =
    message.includes("Authentification") ? 401 :
    message.includes("Accès interdit") ? 403 :
    message.includes("introuvable") ? 404 :
    400;

  return res.status(status).json({
    error: message
  });
}

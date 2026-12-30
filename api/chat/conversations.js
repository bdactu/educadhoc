
import {
  requireUser,
  ensureProfile,
  findRows,
  findOne,
  tables,
  IDS,
  databaseId,
  ID,
  Query,
  Permission,
  Role,
  sendError
} from "../_appwrite.js";

async function addMember(conversationId, userId) {
  const existing = await findOne(IDS.members, [
    Query.equal("conversationId", conversationId),
    Query.equal("userId", userId)
  ]);

  if (existing) return;

  await tables.createRow({
    databaseId,
    tableId: IDS.members,
    rowId: ID.unique(),
    data: {
      conversationId,
      userId,
      joinedAt: new Date().toISOString()
    },
    permissions: [
      Permission.read(Role.user(userId))
    ]
  });
}

export default async function handler(req, res) {
  try {
    const user = await requireUser(req);
    const profile = await ensureProfile(user);

    if (req.method === "GET") {
      const memberships = await findRows(IDS.members, [
        Query.equal("userId", user.$id)
      ]);

      const conversations = [];

      for (const membership of memberships) {
        try {
          const conversation = await tables.getRow({
            databaseId,
            tableId: IDS.conversations,
            rowId: membership.conversationId
          });

          conversations.push(conversation);
        } catch {
          // Ignore une conversation supprimée ou inaccessible.
        }
      }

      return res.status(200).json({ conversations });
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({
        error: "Méthode non autorisée."
      });
    }

    const type = req.body?.type;
    const requestedIds = Array.isArray(req.body?.participantIds)
      ? req.body.participantIds
      : [];

    let participantIds = [
      ...new Set([user.$id, ...requestedIds])
    ];

    if (!["direct", "group", "class"].includes(type)) {
      return res.status(400).json({
        error: "Type de conversation invalide."
      });
    }

    if (type === "class") {
      const profiles = await findRows(IDS.profiles);
      participantIds = profiles.map(item => item.userId);

      const existingClass = await findOne(IDS.conversations, [
        Query.equal("type", "class")
      ]);

      if (existingClass) {
        for (const id of participantIds) {
          await addMember(existingClass.$id, id);
        }

        return res.status(200).json({
          conversation: existingClass
        });
      }
    }

    if (type === "direct" && participantIds.length !== 2) {
      return res.status(400).json({
        error: "Une conversation privée nécessite deux membres."
      });
    }

    if (type === "group" && participantIds.length < 2) {
      return res.status(400).json({
        error: "Un groupe nécessite au moins deux membres."
      });
    }

    const profiles = await findRows(IDS.profiles);
    const knownIds = new Set(profiles.map(item => item.userId));

    if (participantIds.some(id => !knownIds.has(id))) {
      return res.status(400).json({
        error: "Un participant est introuvable."
      });
    }

    const name = type === "class"
      ? "Groupe de la classe"
      : String(req.body?.name || (
          type === "direct" ? "Discussion privée" : "Nouveau groupe"
        )).trim().slice(0, 120);

    const conversation = await tables.createRow({
      databaseId,
      tableId: IDS.conversations,
      rowId: ID.unique(),
      data: {
        name,
        type,
        createdBy: user.$id,
        createdAt: new Date().toISOString()
      },
      permissions: [
        ...participantIds.map(id =>
          Permission.read(Role.user(id))
        ),
        Permission.update(Role.user(user.$id)),
        Permission.delete(Role.user(user.$id))
      ]
    });

    for (const id of participantIds) {
      await addMember(conversation.$id, id);
    }

    return res.status(201).json({ conversation });

  } catch (error) {
    return sendError(res, error);
  }
}

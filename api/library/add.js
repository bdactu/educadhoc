
import {
  requireUser,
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

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({
        error: "Méthode non autorisée."
      });
    }

    const user = await requireUser(req);
    const code = String(req.body?.codeLdm || "")
      .trim()
      .toUpperCase();

    if (!code || code.length > 64) {
      return res.status(400).json({
        error: "Code LDM invalide."
      });
    }

    const manual = await findOne(IDS.manuals, [
      Query.equal("codeLdm", code),
      Query.equal("isActive", true)
    ]);

    if (!manual) {
      return res.status(404).json({
        error: "Code LDM inconnu ou manuel indisponible."
      });
    }

    const existing = await findOne(IDS.libraries, [
      Query.equal("userId", user.$id),
      Query.equal("manualId", manual.$id)
    ]);

    if (existing) {
      return res.status(409).json({
        error: "Ce manuel est déjà dans ta bibliothèque."
      });
    }

    await tables.createRow({
      databaseId,
      tableId: IDS.libraries,
      rowId: ID.unique(),
      data: {
        userId: user.$id,
        manualId: manual.$id,
        addedAt: new Date().toISOString()
      },
      permissions: [
        Permission.read(Role.user(user.$id)),
        Permission.update(Role.user(user.$id)),
        Permission.delete(Role.user(user.$id))
      ]
    });

    return res.status(201).json({
      success: true,
      manual: {
        id: manual.$id,
        title: manual.title,
        description: manual.description
      }
    });

  } catch (error) {
    return sendError(res, error);
  }
}


import {
  requireUser,
  findRows,
  IDS,
  Query,
  sendError
} from "../_appwrite.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return res.status(405).json({
        error: "Méthode non autorisée."
      });
    }

    const user = await requireUser(req);

    const libraryRows = await findRows(IDS.libraries, [
      Query.equal("userId", user.$id)
    ]);

    const manuals = [];

    for (const item of libraryRows) {
      try {
        const rows = await findRows(IDS.manuals, [
          Query.equal("$id", item.manualId),
          Query.equal("isActive", true)
        ]);

        if (rows[0]) {
          manuals.push({
            id: rows[0].$id,
            title: rows[0].title,
            description: rows[0].description,
            filePath: rows[0].filePath
          });
        }
      } catch {
        // Un manuel indisponible ne bloque pas la bibliothèque.
      }
    }

    return res.status(200).json({ manuals });

  } catch (error) {
    return sendError(res, error);
  }
}

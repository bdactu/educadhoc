
import {
  requireUser,
  ensureProfile,
  getProfile,
  sendError
} from "./_appwrite.js";

export default async function handler(req, res) {
  try {
    const user = await requireUser(req);

    if (req.method === "POST") {
      const profile = await ensureProfile(
        user,
        req.body?.displayName
      );

      return res.status(200).json({ profile });
    }

    if (req.method === "GET") {
      const profile = await getProfile(user.$id);

      return res.status(200).json({
        profile: profile || null
      });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({
      error: "Méthode non autorisée."
    });

  } catch (error) {
    return sendError(res, error);
  }
}

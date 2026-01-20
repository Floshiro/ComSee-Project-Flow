import { Router, Request, Response } from "express";
import { db } from "./db";
import { batchImageSessions, batchImageSessionParticipants } from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";
import { nanoid } from "nanoid";

const router = Router();

// Create a new collaboration session
router.post("/sessions", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Non authentifié" });
    }

    const { name, config, templates, themes, compositions } = req.body;
    
    const sessionId = nanoid(10);
    
    const [session] = await db.insert(batchImageSessions).values({
      id: sessionId,
      name: name || `Session ${new Date().toLocaleDateString('fr-FR')}`,
      ownerId: userId,
      config: config || {},
      templates: templates || [],
      themes: themes || [],
      compositions: compositions || [],
      generatedPrompts: null,
      isActive: true,
    }).returning();

    // Add owner as participant
    await db.insert(batchImageSessionParticipants).values({
      sessionId: session.id,
      userId,
      role: "owner",
    });

    res.json(session);
  } catch (error) {
    console.error("Error creating session:", error);
    res.status(500).json({ error: "Erreur lors de la création de la session" });
  }
});

// Get all sessions for current user
router.get("/sessions", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Non authentifié" });
    }

    // Get sessions where user is owner or participant
    const participations = await db.select()
      .from(batchImageSessionParticipants)
      .where(eq(batchImageSessionParticipants.userId, userId));

    const sessionIds = participations.map(p => p.sessionId);
    
    if (sessionIds.length === 0) {
      return res.json([]);
    }

    const sessions = await db.select()
      .from(batchImageSessions)
      .where(eq(batchImageSessions.isActive, true))
      .orderBy(desc(batchImageSessions.updatedAt));

    // Filter to only sessions user participates in
    const userSessions = sessions.filter(s => sessionIds.includes(s.id));
    
    res.json(userSessions);
  } catch (error) {
    console.error("Error fetching sessions:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des sessions" });
  }
});

// Get a specific session
router.get("/sessions/:id", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;

    const [session] = await db.select()
      .from(batchImageSessions)
      .where(eq(batchImageSessions.id, id));

    if (!session) {
      return res.status(404).json({ error: "Session non trouvée" });
    }

    // Get participants
    const participants = await db.select()
      .from(batchImageSessionParticipants)
      .where(eq(batchImageSessionParticipants.sessionId, id));

    // Check if user is a participant - require authentication
    const isParticipant = userId && participants.some(p => p.userId === userId);
    
    // If authenticated and not a participant, deny access
    if (userId && !isParticipant) {
      return res.status(403).json({ error: "Vous n'êtes pas membre de cette session" });
    }
    
    // If not authenticated and session is not public, deny access
    if (!userId) {
      return res.status(401).json({ error: "Authentification requise" });
    }
    
    // Update last active timestamp for the user
    if (userId && isParticipant) {
      await db.update(batchImageSessionParticipants)
        .set({ lastActiveAt: new Date() })
        .where(and(
          eq(batchImageSessionParticipants.sessionId, id),
          eq(batchImageSessionParticipants.userId, userId)
        ));
    }

    res.json({ 
      session, 
      participants,
      userRole: participants.find(p => p.userId === userId)?.role || "viewer"
    });
  } catch (error) {
    console.error("Error fetching session:", error);
    res.status(500).json({ error: "Erreur lors de la récupération de la session" });
  }
});

// Join a session
router.post("/sessions/:id/join", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Non authentifié" });
    }

    const { id } = req.params;
    const { role = "editor" } = req.body;

    // Check if session exists
    const [session] = await db.select()
      .from(batchImageSessions)
      .where(eq(batchImageSessions.id, id));

    if (!session) {
      return res.status(404).json({ error: "Session non trouvée" });
    }

    // Check if already a participant
    const [existing] = await db.select()
      .from(batchImageSessionParticipants)
      .where(and(
        eq(batchImageSessionParticipants.sessionId, id),
        eq(batchImageSessionParticipants.userId, userId)
      ));

    if (existing) {
      return res.json({ message: "Déjà participant", participant: existing });
    }

    // Add as participant
    const [participant] = await db.insert(batchImageSessionParticipants).values({
      sessionId: id,
      userId,
      role: role === "owner" ? "editor" : role, // Can't self-assign owner
    }).returning();

    res.json({ message: "Rejoint la session", participant });
  } catch (error) {
    console.error("Error joining session:", error);
    res.status(500).json({ error: "Erreur lors de la jonction à la session" });
  }
});

// Update session data (for real-time sync)
router.patch("/sessions/:id", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Authentification requise" });
    }
    
    const { id } = req.params;

    // Check if user is a participant with edit permissions
    const [participant] = await db.select()
      .from(batchImageSessionParticipants)
      .where(and(
        eq(batchImageSessionParticipants.sessionId, id),
        eq(batchImageSessionParticipants.userId, userId)
      ));

    if (!participant) {
      return res.status(403).json({ error: "Vous n'êtes pas membre de cette session" });
    }
    
    if (participant.role === "viewer") {
      return res.status(403).json({ error: "Permission refusée - mode lecture seule" });
    }

    const { config, templates, themes, compositions, generatedPrompts, name } = req.body;

    const updateData: any = { updatedAt: new Date() };
    if (config !== undefined) updateData.config = config;
    if (templates !== undefined) updateData.templates = templates;
    if (themes !== undefined) updateData.themes = themes;
    if (compositions !== undefined) updateData.compositions = compositions;
    if (generatedPrompts !== undefined) updateData.generatedPrompts = generatedPrompts;
    if (name !== undefined) updateData.name = name;

    const [updated] = await db.update(batchImageSessions)
      .set(updateData)
      .where(eq(batchImageSessions.id, id))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error("Error updating session:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour de la session" });
  }
});

// Delete/archive a session
router.delete("/sessions/:id", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Non authentifié" });
    }

    const { id } = req.params;

    // Check if user is owner
    const [session] = await db.select()
      .from(batchImageSessions)
      .where(eq(batchImageSessions.id, id));

    if (!session) {
      return res.status(404).json({ error: "Session non trouvée" });
    }

    if (session.ownerId !== userId) {
      return res.status(403).json({ error: "Seul le propriétaire peut supprimer la session" });
    }

    // Soft delete - mark as inactive
    await db.update(batchImageSessions)
      .set({ isActive: false })
      .where(eq(batchImageSessions.id, id));

    res.json({ message: "Session supprimée" });
  } catch (error) {
    console.error("Error deleting session:", error);
    res.status(500).json({ error: "Erreur lors de la suppression de la session" });
  }
});

// Get active participants (for showing who's online)
router.get("/sessions/:id/participants", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const participants = await db.select()
      .from(batchImageSessionParticipants)
      .where(eq(batchImageSessionParticipants.sessionId, id));

    // Consider active if last active within 2 minutes
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
    const activeParticipants = participants.map(p => ({
      ...p,
      isOnline: p.lastActiveAt && new Date(p.lastActiveAt) > twoMinutesAgo
    }));

    res.json(activeParticipants);
  } catch (error) {
    console.error("Error fetching participants:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des participants" });
  }
});

export default router;

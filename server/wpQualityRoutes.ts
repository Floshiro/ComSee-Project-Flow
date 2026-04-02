import { Router } from "express";
import { z } from "zod";
import { db } from "./db";
import { wpQualityAudits } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { requireRole } from "./auth";

const router = Router();

const requireStaff = requireRole(["admin", "collaborator"]);

const createAuditSchema = z.object({
  clientId: z.number().int().positive().nullable().optional(),
  name: z.string().min(1).max(255).optional(),
  status: z.enum(["en_cours", "termine", "envoye_client"]).optional(),
  assigneeId: z.string().nullable().optional(),
  checkData: z.record(z.unknown()).optional(),
  pages: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
});

const updateAuditSchema = createAuditSchema.partial();

// GET /api/wp-audits?clientId=X
router.get("/", requireStaff, async (req: any, res: any) => {
  try {
    const clientId = req.query.clientId ? parseInt(req.query.clientId as string, 10) : null;

    const results = clientId
      ? await db.select().from(wpQualityAudits).where(eq(wpQualityAudits.clientId, clientId)).orderBy(desc(wpQualityAudits.createdAt))
      : await db.select().from(wpQualityAudits).orderBy(desc(wpQualityAudits.createdAt));

    res.json(results);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    console.error("Error fetching wp audits:", error);
    res.status(500).json({ error: msg });
  }
});

// GET /api/wp-audits/:id
router.get("/:id", requireStaff, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

    const [audit] = await db.select().from(wpQualityAudits).where(eq(wpQualityAudits.id, id));
    if (!audit) return res.status(404).json({ error: "Audit not found" });
    res.json(audit);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    res.status(500).json({ error: msg });
  }
});

// POST /api/wp-audits
router.post("/", requireStaff, async (req: any, res: any) => {
  try {
    const parsed = createAuditSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

    const { clientId, name, status, assigneeId, checkData, pages } = parsed.data;
    const [created] = await db
      .insert(wpQualityAudits)
      .values({
        clientId: clientId ?? null,
        name: name ?? "Nouvel audit",
        status: status ?? "en_cours",
        assigneeId: assigneeId ?? null,
        checkData: (checkData ?? { header: {}, footer: {}, pages: {} }) as Record<string, unknown>,
        pages: (pages ?? []) as { id: string; name: string }[],
      })
      .returning();
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    console.error("Error creating wp audit:", error);
    res.status(500).json({ error: msg });
  }
});

// PATCH /api/wp-audits/:id
router.patch("/:id", requireStaff, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

    const parsed = updateAuditSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

    const patch = parsed.data;
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.name !== undefined) updateData.name = patch.name;
    if (patch.status !== undefined) updateData.status = patch.status;
    if (patch.assigneeId !== undefined) updateData.assigneeId = patch.assigneeId;
    if (patch.clientId !== undefined) updateData.clientId = patch.clientId;
    if (patch.checkData !== undefined) updateData.checkData = patch.checkData;
    if (patch.pages !== undefined) updateData.pages = patch.pages;

    const [updated] = await db
      .update(wpQualityAudits)
      .set(updateData)
      .where(eq(wpQualityAudits.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Audit not found" });
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    console.error("Error updating wp audit:", error);
    res.status(500).json({ error: msg });
  }
});

// DELETE /api/wp-audits/:id
router.delete("/:id", requireStaff, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

    await db.delete(wpQualityAudits).where(eq(wpQualityAudits.id, id));
    res.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    res.status(500).json({ error: msg });
  }
});

export default router;

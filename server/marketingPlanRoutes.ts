import { Router } from "express";
import { db } from "./db";
import { marketingPlans } from "@shared/schema";
import { eq } from "drizzle-orm";
import { insertMarketingPlanSchema } from "@shared/schema";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const { clientId } = req.query;
    if (!clientId) return res.status(400).json({ error: "clientId required" });
    
    const plans = await db
      .select()
      .from(marketingPlans)
      .where(eq(marketingPlans.clientId, parseInt(clientId as string)))
      .orderBy(marketingPlans.month, marketingPlans.createdAt);
    
    res.json(plans);
  } catch (error) {
    console.error("Error fetching marketing plans:", error);
    res.status(500).json({ error: "Failed to fetch marketing plans" });
  }
});

function parseDateFields(data: any) {
  const result = { ...data };
  const dateFields = ["startDate", "dueDate", "deadline"];
  for (const field of dateFields) {
    if (field in result) {
      result[field] = result[field] ? new Date(result[field]) : null;
    }
  }
  if ("duration" in result) {
    result.duration = result.duration ? parseInt(result.duration) : null;
  }
  return result;
}

router.post("/", async (req, res) => {
  try {
    const raw = parseDateFields(req.body);
    const [plan] = await db.insert(marketingPlans).values(raw).returning();
    res.status(201).json(plan);
  } catch (error) {
    console.error("Error creating marketing plan:", error);
    res.status(500).json({ error: "Failed to create marketing plan" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = parseDateFields(req.body);
    const [updated] = await db
      .update(marketingPlans)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(marketingPlans.id, id))
      .returning();
    
    if (!updated) return res.status(404).json({ error: "Plan not found" });
    res.json(updated);
  } catch (error) {
    console.error("Error updating marketing plan:", error);
    res.status(500).json({ error: "Failed to update marketing plan" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(marketingPlans).where(eq(marketingPlans.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting marketing plan:", error);
    res.status(500).json({ error: "Failed to delete marketing plan" });
  }
});

export default router;

import { Router } from "express";
import { db } from "./db";
import { googleAdsTracking, clients, clientProducts, products } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { insertGoogleAdsTrackingSchema } from "@shared/schema";

const router = Router();

// Get clients with Google Ads product assigned
router.get("/clients", async (req, res) => {
  try {
    const googleAdsProducts = await db
      .select()
      .from(products)
      .where(eq(products.name, "Gestion des campagnes Google Ads"));
    
    if (googleAdsProducts.length === 0) {
      return res.json([]);
    }

    const googleAdsProductId = googleAdsProducts[0].id;

    const assignments = await db
      .select({
        clientId: clientProducts.clientId,
        assignedAt: clientProducts.assignedAt,
      })
      .from(clientProducts)
      .where(eq(clientProducts.productId, googleAdsProductId));

    if (assignments.length === 0) {
      return res.json([]);
    }

    const clientIds = assignments.map(a => a.clientId);
    const clientsData = await db
      .select()
      .from(clients)
      .where(eq(clients.status, "active"));

    const filteredClients = clientsData
      .filter(c => clientIds.includes(c.id))
      .sort((a, b) => (a.company || a.name).localeCompare((b.company || b.name), 'fr'));

    res.json(filteredClients);
  } catch (error) {
    console.error("Error fetching Google Ads clients:", error);
    res.status(500).json({ error: "Failed to fetch clients" });
  }
});

// Get all tracking data (with optional client filter)
router.get("/tracking", async (req, res) => {
  try {
    const { clientId } = req.query;

    const results = await db
      .select({
        tracking: googleAdsTracking,
        client: clients,
      })
      .from(googleAdsTracking)
      .innerJoin(clients, eq(googleAdsTracking.clientId, clients.id))
      .orderBy(desc(googleAdsTracking.date), desc(googleAdsTracking.createdAt));

    let filteredResults = results;

    if (clientId) {
      filteredResults = filteredResults.filter(r => r.tracking.clientId === parseInt(clientId as string));
    }

    res.json(filteredResults.map(r => ({
      ...r.tracking,
      clientName: r.client.company || r.client.name,
    })));
  } catch (error) {
    console.error("Error fetching tracking data:", error);
    res.status(500).json({ error: "Failed to fetch tracking data" });
  }
});

// Create tracking entry
router.post("/tracking", async (req, res) => {
  try {
    const data = insertGoogleAdsTrackingSchema.parse(req.body);

    const inserted = await db
      .insert(googleAdsTracking)
      .values(data)
      .returning();
    res.status(201).json(inserted[0]);
  } catch (error) {
    console.error("Error saving tracking data:", error);
    res.status(500).json({ error: "Failed to save tracking data" });
  }
});

// Update tracking entry
router.patch("/tracking/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = req.body;

    const updated = await db
      .update(googleAdsTracking)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(googleAdsTracking.id, id))
      .returning();
    
    res.json(updated[0]);
  } catch (error) {
    console.error("Error updating tracking data:", error);
    res.status(500).json({ error: "Failed to update tracking data" });
  }
});

// Delete tracking entry
router.delete("/tracking/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(googleAdsTracking).where(eq(googleAdsTracking.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting tracking data:", error);
    res.status(500).json({ error: "Failed to delete tracking data" });
  }
});

export default router;

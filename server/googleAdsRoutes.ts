import { Router } from "express";
import { db } from "./db";
import { googleAdsTracking, clients, clientProducts, products } from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";
import { insertGoogleAdsTrackingSchema } from "@shared/schema";

const router = Router();

// Get clients with Google Ads product assigned
router.get("/clients", async (req, res) => {
  try {
    // Find Google Ads product
    const googleAdsProducts = await db
      .select()
      .from(products)
      .where(eq(products.name, "Gestion des campagnes Google Ads"));
    
    if (googleAdsProducts.length === 0) {
      return res.json([]);
    }

    const googleAdsProductId = googleAdsProducts[0].id;

    // Get all client-product assignments for Google Ads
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

    // Get client details
    const clientIds = assignments.map(a => a.clientId);
    const clientsData = await db
      .select()
      .from(clients)
      .where(eq(clients.status, "active"));

    // Filter only clients with Google Ads assignment
    const filteredClients = clientsData
      .filter(c => clientIds.includes(c.id))
      .sort((a, b) => (a.company || a.name).localeCompare((b.company || b.name), 'fr'));

    res.json(filteredClients);
  } catch (error) {
    console.error("Error fetching Google Ads clients:", error);
    res.status(500).json({ error: "Failed to fetch clients" });
  }
});

// Get all tracking data (with optional filters)
router.get("/tracking", async (req, res) => {
  try {
    const { clientId, year, month } = req.query;

    let query = db
      .select({
        tracking: googleAdsTracking,
        client: clients,
      })
      .from(googleAdsTracking)
      .innerJoin(clients, eq(googleAdsTracking.clientId, clients.id))
      .orderBy(desc(googleAdsTracking.year), desc(googleAdsTracking.month));

    const results = await query;

    // Apply filters in memory for simplicity
    let filteredResults = results;

    if (clientId) {
      filteredResults = filteredResults.filter(r => r.tracking.clientId === parseInt(clientId as string));
    }
    if (year) {
      filteredResults = filteredResults.filter(r => r.tracking.year === parseInt(year as string));
    }
    if (month) {
      filteredResults = filteredResults.filter(r => r.tracking.month === parseInt(month as string));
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

// Create or update tracking data
router.post("/tracking", async (req, res) => {
  try {
    const data = insertGoogleAdsTrackingSchema.parse(req.body);

    // Check if entry exists for this client/year/month
    const existing = await db
      .select()
      .from(googleAdsTracking)
      .where(
        and(
          eq(googleAdsTracking.clientId, data.clientId),
          eq(googleAdsTracking.year, data.year),
          eq(googleAdsTracking.month, data.month)
        )
      );

    if (existing.length > 0) {
      // Update
      const updated = await db
        .update(googleAdsTracking)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(googleAdsTracking.id, existing[0].id))
        .returning();
      res.json(updated[0]);
    } else {
      // Insert
      const inserted = await db
        .insert(googleAdsTracking)
        .values(data)
        .returning();
      res.status(201).json(inserted[0]);
    }
  } catch (error) {
    console.error("Error saving tracking data:", error);
    res.status(500).json({ error: "Failed to save tracking data" });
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

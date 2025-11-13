import { Router } from "express";
import { storage } from "./storage";
import { dynamicSchemaService } from "./dynamicSchemaService";
import { requireAdmin } from "./auth";
import { insertEntitySchemaSchema, insertEntityFieldSchema, insertDynamicRecordSchema } from "@shared/schema";
import { db } from "./db";
import { dynamicRecords, entitySchemas, entityFields } from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";

const router = Router();

// Entity Schema Management Routes (Admin only)

// Get all entity schemas
router.get("/schemas", requireAdmin, async (req, res) => {
  try {
    const schemas = await dynamicSchemaService.getAllSchemas();
    res.json(schemas);
  } catch (error) {
    console.error("Error fetching entity schemas:", error);
    res.status(500).json({ message: "Failed to fetch entity schemas" });
  }
});

// Get entity schema by slug
router.get("/schemas/:slug", requireAdmin, async (req, res) => {
  try {
    const schema = await dynamicSchemaService.getSchemaBySlug(req.params.slug);
    if (!schema) {
      return res.status(404).json({ message: "Entity schema not found" });
    }
    res.json(schema);
  } catch (error) {
    console.error("Error fetching entity schema:", error);
    res.status(500).json({ message: "Failed to fetch entity schema" });
  }
});

// Create entity schema
router.post("/schemas", requireAdmin, async (req, res) => {
  try {
    const validated = insertEntitySchemaSchema.parse(req.body);
    const userId = (req as any).session.userId;

    const [schema] = await db
      .insert(entitySchemas)
      .values({
        ...validated,
        createdBy: userId,
      })
      .returning();

    dynamicSchemaService.invalidateCache();
    res.json(schema);
  } catch (error: any) {
    console.error("Error creating entity schema:", error);
    if (error.name === "ZodError") {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    res.status(500).json({ message: "Failed to create entity schema" });
  }
});

// Update entity schema
router.patch("/schemas/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const validated = insertEntitySchemaSchema.partial().parse(req.body);

    const [updated] = await db
      .update(entitySchemas)
      .set({
        ...validated,
        updatedAt: new Date(),
      })
      .where(eq(entitySchemas.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ message: "Entity schema not found" });
    }

    dynamicSchemaService.invalidateCache(updated.slug);
    res.json(updated);
  } catch (error: any) {
    console.error("Error updating entity schema:", error);
    if (error.name === "ZodError") {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    res.status(500).json({ message: "Failed to update entity schema" });
  }
});

// Delete entity schema
router.delete("/schemas/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    // Check if there are any records using this schema
    const [record] = await db
      .select()
      .from(dynamicRecords)
      .where(eq(dynamicRecords.entitySchemaId, id))
      .limit(1);

    if (record) {
      return res.status(400).json({ 
        message: "Cannot delete entity schema with existing records. Archive it instead." 
      });
    }

    await db.delete(entitySchemas).where(eq(entitySchemas.id, id));
    dynamicSchemaService.invalidateCache();
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting entity schema:", error);
    res.status(500).json({ message: "Failed to delete entity schema" });
  }
});

// Entity Field Management Routes

// Get fields for a schema
router.get("/schemas/:schemaId/fields", requireAdmin, async (req, res) => {
  try {
    const schemaId = parseInt(req.params.schemaId);
    const fields = await db
      .select()
      .from(entityFields)
      .where(eq(entityFields.entitySchemaId, schemaId))
      .orderBy(entityFields.position);

    res.json(fields);
  } catch (error) {
    console.error("Error fetching entity fields:", error);
    res.status(500).json({ message: "Failed to fetch entity fields" });
  }
});

// Create entity field
router.post("/schemas/:schemaId/fields", requireAdmin, async (req, res) => {
  try {
    const schemaId = parseInt(req.params.schemaId);
    const validated = insertEntityFieldSchema.parse(req.body);

    const [field] = await db
      .insert(entityFields)
      .values({
        ...validated,
        entitySchemaId: schemaId,
      })
      .returning();

    // Increment schema version
    const [currentSchema] = await db
      .select()
      .from(entitySchemas)
      .where(eq(entitySchemas.id, schemaId))
      .limit(1);
    
    if (currentSchema) {
      await db
        .update(entitySchemas)
        .set({ version: currentSchema.version + 1 })
        .where(eq(entitySchemas.id, schemaId));
    }

    dynamicSchemaService.invalidateCache();
    res.json(field);
  } catch (error: any) {
    console.error("Error creating entity field:", error);
    if (error.name === "ZodError") {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    res.status(500).json({ message: "Failed to create entity field" });
  }
});

// Update entity field
router.patch("/fields/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const validated = insertEntityFieldSchema.partial().parse(req.body);

    const [updated] = await db
      .update(entityFields)
      .set({
        ...validated,
        updatedAt: new Date(),
      })
      .where(eq(entityFields.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ message: "Entity field not found" });
    }

    dynamicSchemaService.invalidateCache();
    res.json(updated);
  } catch (error: any) {
    console.error("Error updating entity field:", error);
    if (error.name === "ZodError") {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    res.status(500).json({ message: "Failed to update entity field" });
  }
});

// Delete entity field
router.delete("/fields/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    await db.delete(entityFields).where(eq(entityFields.id, id));
    dynamicSchemaService.invalidateCache();
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting entity field:", error);
    res.status(500).json({ message: "Failed to delete entity field" });
  }
});

// Dynamic Entity CRUD Routes

// Get all records for an entity type
router.get("/:slug", requireAdmin, async (req, res) => {
  try {
    const schema = await dynamicSchemaService.getSchemaBySlug(req.params.slug);
    if (!schema) {
      return res.status(404).json({ message: "Entity schema not found" });
    }

    const records = await db
      .select()
      .from(dynamicRecords)
      .where(
        and(
          eq(dynamicRecords.entitySchemaId, schema.id),
          eq(dynamicRecords.status, "active")
        )
      )
      .orderBy(desc(dynamicRecords.createdAt));

    res.json(records);
  } catch (error) {
    console.error("Error fetching dynamic records:", error);
    res.status(500).json({ message: "Failed to fetch records" });
  }
});

// Get single record
router.get("/:slug/:id", requireAdmin, async (req, res) => {
  try {
    const schema = await dynamicSchemaService.getSchemaBySlug(req.params.slug);
    if (!schema) {
      return res.status(404).json({ message: "Entity schema not found" });
    }

    const id = parseInt(req.params.id);
    const [record] = await db
      .select()
      .from(dynamicRecords)
      .where(
        and(
          eq(dynamicRecords.id, id),
          eq(dynamicRecords.entitySchemaId, schema.id)
        )
      )
      .limit(1);

    if (!record) {
      return res.status(404).json({ message: "Record not found" });
    }

    res.json(record);
  } catch (error) {
    console.error("Error fetching dynamic record:", error);
    res.status(500).json({ message: "Failed to fetch record" });
  }
});

// Create record
router.post("/:slug", requireAdmin, async (req, res) => {
  try {
    const schema = await dynamicSchemaService.getSchemaBySlug(req.params.slug);
    if (!schema) {
      return res.status(404).json({ message: "Entity schema not found" });
    }

    // Validate data against schema
    const validator = dynamicSchemaService.generateValidator(schema);
    const validatedData = validator.parse(req.body.data || req.body);
    const userId = (req as any).session.userId;

    const [record] = await db
      .insert(dynamicRecords)
      .values({
        entitySchemaId: schema.id,
        data: validatedData,
        createdBy: userId,
        status: "active",
      })
      .returning();

    res.json(record);
  } catch (error: any) {
    console.error("Error creating dynamic record:", error);
    if (error.name === "ZodError") {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    res.status(500).json({ message: "Failed to create record" });
  }
});

// Update record
router.patch("/:slug/:id", requireAdmin, async (req, res) => {
  try {
    const schema = await dynamicSchemaService.getSchemaBySlug(req.params.slug);
    if (!schema) {
      return res.status(404).json({ message: "Entity schema not found" });
    }

    const id = parseInt(req.params.id);
    const userId = (req as any).session.userId;

    // Validate data against schema
    const validator = dynamicSchemaService.generateValidator(schema).partial();
    const validatedData = validator.parse(req.body.data || req.body);

    const [updated] = await db
      .update(dynamicRecords)
      .set({
        data: validatedData,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(dynamicRecords.id, id),
          eq(dynamicRecords.entitySchemaId, schema.id)
        )
      )
      .returning();

    if (!updated) {
      return res.status(404).json({ message: "Record not found" });
    }

    res.json(updated);
  } catch (error: any) {
    console.error("Error updating dynamic record:", error);
    if (error.name === "ZodError") {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    res.status(500).json({ message: "Failed to update record" });
  }
});

// Delete record (soft delete)
router.delete("/:slug/:id", requireAdmin, async (req, res) => {
  try {
    const schema = await dynamicSchemaService.getSchemaBySlug(req.params.slug);
    if (!schema) {
      return res.status(404).json({ message: "Entity schema not found" });
    }

    const id = parseInt(req.params.id);

    await db
      .update(dynamicRecords)
      .set({ status: "deleted", updatedAt: new Date() })
      .where(
        and(
          eq(dynamicRecords.id, id),
          eq(dynamicRecords.entitySchemaId, schema.id)
        )
      );

    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting dynamic record:", error);
    res.status(500).json({ message: "Failed to delete record" });
  }
});

export default router;

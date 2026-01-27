import { Router } from "express";
import { db } from "./db";
import { menuItems, insertMenuItemSchema, type MenuItem } from "@shared/schema";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "./auth";

const router = Router();

// GET all menu items with hierarchy (filtered by user role for security)
router.get("/", requireAuth, async (req, res) => {
  try {
    const items = await db
      .select()
      .from(menuItems)
      .orderBy(menuItems.order);

    const userRole = req.session?.userRole || 'client'; // Default to most restrictive role
    console.log('Menu items - userRole from session:', userRole, 'userId:', req.session?.userId);

    // Filter items by role and visibility on server side for security
    const filteredItems = items.filter(item => 
      item.isVisible && (item.roleScope as string[]).includes(userRole)
    );
    console.log('Menu items - filtered count:', filteredItems.length, 'total:', items.length);

    // Build hierarchy
    const itemsMap = new Map<number, MenuItem & { children?: MenuItem[] }>();
    const rootItems: (MenuItem & { children?: MenuItem[] })[] = [];

    filteredItems.forEach(item => {
      itemsMap.set(item.id, { ...item, children: [] });
    });

    filteredItems.forEach(item => {
      const itemWithChildren = itemsMap.get(item.id);
      if (item.parentId) {
        const parent = itemsMap.get(item.parentId);
        if (parent) {
          parent.children!.push(itemWithChildren!);
        }
      } else {
        rootItems.push(itemWithChildren!);
      }
    });

    res.json(rootItems);
  } catch (error) {
    console.error("Error fetching menu items:", error);
    res.status(500).json({ error: "Failed to fetch menu items" });
  }
});

// GET all menu items for admin (no role filtering)
router.get("/all", requireAdmin, async (req, res) => {
  try {
    const items = await db
      .select()
      .from(menuItems)
      .orderBy(menuItems.order);

    // Build hierarchy without role filtering
    const itemsMap = new Map<number, MenuItem & { children?: MenuItem[] }>();
    const rootItems: (MenuItem & { children?: MenuItem[] })[] = [];

    items.forEach(item => {
      itemsMap.set(item.id, { ...item, children: [] });
    });

    items.forEach(item => {
      const itemWithChildren = itemsMap.get(item.id);
      if (item.parentId) {
        const parent = itemsMap.get(item.parentId);
        if (parent) {
          parent.children!.push(itemWithChildren!);
        } else {
          // Parent not found, add as root
          rootItems.push(itemWithChildren!);
        }
      } else {
        rootItems.push(itemWithChildren!);
      }
    });

    // Sort root items and children by order
    rootItems.sort((a, b) => a.order - b.order);
    rootItems.forEach(item => {
      if (item.children) {
        item.children.sort((a, b) => a.order - b.order);
      }
    });

    res.json(rootItems);
  } catch (error) {
    console.error("Error fetching all menu items:", error);
    res.status(500).json({ error: "Failed to fetch menu items" });
  }
});

// POST create new menu item (admin only)
router.post("/", requireAdmin, async (req, res) => {
  try {
    const data = insertMenuItemSchema.parse(req.body);

    const [item] = await db
      .insert(menuItems)
      .values({
        ...data,
        roleScope: data.roleScope as any, // Cast for jsonb type
      })
      .returning();

    res.json(item);
  } catch (error) {
    console.error("Error creating menu item:", error);
    res.status(500).json({ error: "Failed to create menu item" });
  }
});

// PATCH update menu item (admin only)
router.patch("/:id", requireAdmin, async (req, res) => {
  try {

    const id = parseInt(req.params.id);
    const data = insertMenuItemSchema.partial().parse(req.body);

    const updateData: any = { ...data, updatedAt: new Date() };
    if (data.roleScope) {
      updateData.roleScope = data.roleScope as any; // Cast for jsonb type
    }

    const [updated] = await db
      .update(menuItems)
      .set(updateData)
      .where(eq(menuItems.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "Menu item not found" });
    }

    res.json(updated);
  } catch (error) {
    console.error("Error updating menu item:", error);
    res.status(500).json({ error: "Failed to update menu item" });
  }
});

// DELETE menu item (admin only)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    // Check if this is a section with children
    const children = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.parentId, id));

    if (children.length > 0) {
      return res.status(400).json({ 
        error: "Cannot delete section with children. Please delete or move child items first." 
      });
    }

    const [deleted] = await db
      .delete(menuItems)
      .where(eq(menuItems.id, id))
      .returning();

    if (!deleted) {
      return res.status(404).json({ error: "Menu item not found" });
    }

    res.json(deleted);
  } catch (error) {
    console.error("Error deleting menu item:", error);
    res.status(500).json({ error: "Failed to delete menu item" });
  }
});

// POST reorder menu items (admin only, for drag & drop)
router.post("/reorder", requireAdmin, async (req, res) => {
  try {
    const updates: Array<{ id: number; parentId: number | null; order: number }> = req.body;

    // Update all items in a transaction
    await db.transaction(async (tx) => {
      for (const update of updates) {
        await tx
          .update(menuItems)
          .set({ 
            parentId: update.parentId, 
            order: update.order,
            updatedAt: new Date()
          })
          .where(eq(menuItems.id, update.id));
      }
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Error reordering menu items:", error);
    res.status(500).json({ error: "Failed to reorder menu items" });
  }
});

export default router;

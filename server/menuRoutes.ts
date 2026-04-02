import { Router } from "express";
import { db } from "./db";
import { menuItems, userMenuOverrides, insertMenuItemSchema, insertUserMenuOverrideSchema, type MenuItem } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireAdmin } from "./auth";

const router = Router();

// GET all menu items with hierarchy (filtered by user role + user-specific overrides)
router.get("/", requireAuth, async (req, res) => {
  try {
    const items = await db
      .select()
      .from(menuItems)
      .orderBy(menuItems.order);

    const userRole = req.session?.userRole || 'client';
    const userId = req.session?.userId;

    // Get user-specific hidden items
    const hiddenOverrides = userId
      ? await db.select().from(userMenuOverrides).where(
          and(eq(userMenuOverrides.userId, userId), eq(userMenuOverrides.isHidden, true))
        )
      : [];
    const hiddenItemIds = new Set(hiddenOverrides.map(o => o.menuItemId));

    // Filter items by role, visibility, and user overrides
    const filteredItems = items.filter(item =>
      item.isVisible &&
      (item.roleScope as string[]).includes(userRole) &&
      !hiddenItemIds.has(item.id)
    );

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
          rootItems.push(itemWithChildren!);
        }
      } else {
        rootItems.push(itemWithChildren!);
      }
    });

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

// GET user menu overrides for a specific user (admin only)
router.get("/user-overrides/:userId", requireAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const overrides = await db
      .select()
      .from(userMenuOverrides)
      .where(eq(userMenuOverrides.userId, userId));
    res.json(overrides);
  } catch (error) {
    console.error("Error fetching user menu overrides:", error);
    res.status(500).json({ error: "Failed to fetch overrides" });
  }
});

// POST set override for a user (admin only) — upsert
router.post("/user-overrides", requireAdmin, async (req, res) => {
  try {
    const { userId, menuItemId, isHidden } = req.body;
    if (!userId || !menuItemId) {
      return res.status(400).json({ error: "userId and menuItemId are required" });
    }

    // Check if override already exists
    const existing = await db
      .select()
      .from(userMenuOverrides)
      .where(and(eq(userMenuOverrides.userId, userId), eq(userMenuOverrides.menuItemId, menuItemId)));

    if (existing.length > 0) {
      // Update
      const [updated] = await db
        .update(userMenuOverrides)
        .set({ isHidden: isHidden ?? true })
        .where(and(eq(userMenuOverrides.userId, userId), eq(userMenuOverrides.menuItemId, menuItemId)))
        .returning();
      return res.json(updated);
    }

    // Insert
    const [created] = await db
      .insert(userMenuOverrides)
      .values({ userId, menuItemId, isHidden: isHidden ?? true })
      .returning();
    res.json(created);
  } catch (error) {
    console.error("Error setting user menu override:", error);
    res.status(500).json({ error: "Failed to set override" });
  }
});

// DELETE override for a user (make item visible again) (admin only)
router.delete("/user-overrides/:userId/:menuItemId", requireAdmin, async (req, res) => {
  try {
    const userId = req.params.userId;
    const menuItemId = parseInt(req.params.menuItemId);
    await db
      .delete(userMenuOverrides)
      .where(and(eq(userMenuOverrides.userId, userId), eq(userMenuOverrides.menuItemId, menuItemId)));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting user menu override:", error);
    res.status(500).json({ error: "Failed to delete override" });
  }
});

// POST bulk save overrides for a user (admin only) — replace all overrides for a user
router.post("/user-overrides/:userId/bulk", requireAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { hiddenItemIds }: { hiddenItemIds: number[] } = req.body;

    await db.transaction(async (tx) => {
      // Delete all existing overrides for this user
      await tx.delete(userMenuOverrides).where(eq(userMenuOverrides.userId, userId));
      // Insert new overrides
      if (hiddenItemIds.length > 0) {
        await tx.insert(userMenuOverrides).values(
          hiddenItemIds.map(menuItemId => ({ userId, menuItemId, isHidden: true }))
        );
      }
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Error bulk saving user menu overrides:", error);
    res.status(500).json({ error: "Failed to save overrides" });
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
        roleScope: data.roleScope as any,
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
      updateData.roleScope = data.roleScope as any;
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

// POST reorder menu items (admin only)
router.post("/reorder", requireAdmin, async (req, res) => {
  try {
    const updates: Array<{ id: number; parentId: number | null; order: number }> = req.body;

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

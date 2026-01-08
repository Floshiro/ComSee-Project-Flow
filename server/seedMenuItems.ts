import { db } from "./db";
import { menuItems } from "@shared/schema";
import { eq, and } from "drizzle-orm";

const essentialMenuItems = [
  {
    type: "section" as const,
    label: "Administration",
    path: "",
    icon: "Users",
    order: 6,
    parentId: null,
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link" as const,
    label: "Intégrations Email",
    path: "/email-integrations",
    icon: "Mail",
    order: 20,
    parentLabel: "Administration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link" as const,
    label: "Emails SAV",
    path: "/admin/sav-emails",
    icon: "MailCheck",
    order: 21,
    parentLabel: "Administration",
    isVisible: true,
    roleScope: ["admin"]
  }
];

export async function seedMenuItems(): Promise<void> {
  console.log("[MenuSeed] Checking essential menu items...");
  
  try {
    for (const item of essentialMenuItems) {
      if (item.type === "section") {
        const existing = await db
          .select()
          .from(menuItems)
          .where(and(
            eq(menuItems.type, "section"),
            eq(menuItems.label, item.label)
          ))
          .limit(1);
        
        if (existing.length === 0) {
          console.log(`[MenuSeed] Creating section: ${item.label}`);
          await db.insert(menuItems).values({
            type: item.type,
            label: item.label,
            path: item.path,
            icon: item.icon,
            order: item.order,
            parentId: null,
            isVisible: item.isVisible,
            roleScope: item.roleScope
          });
        }
      } else if (item.type === "link" && "parentLabel" in item) {
        const existingByPath = await db
          .select()
          .from(menuItems)
          .where(eq(menuItems.path, item.path))
          .limit(1);
        
        if (existingByPath.length === 0) {
          const parent = await db
            .select()
            .from(menuItems)
            .where(and(
              eq(menuItems.type, "section"),
              eq(menuItems.label, item.parentLabel as string)
            ))
            .limit(1);
          
          if (parent.length > 0) {
            console.log(`[MenuSeed] Creating link: ${item.label} under ${item.parentLabel}`);
            await db.insert(menuItems).values({
              type: item.type,
              label: item.label,
              path: item.path,
              icon: item.icon,
              order: item.order,
              parentId: parent[0].id,
              isVisible: item.isVisible,
              roleScope: item.roleScope
            });
          } else {
            console.log(`[MenuSeed] Warning: Parent section '${item.parentLabel}' not found for ${item.label}`);
          }
        }
      }
    }
    
    console.log("[MenuSeed] Essential menu items check complete");
  } catch (error) {
    console.error("[MenuSeed] Error seeding menu items:", error);
  }
}

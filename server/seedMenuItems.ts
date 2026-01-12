import { db } from "./db";
import { menuItems } from "@shared/schema";
import { eq, and, isNull } from "drizzle-orm";

interface MenuItemSeed {
  type: "section" | "link";
  label: string;
  path: string;
  icon: string;
  order: number;
  parentLabel?: string;
  isVisible: boolean;
  roleScope: string[];
}

const essentialMenuItems: MenuItemSeed[] = [
  // Sections principales
  {
    type: "section",
    label: "Accès Rapide",
    path: "",
    icon: "LayoutDashboard",
    order: 1,
    isVisible: true,
    roleScope: ["admin", "collaborator", "client"]
  },
  {
    type: "section",
    label: "Marketing Digital",
    path: "",
    icon: "Target",
    order: 2,
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "section",
    label: "Clients",
    path: "",
    icon: "Users",
    order: 3,
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "section",
    label: "Configuration",
    path: "",
    icon: "Settings",
    order: 4,
    isVisible: true,
    roleScope: ["admin"]
  },
  // Liens Accès Rapide
  {
    type: "link",
    label: "Tableau de Bord",
    path: "/",
    icon: "Home",
    order: 1,
    parentLabel: "Accès Rapide",
    isVisible: true,
    roleScope: ["admin", "collaborator", "client"]
  },
  {
    type: "link",
    label: "Mes Tâches",
    path: "/tasks",
    icon: "CheckSquare",
    order: 2,
    parentLabel: "Accès Rapide",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Calendrier",
    path: "/calendar",
    icon: "Calendar",
    order: 3,
    parentLabel: "Accès Rapide",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "SAV",
    path: "/projects/2",
    icon: "Headphones",
    order: 4,
    parentLabel: "Accès Rapide",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  // Liens Marketing Digital
  {
    type: "link",
    label: "Stratégie de mots clés",
    path: "/strategie-mots-cles",
    icon: "FileText",
    order: 1,
    parentLabel: "Marketing Digital",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Audit de contenu",
    path: "/audit-seo",
    icon: "Sliders",
    order: 2,
    parentLabel: "Marketing Digital",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Wireframe",
    path: "/wireframe",
    icon: "LayoutList",
    order: 3,
    parentLabel: "Marketing Digital",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Workflow contenu",
    path: "/content-workflow",
    icon: "Menu",
    order: 4,
    parentLabel: "Marketing Digital",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Contenu SEO",
    path: "/seo-content",
    icon: "Lightbulb",
    order: 5,
    parentLabel: "Marketing Digital",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Suivi Google Ads",
    path: "/google-ads-tracking",
    icon: "Settings",
    order: 6,
    parentLabel: "Marketing Digital",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Suivi Social Ads",
    path: "/suivi-social-ads",
    icon: "Lightbulb",
    order: 7,
    parentLabel: "Marketing Digital",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Publication Manager",
    path: "/publication-manager",
    icon: "FileText",
    order: 8,
    parentLabel: "Marketing Digital",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  // Liens Clients
  {
    type: "link",
    label: "Liste des clients",
    path: "/clients",
    icon: "Building2",
    order: 1,
    parentLabel: "Clients",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Documents projets client",
    path: "/client-lifecycle",
    icon: "FileText",
    order: 2,
    parentLabel: "Clients",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Produits",
    path: "/products",
    icon: "Package",
    order: 3,
    parentLabel: "Clients",
    isVisible: true,
    roleScope: ["admin", "collaborator"]
  },
  {
    type: "link",
    label: "Coffre-fort Sécurisé",
    path: "/secure-vault",
    icon: "Lock",
    order: 4,
    parentLabel: "Clients",
    isVisible: true,
    roleScope: ["admin"]
  },
  // Liens Configuration
  {
    type: "link",
    label: "Équipe",
    path: "/team",
    icon: "Users",
    order: 1,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Dashboard Admin",
    path: "/admin",
    icon: "Shield",
    order: 2,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Modèles de Projets",
    path: "/project-templates",
    icon: "FolderOpen",
    order: 3,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Gestion des Statuts",
    path: "/status-manager",
    icon: "Settings",
    order: 4,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Intégrations Email",
    path: "/email-integrations",
    icon: "Mail",
    order: 5,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Emails SAV",
    path: "/admin/sav-emails",
    icon: "MailCheck",
    order: 6,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Administration Webhooks",
    path: "/webhook-administration",
    icon: "Webhook",
    order: 7,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Automatisations",
    path: "/automation",
    icon: "Zap",
    order: 8,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Gestion du Menu",
    path: "/menu-administration",
    icon: "Menu",
    order: 9,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Prompts ChatGPT",
    path: "/admin/ai-prompts",
    icon: "MessageSquare",
    order: 10,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Config. Découverte",
    path: "/discovery-fields-admin",
    icon: "Sliders",
    order: 11,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  },
  {
    type: "link",
    label: "Config. Onboarding",
    path: "/onboarding-tabs-admin",
    icon: "Sliders",
    order: 12,
    parentLabel: "Configuration",
    isVisible: true,
    roleScope: ["admin"]
  }
];

const deprecatedSections = ["SEO", "SEA", "CM", "Administration", "Gestion Client"];

export async function seedMenuItems(): Promise<void> {
  console.log("[MenuSeed] Checking and migrating menu items...");
  
  try {
    // Step 1: Create or update sections
    const sectionMap = new Map<string, number>();
    
    for (const item of essentialMenuItems.filter(i => i.type === "section")) {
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
        const [created] = await db.insert(menuItems).values({
          type: item.type,
          label: item.label,
          path: item.path,
          icon: item.icon,
          order: item.order,
          parentId: null,
          isVisible: item.isVisible,
          roleScope: item.roleScope
        }).returning();
        sectionMap.set(item.label, created.id);
      } else {
        // Update existing section with new values
        await db.update(menuItems)
          .set({
            icon: item.icon,
            order: item.order,
            isVisible: item.isVisible,
            roleScope: item.roleScope
          })
          .where(eq(menuItems.id, existing[0].id));
        sectionMap.set(item.label, existing[0].id);
      }
    }

    // Step 2: Handle legacy section migrations
    // Rename "Administration" to "Configuration" if it exists
    const adminSection = await db
      .select()
      .from(menuItems)
      .where(and(
        eq(menuItems.type, "section"),
        eq(menuItems.label, "Administration")
      ))
      .limit(1);
    
    if (adminSection.length > 0) {
      console.log("[MenuSeed] Migrating 'Administration' to 'Configuration'");
      await db.update(menuItems)
        .set({ label: "Configuration", icon: "Settings", order: 4 })
        .where(eq(menuItems.id, adminSection[0].id));
      sectionMap.set("Configuration", adminSection[0].id);
    }

    // Rename "Gestion Client" to "Clients" if it exists
    const gestionClientSection = await db
      .select()
      .from(menuItems)
      .where(and(
        eq(menuItems.type, "section"),
        eq(menuItems.label, "Gestion Client")
      ))
      .limit(1);
    
    if (gestionClientSection.length > 0) {
      console.log("[MenuSeed] Migrating 'Gestion Client' to 'Clients'");
      await db.update(menuItems)
        .set({ label: "Clients", icon: "Users", order: 3 })
        .where(eq(menuItems.id, gestionClientSection[0].id));
      sectionMap.set("Clients", gestionClientSection[0].id);
    }

    // Step 3: Create or update links
    for (const item of essentialMenuItems.filter(i => i.type === "link" && i.parentLabel)) {
      const parentId = sectionMap.get(item.parentLabel!);
      
      if (!parentId) {
        // Try to find parent in database
        const parentInDb = await db
          .select()
          .from(menuItems)
          .where(and(
            eq(menuItems.type, "section"),
            eq(menuItems.label, item.parentLabel!)
          ))
          .limit(1);
        
        if (parentInDb.length === 0) {
          console.log(`[MenuSeed] Warning: Parent section '${item.parentLabel}' not found for ${item.label}`);
          continue;
        }
        sectionMap.set(item.parentLabel!, parentInDb[0].id);
      }
      
      const resolvedParentId = sectionMap.get(item.parentLabel!);
      
      const existingByPath = await db
        .select()
        .from(menuItems)
        .where(eq(menuItems.path, item.path))
        .limit(1);
      
      if (existingByPath.length === 0) {
        console.log(`[MenuSeed] Creating link: ${item.label} under ${item.parentLabel}`);
        await db.insert(menuItems).values({
          type: item.type,
          label: item.label,
          path: item.path,
          icon: item.icon,
          order: item.order,
          parentId: resolvedParentId,
          isVisible: item.isVisible,
          roleScope: item.roleScope
        });
      } else {
        // Update existing link with correct parent and order
        await db.update(menuItems)
          .set({
            label: item.label,
            icon: item.icon,
            order: item.order,
            parentId: resolvedParentId,
            isVisible: item.isVisible,
            roleScope: item.roleScope
          })
          .where(eq(menuItems.id, existingByPath[0].id));
      }
    }

    // Step 4: Delete deprecated empty sections
    for (const sectionLabel of deprecatedSections) {
      const deprecatedSection = await db
        .select()
        .from(menuItems)
        .where(and(
          eq(menuItems.type, "section"),
          eq(menuItems.label, sectionLabel)
        ))
        .limit(1);
      
      if (deprecatedSection.length > 0) {
        // Check if section has children
        const children = await db
          .select()
          .from(menuItems)
          .where(eq(menuItems.parentId, deprecatedSection[0].id))
          .limit(1);
        
        if (children.length === 0) {
          console.log(`[MenuSeed] Deleting empty deprecated section: ${sectionLabel}`);
          await db.delete(menuItems).where(eq(menuItems.id, deprecatedSection[0].id));
        }
      }
    }

    // Step 5: Verification
    const allSections = await db
      .select()
      .from(menuItems)
      .where(and(
        eq(menuItems.type, "section"),
        isNull(menuItems.parentId)
      ));
    
    console.log(`[MenuSeed] Final structure: ${allSections.length} root sections`);
    for (const section of allSections) {
      const children = await db
        .select()
        .from(menuItems)
        .where(eq(menuItems.parentId, section.id));
      console.log(`[MenuSeed]   - ${section.label}: ${children.length} items`);
    }
    
    console.log("[MenuSeed] Menu migration complete");
  } catch (error) {
    console.error("[MenuSeed] Error seeding menu items:", error);
  }
}

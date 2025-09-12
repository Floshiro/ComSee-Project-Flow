import { db } from "./db";
import * as schema from "@shared/schema";
import { eq } from "drizzle-orm";

async function initDiscoveryTabs() {
  const defaultTabs = [
    { 
      key: "context", 
      label: "Contexte & Objectifs",
      displayOrder: 1,
      isActive: true
    },
    {
      key: "targets",
      label: "Cibles & Personas",
      displayOrder: 2,
      isActive: true
    },
    {
      key: "products",
      label: "Offre & Produits/Services",
      displayOrder: 3,
      isActive: true
    },
    {
      key: "branding",
      label: "Communication & Branding",
      displayOrder: 4,
      isActive: true
    },
    {
      key: "digital",
      label: "Site Web / Outils digitaux",
      displayOrder: 5,
      isActive: true
    },
    {
      key: "marketing",
      label: "Marketing & Acquisition",
      displayOrder: 6,
      isActive: true
    },
    {
      key: "organization",
      label: "Organisation & Process",
      displayOrder: 7,
      isActive: true
    },
    {
      key: "constraints",
      label: "Contraintes & Risques",
      displayOrder: 8,
      isActive: true
    },
    {
      key: "deliverables",
      label: "Livrables & Suivi",
      displayOrder: 9,
      isActive: true
    },
    {
      key: "validation",
      label: "Validation finale",
      displayOrder: 10,
      isActive: true
    }
  ];

  console.log("Initializing discovery tabs...");
  
  for (const tab of defaultTabs) {
    try {
      // Check if tab already exists
      const existing = await db
        .select()
        .from(schema.discoveryTabs)
        .where(eq(schema.discoveryTabs.key, tab.key))
        .limit(1);
      
      if (existing.length === 0) {
        await db.insert(schema.discoveryTabs).values(tab);
        console.log(`Created tab: ${tab.label}`);
      } else {
        console.log(`Tab already exists: ${tab.label}`);
      }
    } catch (error) {
      console.error(`Error creating tab ${tab.label}:`, error);
    }
  }
  
  console.log("Discovery tabs initialization complete!");
}

// Only run if executed directly
if (require.main === module) {
  initDiscoveryTabs()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("Error initializing discovery tabs:", error);
      process.exit(1);
    });
}
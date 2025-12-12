import { db } from "./db";
import { sql } from "drizzle-orm";
import * as schema from "@shared/schema";

// Données d'initialisation des champs de découverte client
const initialFields = [
  // Onglet 1: Contexte & Objectifs
  { fieldKey: "companyPresentation", label: "Présentation de l'entreprise", type: "textarea", tabSection: "context", displayOrder: 1, placeholder: "Décrivez votre activité, taille, historique, valeurs...", required: true },
  { fieldKey: "businessObjectives", label: "Objectifs commerciaux", type: "textarea", tabSection: "context", displayOrder: 2, placeholder: "CA visé, notoriété, génération de leads...", required: true },
  { fieldKey: "currentProblem", label: "Problématique actuelle", type: "textarea", tabSection: "context", displayOrder: 3, placeholder: "Qu'est-ce qui bloque ou limite votre croissance ?", required: false },
  { fieldKey: "longTermVision", label: "Vision à long terme", type: "textarea", tabSection: "context", displayOrder: 4, placeholder: "Où voulez-vous être dans 1, 3, 5 ans ?", required: false },
  { fieldKey: "budgetRange", label: "Budget envisagé", type: "select", tabSection: "context", displayOrder: 5, options: JSON.stringify(["< 5 000€", "5 000€ - 10 000€", "10 000€ - 25 000€", "25 000€ - 50 000€", "> 50 000€"]), required: true },
  { fieldKey: "timelineExpected", label: "Délais souhaités", type: "text", tabSection: "context", displayOrder: 6, placeholder: "Ex: Lancement en septembre 2025", required: false },
  
  // Onglet 2: Cible & Personas
  { fieldKey: "mainTargets", label: "Cibles principales", type: "textarea", tabSection: "target", displayOrder: 1, placeholder: "B2B/B2C, profils types, âges, localisations...", required: true },
  { fieldKey: "prioritySegments", label: "Segments prioritaires", type: "textarea", tabSection: "target", displayOrder: 2, placeholder: "Clients les plus rentables, prospects stratégiques...", required: false },
  { fieldKey: "clientPainPoints", label: "Points de douleur clients", type: "textarea", tabSection: "target", displayOrder: 3, placeholder: "Ce qui empêche vos clients d'avancer ou de choisir vos services", required: true },
  { fieldKey: "buyingMotivations", label: "Motivations d'achat", type: "textarea", tabSection: "target", displayOrder: 4, placeholder: "Prix, qualité, rapidité, SAV, image...", required: false },
  { fieldKey: "customerJourney", label: "Parcours client", type: "textarea", tabSection: "target", displayOrder: 5, placeholder: "Comment vos clients achètent/interagissent avec vous ?", required: false },
  { fieldKey: "mainProductsServices", label: "Produits/Services principaux", type: "textarea", tabSection: "target", displayOrder: 6, placeholder: "Votre offre principale", required: true },
  { fieldKey: "uniqueDifferentiators", label: "Différenciateurs uniques", type: "textarea", tabSection: "target", displayOrder: 7, placeholder: "Qu'est-ce qui vous rend unique ?", required: true },
  { fieldKey: "identifiedCompetitors", label: "Concurrents identifiés", type: "textarea", tabSection: "target", displayOrder: 8, placeholder: "Concurrents directs et indirects", required: false },
  
  // Onglet 3: Communication & Branding  
  { fieldKey: "existingBrandingAssets", label: "Éléments de marque existants", type: "textarea", tabSection: "branding", displayOrder: 1, placeholder: "Logo, charte graphique, couleurs...", required: false },
  { fieldKey: "communicationTone", label: "Ton de communication", type: "select", tabSection: "branding", displayOrder: 2, options: JSON.stringify(["Sérieux/Professionnel", "Fun/Décontracté", "Premium/Luxe", "Institutionnel", "Moderne/Innovant"]), required: true },
  { fieldKey: "visualUniverse", label: "Univers visuel souhaité", type: "textarea", tabSection: "branding", displayOrder: 3, placeholder: "Références visuelles, sites aimés, style graphique...", required: false },
  { fieldKey: "existingContent", label: "Contenus existants", type: "textarea", tabSection: "branding", displayOrder: 4, placeholder: "Textes, photos, vidéos, plaquettes...", required: false },
  { fieldKey: "socialProof", label: "Preuves sociales", type: "textarea", tabSection: "branding", displayOrder: 5, placeholder: "Avis clients, témoignages, références...", required: false },
  
  // Onglet 4: Outils Digitaux
  { fieldKey: "currentWebsite", label: "Site web actuel", type: "url", tabSection: "digital", displayOrder: 1, placeholder: "https://www.example.com", required: false },
  { fieldKey: "websiteLikes", label: "Ce qui vous plaît", type: "textarea", tabSection: "digital", displayOrder: 2, placeholder: "Points positifs du site actuel", required: false },
  { fieldKey: "websiteDislikes", label: "Ce qui ne vous plaît pas", type: "textarea", tabSection: "digital", displayOrder: 3, placeholder: "Points à améliorer", required: false },
  { fieldKey: "requiredFeatures", label: "Fonctionnalités essentielles", type: "textarea", tabSection: "digital", displayOrder: 4, placeholder: "Réservation, e-commerce, espace client...", required: true },
  { fieldKey: "niceToHaveFeatures", label: "Fonctionnalités souhaitées", type: "textarea", tabSection: "digital", displayOrder: 5, placeholder: "Chat, newsletter, multi-langues...", required: false },
  { fieldKey: "socialMediaPresence", label: "Présence réseaux sociaux", type: "textarea", tabSection: "digital", displayOrder: 6, placeholder: "Facebook, Instagram, LinkedIn...", required: false },
  { fieldKey: "marketingTools", label: "Outils marketing utilisés", type: "textarea", tabSection: "digital", displayOrder: 7, placeholder: "CRM, emailing, analytics...", required: false },
  { fieldKey: "trafficObjectives", label: "Objectifs de trafic", type: "textarea", tabSection: "digital", displayOrder: 8, placeholder: "Visiteurs/mois, conversions attendues...", required: false },
  { fieldKey: "seoStrategy", label: "Stratégie SEO", type: "textarea", tabSection: "digital", displayOrder: 9, placeholder: "Mots-clés ciblés, zones géographiques...", required: false },
  { fieldKey: "technicalRequirements", label: "Contraintes techniques", type: "textarea", tabSection: "digital", displayOrder: 10, placeholder: "Intégrations, API, compatibilités...", required: false },
  
  // Onglet 5: Validation
  { fieldKey: "decisionMaker", label: "Décideur final", type: "text", tabSection: "validation", displayOrder: 1, placeholder: "Nom et fonction", required: true },
  { fieldKey: "validationProcess", label: "Processus de validation", type: "textarea", tabSection: "validation", displayOrder: 2, placeholder: "Étapes de validation interne", required: false },
  { fieldKey: "projectTeam", label: "Équipe projet", type: "textarea", tabSection: "validation", displayOrder: 3, placeholder: "Personnes impliquées et leurs rôles", required: false },
  { fieldKey: "internalResources", label: "Ressources internes", type: "textarea", tabSection: "validation", displayOrder: 4, placeholder: "Qui peut fournir quoi (contenus, validation...)", required: false },
  { fieldKey: "expectedDeliverables", label: "Livrables attendus", type: "textarea", tabSection: "validation", displayOrder: 5, placeholder: "Site, formation, documentation...", required: true },
  { fieldKey: "successIndicators", label: "Indicateurs de succès", type: "textarea", tabSection: "validation", displayOrder: 6, placeholder: "KPIs: trafic, conversions, CA...", required: true },
  { fieldKey: "postProjectMaintenance", label: "Maintenance post-projet", type: "textarea", tabSection: "validation", displayOrder: 7, placeholder: "Qui fait quoi après la livraison", required: false },
  { fieldKey: "futureEvolution", label: "Évolutions futures", type: "textarea", tabSection: "validation", displayOrder: 8, placeholder: "Nouvelles fonctionnalités envisagées", required: false },
  { fieldKey: "signedAgreement", label: "Accord client validé", type: "checkbox", tabSection: "validation", displayOrder: 9, placeholder: "", required: false },
];

async function initializeDB() {
  try {
    console.log("Création de la table discovery_field_configs si elle n'existe pas...");
    
    // Créer la table si elle n'existe pas
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS discovery_field_configs (
        id SERIAL PRIMARY KEY,
        field_key VARCHAR(255) NOT NULL UNIQUE,
        label VARCHAR(255) NOT NULL,
        type VARCHAR(50) NOT NULL,
        tab_section VARCHAR(50) NOT NULL,
        required BOOLEAN DEFAULT false,
        placeholder TEXT,
        options TEXT,
        display_order INTEGER DEFAULT 0,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    console.log("Table créée ou déjà existante.");
    
    // Vérifier si des champs existent déjà
    const existingFields = await db.select().from(schema.discoveryFieldConfigs);
    
    if (existingFields.length > 0) {
      console.log(`${existingFields.length} champs déjà présents, pas d'initialisation nécessaire.`);
      return;
    }
    
    console.log("Insertion des champs d'initialisation...");
    
    // Insérer tous les champs d'initialisation
    for (const field of initialFields) {
      try {
        await db.insert(schema.discoveryFieldConfigs).values({
          ...field,
          isActive: true,
        });
        console.log(`✓ Champ ajouté: ${field.label}`);
      } catch (error) {
        console.log(`⚠ Champ déjà existant ou erreur: ${field.label}`);
      }
    }
    
    console.log(`\n✅ ${initialFields.length} champs de découverte client initialisés avec succès !`);
    process.exit(0);
  } catch (error) {
    console.error("❌ Erreur lors de l'initialisation:", error);
    process.exit(1);
  }
}

// Exécuter l'initialisation
initializeDB();
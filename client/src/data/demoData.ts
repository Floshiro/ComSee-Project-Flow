import type { Client, Project, User } from "@shared/schema";

// Données démo centralisées pour assurer la cohérence
export const demoClients: Client[] = [
  {
    id: 1,
    name: "Jean Dupont",
    email: "jean.dupont@exemple.com",
    phone: "+33 6 12 34 56 78",
    company: "TechCorp",
    address: "123 rue de la Paix, 75001 Paris",
    status: "active",
    notes: "Client premium depuis 2 ans",
    ownerId: "demo-user",
    createdAt: new Date("2024-01-15"),
    updatedAt: new Date("2024-02-10"),
  },
  {
    id: 2,
    name: "Marie Martin",
    email: "marie.martin@startup.com",
    phone: "+33 1 23 45 67 89",
    company: "StartupInc",
    address: "45 avenue des Champs-Élysées, 75008 Paris",
    status: "active",
    notes: "Nouveau client très prometteur",
    ownerId: "demo-user",
    createdAt: new Date("2024-02-01"),
    updatedAt: new Date("2024-02-05"),
  },
  {
    id: 3,
    name: "Pierre Durand",
    email: "pierre.durand@consulting.fr",
    phone: "+33 6 98 76 54 32",
    company: "ConsultingPro",
    address: "78 boulevard Saint-Germain, 75005 Paris",
    status: "inactive",
    notes: "Contrat terminé le mois dernier",
    ownerId: "demo-user",
    createdAt: new Date("2023-12-01"),
    updatedAt: new Date("2024-01-30"),
  }
];

export const demoProjects: Project[] = [
  {
    id: 1,
    name: "Site Web E-commerce",
    description: "Développement d'une plateforme de vente en ligne moderne",
    status: "active",
    color: "#3B82F6",
    ownerId: "demo-user",
    createdAt: new Date("2024-01-15"),
    updatedAt: new Date("2024-01-20"),
  },
  {
    id: 2,
    name: "Application Mobile",
    description: "App mobile pour la gestion des tâches",
    status: "active",
    color: "#10B981",
    ownerId: "demo-user",
    createdAt: new Date("2024-02-01"),
    updatedAt: new Date("2024-02-05"),
  },
  {
    id: 3,
    name: "Refonte Design",
    description: "Modernisation de l'interface utilisateur",
    status: "completed",
    color: "#22C55E",
    ownerId: "demo-user",
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-30"),
  }
];

export const demoUsers: User[] = [
  {
    id: "1",
    email: "marie@exemple.com",
    firstName: "Marie",
    lastName: "Dupont",
    profileImageUrl: null,
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "2",
    email: "pierre@exemple.com",
    firstName: "Pierre",
    lastName: "Martin",
    profileImageUrl: null,
    role: "collaborator",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export const demoDemoUser: User = {
  id: "demo-user",
  firstName: "Utilisateur",
  lastName: "Demo",
  email: "demo@exemple.com",
  profileImageUrl: null,
  role: "admin",
  createdAt: new Date(),
  updatedAt: new Date(),
};
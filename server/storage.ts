import {
  users,
  projects,
  tasks,
  comments,
  files,
  labels,
  taskLabels,
  activities,
  clients,
  products,
  clientProducts,
  emailIntegration,
  spaces,
  lists,
  teamInvitations,
  userProjectPermissions,
  userSpacePermissions,
  customStatuses,
  projectTemplates,
  templateTasks,
  type User,
  type UpsertUser,
  type Project,
  type InsertProject,
  type Task,
  type InsertTask,
  type Comment,
  type InsertComment,
  type File,
  type InsertFile,
  type Label,
  type InsertLabel,
  type Activity,
  type InsertActivity,
  type Client,
  type InsertClient,
  type Product,
  type InsertProduct,
  type ClientProduct,
  type InsertClientProduct,
  type TaskWithDetails,
  type ProjectWithTasks,
  type ActivityWithUser,
  type ClientWithProducts,
  type ProductWithClients,
  type EmailIntegration,
  type InsertEmailIntegration,
  type SpaceWithProjects,
  type ListWithTasks,
  type Space,
  type InsertSpace,
  type List,
  type InsertList,
  type ProjectWithClient,
  type ClientWithProjects,
  type TeamInvitation,
  type InsertTeamInvitation,
  type UserProjectPermission,
  type InsertUserProjectPermission,
  type UserSpacePermission,
  type InsertUserSpacePermission,
  type CustomStatus,
  type InsertCustomStatus,
  type ProjectTemplate,
  type InsertProjectTemplate,
  type TemplateTask,
  type InsertTemplateTask,
  type TemplateTaskWithSubtasks,
  type ProjectTemplateWithTasks,
} from "@shared/schema";

export interface IStorage {
  // User operations - required for Replit Auth
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, user: Partial<UpsertUser>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  
  // Team invitation operations
  createTeamInvitation(invitation: InsertTeamInvitation): Promise<TeamInvitation>;
  getTeamInvitations(): Promise<TeamInvitation[]>;
  getTeamInvitationByToken(token: string): Promise<TeamInvitation | undefined>;
  updateTeamInvitation(id: number, invitation: Partial<InsertTeamInvitation>): Promise<TeamInvitation>;
  deleteTeamInvitation(id: number): Promise<void>;
  
  // Space operations
  getSpaces(userId: string): Promise<Space[]>;
  getSpace(id: number): Promise<Space | undefined>;
  getSpaceWithProjects(id: number): Promise<SpaceWithProjects | undefined>;
  createSpace(space: InsertSpace): Promise<Space>;
  updateSpace(id: number, space: Partial<InsertSpace>): Promise<Space>;
  deleteSpace(id: number): Promise<void>;
  
  // Project operations
  getProjects(userId: string): Promise<Project[]>;
  getProject(id: number): Promise<Project | undefined>;
  getProjectWithClient(id: number): Promise<ProjectWithClient | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: number, project: Partial<InsertProject>): Promise<Project>;
  deleteProject(id: number): Promise<void>;
  assignProjectToClient(projectId: number, clientId: number): Promise<void>;
  removeProjectFromClient(projectId: number): Promise<void>;
  
  // List operations
  getLists(projectId: number): Promise<List[]>;
  getList(id: number): Promise<List | undefined>;
  getListWithTasks(id: number): Promise<ListWithTasks | undefined>;
  createList(list: InsertList): Promise<List>;
  updateList(id: number, list: Partial<InsertList>): Promise<List>;
  deleteList(id: number): Promise<void>;
  
  // Task operations
  getTasks(projectId: number): Promise<TaskWithDetails[]>;
  getTask(id: number): Promise<TaskWithDetails | undefined>;
  getTasksByClient(clientId: number): Promise<TaskWithDetails[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: number, task: Partial<InsertTask>): Promise<Task>;
  deleteTask(id: number): Promise<void>;
  assignTaskToClient(taskId: number, clientId: number): Promise<void>;
  removeTaskFromClient(taskId: number): Promise<void>;
  
  // Comment operations
  getComments(taskId: number): Promise<Comment[]>;
  createComment(comment: InsertComment): Promise<Comment>;
  deleteComment(id: number): Promise<void>;
  
  // File operations
  getFiles(taskId: number): Promise<File[]>;
  createFile(file: InsertFile): Promise<File>;
  deleteFile(id: number): Promise<void>;
  
  // Label operations
  getLabels(projectId: number): Promise<Label[]>;
  createLabel(label: InsertLabel): Promise<Label>;
  deleteLabel(id: number): Promise<void>;
  addLabelToTask(taskId: number, labelId: number): Promise<void>;
  removeLabelFromTask(taskId: number, labelId: number): Promise<void>;
  
  // Activity operations
  getActivities(projectId: number): Promise<ActivityWithUser[]>;
  createActivity(activity: InsertActivity): Promise<Activity>;
  
  // Client operations
  getClients(userId: string): Promise<Client[]>;
  getClient(id: number): Promise<Client | undefined>;
  getClientWithProducts(id: number): Promise<ClientWithProducts | undefined>;
  getClientWithProjects(id: number): Promise<ClientWithProjects | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: number, client: Partial<InsertClient>): Promise<Client>;
  deleteClient(id: number): Promise<void>;
  
  // Product operations
  getProducts(userId: string): Promise<Product[]>;
  getProduct(id: number): Promise<Product | undefined>;
  getProductWithClients(id: number): Promise<ProductWithClients | undefined>;
  createProduct(product: InsertProduct): Promise<Product>;
  updateProduct(id: number, product: Partial<InsertProduct>): Promise<Product>;
  deleteProduct(id: number): Promise<void>;
  
  // Client-Product operations
  assignProductToClient(clientId: number, productId: number, notes?: string): Promise<void>;
  removeProductFromClient(clientId: number, productId: number): Promise<void>;
  getClientProducts(clientId: number): Promise<Product[]>;
  getProductClients(productId: number): Promise<Client[]>;
  
  // Email integration operations
  createEmailIntegration(email: InsertEmailIntegration): Promise<EmailIntegration>;
  getEmailIntegrations(): Promise<EmailIntegration[]>;
  getEmailIntegrationById(id: number): Promise<EmailIntegration | undefined>;
  updateEmailIntegration(id: number, data: Partial<InsertEmailIntegration>): Promise<EmailIntegration>;
  markEmailAsProcessed(id: number, taskId: number): Promise<void>;
  findSAVProject(): Promise<Project | undefined>;
  
  // Team management operations
  getTeamMembers(ownerId: string): Promise<User[]>;
  getTeamInvitations(ownerId: string): Promise<TeamInvitation[]>;
  createTeamInvitation(invitation: InsertTeamInvitation): Promise<TeamInvitation>;
  updateTeamInvitation(id: number, data: Partial<InsertTeamInvitation>): Promise<TeamInvitation>;
  deleteTeamInvitation(id: number): Promise<void>;
  getTeamInvitationByToken(token: string): Promise<TeamInvitation | undefined>;
  acceptTeamInvitation(token: string, userId: string): Promise<void>;
  
  // Permission operations
  getUserProjectPermissions(userId: string): Promise<UserProjectPermission[]>;
  getUserSpacePermissions(userId: string): Promise<UserSpacePermission[]>;
  updateUserProjectPermissions(userId: string, permissions: number[]): Promise<void>;
  updateUserSpacePermissions(userId: string, permissions: number[]): Promise<void>;
  checkProjectPermission(userId: string, projectId: number): Promise<boolean>;
  checkSpacePermission(userId: string, spaceId: number): Promise<boolean>;
  
  // Project template operations
  getProjectTemplates(userId: string): Promise<ProjectTemplate[]>;
  getProjectTemplate(id: number): Promise<ProjectTemplate | undefined>;
  getProjectTemplateWithTasks(id: number): Promise<ProjectTemplateWithTasks | undefined>;
  createProjectTemplate(template: InsertProjectTemplate): Promise<ProjectTemplate>;
  updateProjectTemplate(id: number, template: Partial<InsertProjectTemplate>): Promise<ProjectTemplate>;
  deleteProjectTemplate(id: number): Promise<void>;
  createProjectFromTemplate(templateId: number, projectData: { name: string; spaceId: number; clientId?: number }): Promise<Project>;
  
  // Template task operations
  getTemplateTasks(templateId: number): Promise<TemplateTask[]>;
  createTemplateTask(task: InsertTemplateTask): Promise<TemplateTask>;
  updateTemplateTask(id: number, task: Partial<InsertTemplateTask>): Promise<TemplateTask>;
  deleteTemplateTask(id: number): Promise<void>;
  getTemplateTasksWithSubtasks(templateId: number): Promise<TemplateTaskWithSubtasks[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User> = new Map();
  private projects: Map<number, Project> = new Map();
  private tasks: Map<number, Task> = new Map();
  private comments: Map<number, Comment> = new Map();
  private files: Map<number, File> = new Map();
  private labels: Map<number, Label> = new Map();
  private taskLabels: Map<number, { taskId: number; labelId: number }> = new Map();
  private activities: Map<number, Activity> = new Map();
  private clients: Map<number, Client> = new Map();
  private products: Map<number, Product> = new Map();
  private clientProducts: Map<number, ClientProduct> = new Map();
  private emailIntegrations: Map<number, EmailIntegration> = new Map();
  private teamInvitations: Map<number, TeamInvitation> = new Map();
  private spaces: Map<number, Space> = new Map();
  private lists: Map<number, List> = new Map();
  private projectTemplates: Map<number, ProjectTemplate> = new Map();
  private templateTasks: Map<number, TemplateTask> = new Map();
  
  private currentProjectId = 1;
  private currentTaskId = 1;
  private currentCommentId = 1;
  private currentFileId = 1;
  private currentLabelId = 1;
  private currentTaskLabelId = 1;
  private currentActivityId = 1;
  private currentClientId = 1;
  private currentProductId = 1;
  private currentClientProductId = 1;
  private currentEmailIntegrationId = 1;
  private currentProjectTemplateId = 3; // Start at 3 because we'll add 2 demo templates
  private currentTemplateTaskId = 9; // Start high to avoid conflicts

  constructor() {
    // Initialize with demo data
    this.initializeDemoData();
  }

  private initializeDemoData() {
    console.log('Initializing demo data...');
    // Demo users
    this.users.set("demo-admin", {
      id: "demo-admin",
      username: "admin",
      passwordHash: "$2b$10$dummy.hash.for.demo",
      firstName: "Admin",
      lastName: "Système",
      email: "admin@com-see.com",
      role: "admin",
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.users.set("demo-collaborator", {
      id: "demo-collaborator",
      username: "marie.dupont",
      passwordHash: "$2b$10$dummy.hash.for.demo",
      firstName: "Marie",
      lastName: "Dupont",
      email: "marie.dupont@com-see.com",
      role: "collaborator",
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.users.set("demo-client", {
      id: "demo-client",
      username: "jean.martin",
      passwordHash: "$2b$10$dummy.hash.for.demo",
      firstName: "Jean",
      lastName: "Martin",
      email: "jean.martin@client.com",
      role: "client",
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Demo products
    this.products.set(1, {
      id: 1,
      name: "Site Web Corporate",
      description: "Développement d'un site web professionnel responsive",
      category: "Développement Web",
      status: "active",
      ownerId: "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.products.set(2, {
      id: 2,
      name: "Application Mobile",
      description: "Développement d'une application mobile iOS/Android",
      category: "Développement Mobile",
      status: "active",
      ownerId: "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.products.set(3, {
      id: 3,
      name: "Consulting SEO",
      description: "Optimisation du référencement naturel",
      category: "Marketing Digital",
      status: "active",
      ownerId: "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.currentProductId = 4;

    // Demo clients
    this.clients.set(1, {
      id: 1,
      name: "Govart",
      email: "florian@com-see.com",
      phone: "+33 1 23 45 67 89",
      company: "Mondia Déménagement",
      address: "123 Rue de la Paix, 75001 Paris",
      status: "active",
      notes: "Client principal - projets web",
      ownerId: "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.clients.set(2, {
      id: 2,
      name: "Beta Solutions",
      email: "hello@beta-solutions.fr",
      phone: "+33 9 87 65 43 21",
      company: "Beta Solutions SARL",
      address: "456 Avenue des Champs, 69000 Lyon",
      status: "active",
      notes: "Spécialisé en logiciels métier",
      ownerId: "demo-admin",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.clients.set(3, {
      id: 3,
      name: "Gamma Tech",
      email: "info@gamma-tech.com",
      phone: "+33 4 11 22 33 44",
      company: "Gamma Tech SAS",
      address: "789 Boulevard du Commerce, 13000 Marseille",
      status: "active",
      notes: "Startup technologique",
      ownerId: "demo-admin",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.currentClientId = 4;

    // Demo spaces
    this.spaces.set(1, {
      id: 1,
      name: "Espace principal",
      description: "L'espace par défaut pour vos projets",
      color: "#3B82F6",
      ownerId: "demo-admin",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.currentSpaceId = 2;

    // Demo project templates
    this.projectTemplates.set(1, {
      id: 1,
      name: "Création Site Web",
      description: "Modèle complet pour la création d'un site web professionnel responsive",
      color: "#3B82F6",
      category: "Développement Web",
      ownerId: "demo-user",
      isPublic: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.projectTemplates.set(2, {
      id: 2,
      name: "Refonte Site Web",
      description: "Modèle pour la refonte complète d'un site web existant",
      color: "#F59E0B",
      category: "Design & UX",
      ownerId: "demo-user",
      isPublic: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.projectTemplates.set(3, {
      id: 3,
      name: "Application Mobile",
      description: "Modèle pour le développement d'une application mobile iOS/Android",
      color: "#10B981",
      category: "Développement Mobile",
      ownerId: "demo-user",
      isPublic: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.currentProjectTemplateId = 4;

    // Template tasks for "Création Site Web"
    const websiteCreationTasks = [
      { title: "Analyse des besoins client", description: "Définir les objectifs et fonctionnalités requises", duration: 4, daysFromStart: 0, priority: "high", status: "todo" },
      { title: "Conception de l'architecture", description: "Planifier la structure technique du site", duration: 8, daysFromStart: 1, priority: "high", status: "todo" },
      { title: "Maquettage et wireframes", description: "Créer les maquettes graphiques et wireframes", duration: 12, daysFromStart: 2, priority: "medium", status: "todo" },
      { title: "Développement frontend", description: "Intégration HTML/CSS/JS responsive", duration: 24, daysFromStart: 5, priority: "high", status: "todo" },
      { title: "Développement backend", description: "Mise en place de l'API et base de données", duration: 16, daysFromStart: 7, priority: "high", status: "todo" },
      { title: "Tests et optimisation", description: "Tests fonctionnels et optimisation des performances", duration: 8, daysFromStart: 12, priority: "medium", status: "todo" },
      { title: "Mise en production", description: "Déploiement sur les serveurs de production", duration: 4, daysFromStart: 14, priority: "high", status: "todo" },
      { title: "Formation client", description: "Formation à l'utilisation du site", duration: 2, daysFromStart: 15, priority: "low", status: "todo" }
    ];

    websiteCreationTasks.forEach((task, index) => {
      const taskId = this.currentTemplateTaskId++;
      this.templateTasks.set(taskId, {
        id: taskId,
        templateId: 1,
        title: task.title,
        description: task.description,
        status: "todo",
        priority: task.priority as "low" | "medium" | "high",
        position: index,
        duration: task.duration,
        assigneeRole: "collaborator",
        daysFromStart: task.daysFromStart || 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    // Template tasks for "Refonte Site Web"
    const websiteRedesignTasks = [
      { title: "Audit du site existant", description: "Analyse complète du site actuel et de ses performances", duration: 6, daysFromStart: 0, priority: "high" },
      { title: "Nouvelle stratégie UX/UI", description: "Définir la nouvelle expérience utilisateur", duration: 8, daysFromStart: 1, priority: "high" },
      { title: "Migration des contenus", description: "Récupération et migration des contenus existants", duration: 12, daysFromStart: 3, priority: "medium" },
      { title: "Nouveau design responsive", description: "Création du nouveau design adaptatif", duration: 16, daysFromStart: 4, priority: "high" },
      { title: "Optimisation SEO", description: "Amélioration du référencement naturel", duration: 8, daysFromStart: 8, priority: "medium" },
      { title: "Tests de performance", description: "Tests de vitesse et optimisation", duration: 4, daysFromStart: 10, priority: "medium" },
      { title: "Mise en ligne", description: "Basculement vers le nouveau site", duration: 4, daysFromStart: 12, priority: "high" }
    ];

    websiteRedesignTasks.forEach((task, index) => {
      const taskId = this.currentTemplateTaskId++;
      this.templateTasks.set(taskId, {
        id: taskId,
        templateId: 2,
        title: task.title,
        description: task.description,
        status: "todo",
        priority: task.priority as "low" | "medium" | "high",
        position: index,
        duration: task.duration,
        assigneeRole: "collaborator",
        daysFromStart: task.daysFromStart || 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    // Template tasks for "Application Mobile"
    const mobileAppTasks = [
      { title: "Spécifications fonctionnelles", description: "Définir les fonctionnalités de l'application", duration: 8, daysFromStart: 0, priority: "high" },
      { title: "Design de l'interface", description: "Création des écrans et parcours utilisateur", duration: 16, daysFromStart: 2, priority: "high" },
      { title: "Développement iOS", description: "Développement natif iOS avec Swift", duration: 40, daysFromStart: 5, priority: "high" },
      { title: "Développement Android", description: "Développement natif Android avec Kotlin", duration: 40, daysFromStart: 5, priority: "high" },
      { title: "Tests utilisateurs", description: "Tests avec un groupe d'utilisateurs beta", duration: 8, daysFromStart: 15, priority: "medium" },
      { title: "Publication stores", description: "Soumission sur App Store et Google Play", duration: 4, daysFromStart: 18, priority: "medium" }
    ];

    mobileAppTasks.forEach((task, index) => {
      const taskId = this.currentTemplateTaskId++;
      this.templateTasks.set(taskId, {
        id: taskId,
        templateId: 3,
        title: task.title,
        description: task.description,
        status: "todo",
        priority: task.priority as "low" | "medium" | "high",
        position: index,
        duration: task.duration,
        assigneeRole: "collaborator",
        daysFromStart: task.daysFromStart || 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    console.log('Demo data initialized. Clients count:', this.clients.size, 'Templates count:', this.projectTemplates.size);
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const existingUser = this.users.get(userData.id);
    const user: User = {
      ...userData,
      role: userData.role || "collaborator",
      email: userData.email || null,
      firstName: userData.firstName || null,
      lastName: userData.lastName || null,
      profileImageUrl: userData.profileImageUrl || null,
      createdAt: existingUser?.createdAt || new Date(),
      updatedAt: new Date(),
    };
    this.users.set(userData.id, user);
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async updateUser(id: string, userData: Partial<UpsertUser>): Promise<User> {
    const existingUser = this.users.get(id);
    if (!existingUser) {
      throw new Error(`User with id ${id} not found`);
    }
    
    const updatedUser: User = {
      ...existingUser,
      ...userData,
      updatedAt: new Date(),
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  // Team invitation operations
  async createTeamInvitation(invitation: InsertTeamInvitation): Promise<TeamInvitation> {
    const id = Date.now(); // Simple ID generation
    const token = `inv_${Math.random().toString(36).substring(2, 15)}`;
    
    const teamInvitation: TeamInvitation = {
      id,
      ...invitation,
      status: invitation.status || "pending",
      role: invitation.role || "collaborator",
      token,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    // Store in memory (in real app, this would be in database)
    if (!this.teamInvitations) {
      this.teamInvitations = new Map();
    }
    this.teamInvitations.set(id, teamInvitation);
    return teamInvitation;
  }

  async getTeamInvitations(): Promise<TeamInvitation[]> {
    if (!this.teamInvitations) {
      this.teamInvitations = new Map();
    }
    return Array.from(this.teamInvitations.values());
  }

  async getTeamInvitationByToken(token: string): Promise<TeamInvitation | undefined> {
    if (!this.teamInvitations) {
      this.teamInvitations = new Map();
    }
    return Array.from(this.teamInvitations.values()).find(inv => inv.token === token);
  }

  async updateTeamInvitation(id: number, invitation: Partial<InsertTeamInvitation>): Promise<TeamInvitation> {
    if (!this.teamInvitations) {
      this.teamInvitations = new Map();
    }
    
    const existing = this.teamInvitations.get(id);
    if (!existing) {
      throw new Error(`Team invitation with id ${id} not found`);
    }
    
    const updated: TeamInvitation = {
      ...existing,
      ...invitation,
      updatedAt: new Date(),
    };
    
    this.teamInvitations.set(id, updated);
    return updated;
  }

  async deleteTeamInvitation(id: number): Promise<void> {
    if (!this.teamInvitations) {
      this.teamInvitations = new Map();
    }
    this.teamInvitations.delete(id);
  }

  // Project operations
  async getProjects(userId: string): Promise<Project[]> {
    return Array.from(this.projects.values()).filter(p => p.ownerId === userId);
  }

  async getProject(id: number): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async createProject(projectData: InsertProject): Promise<Project> {
    const project: Project = {
      ...projectData,
      id: this.currentProjectId++,
      description: projectData.description || null,
      color: projectData.color || "#6366F1",
      status: projectData.status || "active",
      clientId: projectData.clientId || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.projects.set(project.id, project);
    return project;
  }

  async updateProject(id: number, projectData: Partial<InsertProject>): Promise<Project> {
    const existing = this.projects.get(id);
    if (!existing) throw new Error("Project not found");
    
    const updated: Project = {
      ...existing,
      ...projectData,
      updatedAt: new Date(),
    };
    this.projects.set(id, updated);
    return updated;
  }

  async deleteProject(id: number): Promise<void> {
    this.projects.delete(id);
    // Also delete related tasks, comments, files, etc.
    Array.from(this.tasks.values())
      .filter(t => t.projectId === id)
      .forEach(t => this.deleteTask(t.id));
  }

  async getProjectWithClient(id: number): Promise<ProjectWithClient | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;

    let client: Client | undefined;
    if (project.clientId) {
      client = this.clients.get(project.clientId);
    }

    return {
      ...project,
      client
    };
  }

  async assignProjectToClient(projectId: number, clientId: number): Promise<void> {
    const project = this.projects.get(projectId);
    if (!project) throw new Error('Projet non trouvé');

    const client = this.clients.get(clientId);
    if (!client) throw new Error('Client non trouvé');

    const updatedProject = {
      ...project,
      clientId,
      updatedAt: new Date()
    };

    this.projects.set(projectId, updatedProject);
  }

  async removeProjectFromClient(projectId: number): Promise<void> {
    const project = this.projects.get(projectId);
    if (!project) throw new Error('Projet non trouvé');

    const updatedProject = {
      ...project,
      clientId: null,
      updatedAt: new Date()
    };

    this.projects.set(projectId, updatedProject);
  }

  // Task operations
  async getTasks(projectId: number): Promise<TaskWithDetails[]> {
    const projectTasks = Array.from(this.tasks.values()).filter(t => t.projectId === projectId);
    
    return Promise.all(projectTasks.map(async (task) => {
      const assignee = task.assigneeId ? await this.getUser(task.assigneeId) : undefined;
      const client = task.clientId ? this.clients.get(task.clientId) : undefined;
      const comments = await this.getComments(task.id);
      const files = await this.getFiles(task.id);
      const labels = await this.getTaskLabels(task.id);
      
      return {
        ...task,
        assignee,
        client,
        comments,
        files,
        labels,
      };
    }));
  }

  async getTask(id: number): Promise<TaskWithDetails | undefined> {
    const task = this.tasks.get(id);
    if (!task) return undefined;
    
    const assignee = task.assigneeId ? await this.getUser(task.assigneeId) : undefined;
    const client = task.clientId ? this.clients.get(task.clientId) : undefined;
    const comments = await this.getComments(task.id);
    const files = await this.getFiles(task.id);
    const labels = await this.getTaskLabels(task.id);
    
    return {
      ...task,
      assignee,
      client,
      comments,
      files,
      labels,
    };
  }

  async createTask(taskData: InsertTask): Promise<Task> {
    const task: Task = {
      ...taskData,
      id: this.currentTaskId++,
      description: taskData.description || null,
      status: taskData.status || "todo",
      priority: taskData.priority || "medium",
      assigneeId: taskData.assigneeId || null,
      clientId: taskData.clientId || null,
      dueDate: taskData.dueDate || null,
      completed: taskData.completed || false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.tasks.set(task.id, task);
    return task;
  }

  async updateTask(id: number, taskData: Partial<InsertTask>): Promise<Task> {
    const existing = this.tasks.get(id);
    if (!existing) throw new Error("Task not found");
    
    const updated: Task = {
      ...existing,
      ...taskData,
      updatedAt: new Date(),
    };
    this.tasks.set(id, updated);
    return updated;
  }

  async deleteTask(id: number): Promise<void> {
    this.tasks.delete(id);
    // Delete related comments and files
    Array.from(this.comments.values())
      .filter(c => c.taskId === id)
      .forEach(c => this.comments.delete(c.id));
    Array.from(this.files.values())
      .filter(f => f.taskId === id)
      .forEach(f => this.files.delete(f.id));
  }

  async getTasksByClient(clientId: number): Promise<TaskWithDetails[]> {
    const clientTasks = Array.from(this.tasks.values()).filter(t => t.clientId === clientId);
    
    return Promise.all(clientTasks.map(async (task) => {
      const assignee = task.assigneeId ? await this.getUser(task.assigneeId) : undefined;
      const client = task.clientId ? this.clients.get(task.clientId) : undefined;
      const comments = await this.getComments(task.id);
      const files = await this.getFiles(task.id);
      const labels = await this.getTaskLabels(task.id);
      
      return {
        ...task,
        assignee,
        client,
        comments,
        files,
        labels,
      };
    }));
  }

  async assignTaskToClient(taskId: number, clientId: number): Promise<void> {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error('Tâche non trouvée');

    const client = this.clients.get(clientId);
    if (!client) throw new Error('Client non trouvé');

    const updatedTask = {
      ...task,
      clientId,
      updatedAt: new Date()
    };

    this.tasks.set(taskId, updatedTask);
  }

  async removeTaskFromClient(taskId: number): Promise<void> {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error('Tâche non trouvée');

    const updatedTask = {
      ...task,
      clientId: null,
      updatedAt: new Date()
    };

    this.tasks.set(taskId, updatedTask);
  }

  // Comment operations
  async getComments(taskId: number): Promise<Comment[]> {
    return Array.from(this.comments.values()).filter(c => c.taskId === taskId);
  }

  async createComment(commentData: InsertComment): Promise<Comment> {
    const comment: Comment = {
      ...commentData,
      id: this.currentCommentId++,
      createdAt: new Date(),
    };
    this.comments.set(comment.id, comment);
    return comment;
  }

  async deleteComment(id: number): Promise<void> {
    this.comments.delete(id);
  }

  // File operations
  async getFiles(taskId: number): Promise<File[]> {
    return Array.from(this.files.values()).filter(f => f.taskId === taskId);
  }

  async createFile(fileData: InsertFile): Promise<File> {
    const file: File = {
      ...fileData,
      id: this.currentFileId++,
      createdAt: new Date(),
    };
    this.files.set(file.id, file);
    return file;
  }

  async deleteFile(id: number): Promise<void> {
    this.files.delete(id);
  }

  // Label operations
  async getLabels(projectId: number): Promise<Label[]> {
    return Array.from(this.labels.values()).filter(l => l.projectId === projectId);
  }

  async createLabel(labelData: InsertLabel): Promise<Label> {
    const label: Label = {
      ...labelData,
      id: this.currentLabelId++,
      color: labelData.color || "#6366F1",
    };
    this.labels.set(label.id, label);
    return label;
  }

  async deleteLabel(id: number): Promise<void> {
    this.labels.delete(id);
  }

  private async getTaskLabels(taskId: number): Promise<Label[]> {
    const taskLabelIds = Array.from(this.taskLabels.values())
      .filter(tl => tl.taskId === taskId)
      .map(tl => tl.labelId);
    
    return taskLabelIds.map(id => this.labels.get(id)).filter(Boolean) as Label[];
  }

  async addLabelToTask(taskId: number, labelId: number): Promise<void> {
    this.taskLabels.set(this.currentTaskLabelId++, { taskId, labelId });
  }

  async removeLabelFromTask(taskId: number, labelId: number): Promise<void> {
    const entry = Array.from(this.taskLabels.entries())
      .find(([_, tl]) => tl.taskId === taskId && tl.labelId === labelId);
    if (entry) {
      this.taskLabels.delete(entry[0]);
    }
  }

  // Activity operations
  async getActivities(projectId: number): Promise<ActivityWithUser[]> {
    const projectActivities = Array.from(this.activities.values())
      .filter(a => a.projectId === projectId)
      .sort((a, b) => b.createdAt!.getTime() - a.createdAt!.getTime());
    
    return Promise.all(projectActivities.map(async (activity) => {
      const user = await this.getUser(activity.userId);
      return {
        ...activity,
        user: user!,
      };
    }));
  }

  async createActivity(activityData: InsertActivity): Promise<Activity> {
    const activity: Activity = {
      ...activityData,
      id: this.currentActivityId++,
      taskId: activityData.taskId || null,
      projectId: activityData.projectId || null,
      createdAt: new Date(),
    };
    this.activities.set(activity.id, activity);
    return activity;
  }

  // Client operations
  async getClients(userId: string): Promise<Client[]> {
    return Array.from(this.clients.values());
  }

  async getClient(id: number): Promise<Client | undefined> {
    return this.clients.get(id);
  }

  async createClient(clientData: InsertClient): Promise<Client> {
    const client: Client = {
      id: this.currentClientId++,
      name: clientData.name,
      email: clientData.email || null,
      phone: clientData.phone || null,
      company: clientData.company || null,
      address: clientData.address || null,
      status: clientData.status || "active",
      notes: clientData.notes || null,
      ownerId: clientData.ownerId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.clients.set(client.id, client);
    return client;
  }

  async updateClient(id: number, clientData: Partial<InsertClient>): Promise<Client> {
    const existingClient = this.clients.get(id);
    if (!existingClient) {
      throw new Error(`Client with id ${id} not found`);
    }
    
    const updated: Client = {
      ...existingClient,
      ...clientData,
      updatedAt: new Date(),
    };
    this.clients.set(id, updated);
    return updated;
  }

  async deleteClient(id: number): Promise<void> {
    this.clients.delete(id);
    // Also remove all client-product associations
    const clientProductEntries = Array.from(this.clientProducts.entries());
    for (const [cpId, cp] of clientProductEntries) {
      if (cp.clientId === id) {
        this.clientProducts.delete(cpId);
      }
    }
  }

  async getClientWithProducts(id: number): Promise<ClientWithProducts | undefined> {
    const client = this.clients.get(id);
    if (!client) return undefined;
    
    const products = await this.getClientProducts(id);
    return {
      ...client,
      products,
    };
  }

  async getClientWithProjects(id: number): Promise<ClientWithProjects | undefined> {
    const client = this.clients.get(id);
    if (!client) return undefined;

    const clientProjects = Array.from(this.projects.values()).filter(p => p.clientId === id);

    return {
      ...client,
      projects: clientProjects
    };
  }

  // Product operations
  async getProducts(userId: string): Promise<Product[]> {
    return Array.from(this.products.values()).filter(product => product.ownerId === userId);
  }

  async getProduct(id: number): Promise<Product | undefined> {
    return this.products.get(id);
  }

  async getProductWithClients(id: number): Promise<ProductWithClients | undefined> {
    const product = this.products.get(id);
    if (!product) return undefined;
    
    const clients = await this.getProductClients(id);
    return {
      ...product,
      clients,
    };
  }

  async createProduct(productData: InsertProduct): Promise<Product> {
    const product: Product = {
      id: this.currentProductId++,
      name: productData.name,
      description: productData.description || null,
      price: productData.price || null,
      category: productData.category || null,
      status: productData.status || "active",
      ownerId: productData.ownerId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.products.set(product.id, product);
    return product;
  }

  async updateProduct(id: number, productData: Partial<InsertProduct>): Promise<Product> {
    const existingProduct = this.products.get(id);
    if (!existingProduct) {
      throw new Error(`Product with id ${id} not found`);
    }
    
    const updated: Product = {
      ...existingProduct,
      ...productData,
      updatedAt: new Date(),
    };
    this.products.set(id, updated);
    return updated;
  }

  async deleteProduct(id: number): Promise<void> {
    this.products.delete(id);
    // Also remove all client-product associations
    const clientProductEntries = Array.from(this.clientProducts.entries());
    for (const [cpId, cp] of clientProductEntries) {
      if (cp.productId === id) {
        this.clientProducts.delete(cpId);
      }
    }
  }

  // Client-Product operations
  async assignProductToClient(clientId: number, productId: number, notes?: string): Promise<void> {
    // Check if association already exists
    const existingAssociation = Array.from(this.clientProducts.values())
      .find(cp => cp.clientId === clientId && cp.productId === productId);
    
    if (existingAssociation) {
      throw new Error("Product already assigned to this client");
    }

    const clientProduct: ClientProduct = {
      id: this.currentClientProductId++,
      clientId,
      productId,
      notes: notes || null,
      assignedAt: new Date(),
    };
    this.clientProducts.set(clientProduct.id, clientProduct);
  }

  async removeProductFromClient(clientId: number, productId: number): Promise<void> {
    const entry = Array.from(this.clientProducts.entries())
      .find(([_, cp]) => cp.clientId === clientId && cp.productId === productId);
    
    if (entry) {
      this.clientProducts.delete(entry[0]);
    }
  }

  async getClientProducts(clientId: number): Promise<Product[]> {
    const clientProductIds = Array.from(this.clientProducts.values())
      .filter(cp => cp.clientId === clientId)
      .map(cp => cp.productId);
    
    return clientProductIds.map(id => this.products.get(id)).filter(Boolean) as Product[];
  }

  async getProductClients(productId: number): Promise<Client[]> {
    const productClientIds = Array.from(this.clientProducts.values())
      .filter(cp => cp.productId === productId)
      .map(cp => cp.clientId);
    
    return productClientIds.map(id => this.clients.get(id)).filter(Boolean) as Client[];
  }

  // Email integration operations
  async createEmailIntegration(emailData: InsertEmailIntegration): Promise<EmailIntegration> {
    const emailIntegration: EmailIntegration = {
      id: this.currentEmailIntegrationId++,
      ...emailData,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.emailIntegrations.set(emailIntegration.id, emailIntegration);
    return emailIntegration;
  }

  async getEmailIntegrations(): Promise<EmailIntegration[]> {
    return Array.from(this.emailIntegrations.values());
  }

  async getEmailIntegrationById(id: number): Promise<EmailIntegration | undefined> {
    return this.emailIntegrations.get(id);
  }

  async updateEmailIntegration(id: number, data: Partial<InsertEmailIntegration>): Promise<EmailIntegration> {
    const existing = this.emailIntegrations.get(id);
    if (!existing) {
      throw new Error(`Email integration with id ${id} not found`);
    }
    
    const updated: EmailIntegration = {
      ...existing,
      ...data,
      updatedAt: new Date(),
    };
    this.emailIntegrations.set(id, updated);
    return updated;
  }

  async markEmailAsProcessed(id: number, taskId: number): Promise<void> {
    const email = this.emailIntegrations.get(id);
    if (email) {
      email.processed = true;
      email.taskId = taskId;
      email.updatedAt = new Date();
      this.emailIntegrations.set(id, email);
    }
  }

  async findSAVProject(): Promise<Project | undefined> {
    const projects = Array.from(this.projects.values());
    return projects.find(p => p.name === "SAV");
  }

  // Space operations - required for IStorage interface
  async getSpaces(userId: string): Promise<Space[]> {
    // Mock implementation for MemStorage
    return [];
  }

  async getSpace(id: number): Promise<Space | undefined> {
    // Mock implementation for MemStorage
    return undefined;
  }

  async getSpaceWithProjects(id: number): Promise<SpaceWithProjects | undefined> {
    // Mock implementation for MemStorage
    return undefined;
  }

  async createSpace(spaceData: InsertSpace): Promise<Space> {
    // Mock implementation for MemStorage
    const space: Space = {
      id: 1,
      name: spaceData.name,
      description: spaceData.description || null,
      color: spaceData.color || "#6366F1",
      ownerId: spaceData.ownerId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return space;
  }

  async updateSpace(id: number, spaceData: Partial<InsertSpace>): Promise<Space> {
    // Mock implementation for MemStorage
    const space: Space = {
      id,
      name: spaceData.name || "Updated Space",
      description: spaceData.description || null,
      color: spaceData.color || "#6366F1",
      ownerId: spaceData.ownerId || "demo-user",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return space;
  }

  async deleteSpace(id: number): Promise<void> {
    // Mock implementation for MemStorage
  }

  // List operations - required for IStorage interface
  async getLists(projectId: number): Promise<List[]> {
    // Mock implementation for MemStorage
    return [];
  }

  async getList(id: number): Promise<List | undefined> {
    // Mock implementation for MemStorage
    return undefined;
  }

  async getListWithTasks(id: number): Promise<ListWithTasks | undefined> {
    // Mock implementation for MemStorage
    return undefined;
  }

  async createList(listData: InsertList): Promise<List> {
    // Mock implementation for MemStorage
    const list: List = {
      id: 1,
      name: listData.name,
      description: listData.description || null,
      color: listData.color || "#6366F1",
      projectId: listData.projectId,
      position: listData.position || 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return list;
  }

  async updateList(id: number, listData: Partial<InsertList>): Promise<List> {
    // Mock implementation for MemStorage
    const list: List = {
      id,
      name: listData.name || "Updated List",
      description: listData.description || null,
      color: listData.color || "#6366F1",
      projectId: listData.projectId || 1,
      position: listData.position || 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return list;
  }

  async deleteList(id: number): Promise<void> {
    // Mock implementation for MemStorage
  }

  // Team management operations - required methods
  async getTeamMembers(ownerId: string): Promise<User[]> {
    // Mock implementation - return users for demo
    return Array.from(this.users.values()).filter(u => u.id !== ownerId);
  }

  async acceptTeamInvitation(token: string, userId: string): Promise<void> {
    // Mock implementation for MemStorage
  }

  // Permission operations - required methods  
  async getUserProjectPermissions(userId: string): Promise<UserProjectPermission[]> {
    // Mock implementation for MemStorage
    return [];
  }

  async getUserSpacePermissions(userId: string): Promise<UserSpacePermission[]> {
    // Mock implementation for MemStorage
    return [];
  }

  async updateUserProjectPermissions(userId: string, permissions: number[]): Promise<void> {
    // Mock implementation for MemStorage
  }

  async updateUserSpacePermissions(userId: string, permissions: number[]): Promise<void> {
    // Mock implementation for MemStorage
  }

  async checkProjectPermission(userId: string, projectId: number): Promise<boolean> {
    // Mock implementation for MemStorage - allow all permissions
    return true;
  }

  async checkSpacePermission(userId: string, spaceId: number): Promise<boolean> {
    // Mock implementation for MemStorage - allow all permissions
    return true;
  }

  // Project template operations
  async getProjectTemplates(userId: string): Promise<ProjectTemplate[]> {
    // Return all public templates or templates owned by the user
    return Array.from(this.projectTemplates.values()).filter(
      template => template.isPublic || template.ownerId === userId
    );
  }

  async getProjectTemplate(id: number): Promise<ProjectTemplate | undefined> {
    return this.projectTemplates.get(id);
  }

  async getProjectTemplateWithTasks(id: number): Promise<ProjectTemplateWithTasks | undefined> {
    const template = this.projectTemplates.get(id);
    if (!template) return undefined;

    const tasks = await this.getTemplateTasksWithSubtasks(id);

    return {
      ...template,
      tasks,
    };
  }

  async createProjectTemplate(templateData: InsertProjectTemplate): Promise<ProjectTemplate> {
    const template: ProjectTemplate = {
      ...templateData,
      id: this.currentProjectTemplateId++,
      isPublic: templateData.isPublic || false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.projectTemplates.set(template.id, template);
    return template;
  }

  async updateProjectTemplate(id: number, templateData: Partial<InsertProjectTemplate>): Promise<ProjectTemplate> {
    const existing = this.projectTemplates.get(id);
    if (!existing) throw new Error("Project template not found");
    
    const updated: ProjectTemplate = {
      ...existing,
      ...templateData,
      updatedAt: new Date(),
    };
    this.projectTemplates.set(id, updated);
    return updated;
  }

  async deleteProjectTemplate(id: number): Promise<void> {
    this.projectTemplates.delete(id);
    // Delete related template tasks
    Array.from(this.templateTasks.values())
      .filter(task => task.templateId === id)
      .forEach(task => this.templateTasks.delete(task.id));
  }

  async createProjectFromTemplate(
    templateId: number, 
    projectData: { name: string; spaceId: number; clientId?: number }
  ): Promise<Project> {
    const template = await this.getProjectTemplateWithTasks(templateId);
    if (!template) throw new Error("Template not found");

    // Create the project
    const project: Project = {
      id: this.currentProjectId++,
      name: projectData.name,
      description: template.description,
      color: template.color,
      status: "active",
      ownerId: template.ownerId,
      spaceId: projectData.spaceId,
      clientId: projectData.clientId || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.projects.set(project.id, project);

    // Create tasks from template
    const projectStartDate = new Date();
    for (const templateTask of template.tasks) {
      const taskStartDate = new Date(projectStartDate);
      taskStartDate.setDate(taskStartDate.getDate() + templateTask.daysFromStart);
      
      const taskDueDate = templateTask.duration 
        ? new Date(taskStartDate.getTime() + templateTask.duration * 60 * 60 * 1000)
        : null;

      // Find assignee based on role
      let assigneeId: string | null = null;
      if (templateTask.assigneeRole) {
        const users = Array.from(this.users.values());
        const assignee = users.find(u => u.role === templateTask.assigneeRole);
        assigneeId = assignee?.id || null;
      }

      const task: Task = {
        id: this.currentTaskId++,
        title: templateTask.title,
        description: templateTask.description,
        status: templateTask.status,
        priority: templateTask.priority,
        assigneeId,
        projectId: project.id,
        listId: null,
        parentTaskId: null,
        clientId: projectData.clientId || null,
        startDate: taskStartDate,
        duration: templateTask.duration,
        dueDate: taskDueDate,
        completed: false,
        calendarEventId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.tasks.set(task.id, task);
    }

    return project;
  }

  // Template task operations
  async getTemplateTasks(templateId: number): Promise<TemplateTask[]> {
    return Array.from(this.templateTasks.values())
      .filter(task => task.templateId === templateId)
      .sort((a, b) => a.position - b.position);
  }

  async getTemplateTasksWithSubtasks(templateId: number): Promise<TemplateTaskWithSubtasks[]> {
    const allTasks = Array.from(this.templateTasks.values())
      .filter(task => task.templateId === templateId)
      .sort((a, b) => a.position - b.position);
    
    // Separate main tasks and subtasks
    const mainTasks = allTasks.filter(task => !task.parentId || task.parentId === null);
    const subtasksMap = new Map<number, TemplateTask[]>();

    allTasks.filter(task => task.parentId && task.parentId !== null).forEach(subtask => {
      if (!subtasksMap.has(subtask.parentId!)) {
        subtasksMap.set(subtask.parentId!, []);
      }
      subtasksMap.get(subtask.parentId!)!.push(subtask);
    });

    // Build hierarchy recursively
    const buildWithSubtasks = (task: TemplateTask): TemplateTaskWithSubtasks => {
      const subtasks = subtasksMap.get(task.id) || [];
      return {
        ...task,
        subtasks: subtasks.map(buildWithSubtasks)
      };
    };

    return mainTasks.map(buildWithSubtasks);
  }

  async createTemplateTask(taskData: InsertTemplateTask): Promise<TemplateTask> {
    const task: TemplateTask = {
      ...taskData,
      id: this.currentTemplateTaskId++,
      parentId: taskData.parentId || null,
      position: taskData.position || 0,
      daysFromStart: taskData.daysFromStart || 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.templateTasks.set(task.id, task);

    // Met à jour les durées des tâches parentes si c'est une sous-tâche
    if (task.parentId || task.duration) {
      await this.updateParentDurations(task.templateId);
    }

    return task;
  }

  // Calcule la durée d'une tâche parent basée sur ses sous-tâches
  private calculateParentDuration(parentId: number): number {
    const subtasks = Array.from(this.templateTasks.values()).filter(task => task.parentId === parentId);
    return subtasks.reduce((total, subtask) => total + (subtask.duration || 0), 0);
  }

  // Met à jour les durées des tâches parentes de manière récursive
  private async updateParentDurations(templateId: number, changedTaskId?: number): Promise<void> {
    const allTasks = Array.from(this.templateTasks.values()).filter(task => task.templateId === templateId);
    
    // Trouve toutes les tâches parentes qui ont des sous-tâches
    const parentTasks = allTasks.filter(task => 
      allTasks.some(subtask => subtask.parentId === task.id)
    );

    // Met à jour la durée de chaque tâche parent
    for (const parent of parentTasks) {
      const calculatedDuration = this.calculateParentDuration(parent.id);
      if (parent.duration !== calculatedDuration) {
        const updated: TemplateTask = {
          ...parent,
          duration: calculatedDuration,
          updatedAt: new Date(),
        };
        this.templateTasks.set(parent.id, updated);
      }
    }
  }

  async updateTemplateTask(id: number, taskData: Partial<InsertTemplateTask>): Promise<TemplateTask> {
    const existing = this.templateTasks.get(id);
    if (!existing) throw new Error("Template task not found");
    
    const updated: TemplateTask = {
      ...existing,
      ...taskData,
      updatedAt: new Date(),
    };
    this.templateTasks.set(id, updated);

    // Met à jour les durées des tâches parentes si la durée a changé
    if (taskData.duration !== undefined || taskData.parentId !== undefined) {
      await this.updateParentDurations(updated.templateId, id);
    }

    return updated;
  }

  async deleteTemplateTask(id: number): Promise<void> {
    const task = this.templateTasks.get(id);
    if (!task) throw new Error("Template task not found");
    
    const templateId = task.templateId;
    this.templateTasks.delete(id);

    // Met à jour les durées des tâches parentes après suppression
    await this.updateParentDurations(templateId);
  }
}

// Importation de DatabaseStorage et remplacement de MemStorage
import { DatabaseStorage } from './db';
export const storage = new DatabaseStorage();

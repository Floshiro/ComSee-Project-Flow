import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";
import { eq, and, desc, count } from "drizzle-orm";
import type { IStorage } from "./storage";
import type {
  User,
  UpsertUser,
  Space,
  InsertSpace,
  Project,
  InsertProject,
  Task,
  InsertTask,
  TaskWithDetails,
  Comment,
  InsertComment,
  CommentAttachment,
  InsertCommentAttachment,
  File,
  InsertFile,
  Label,
  InsertLabel,
  Activity,
  InsertActivity,
  ActivityWithUser,
  Client,
  InsertClient,
  Product,
  InsertProduct,
  ClientProduct,
  SpaceWithProjects,
  ProjectWithClient,
  ClientWithProducts,
  ProductWithClients,
  ClientWithProjects,
  List,
  InsertList,
  ListWithTasks,
  EmailIntegration,
  InsertEmailIntegration,
  ProjectTemplate,
  InsertProjectTemplate,
  TemplateTask,
  InsertTemplateTask,
  TemplateTaskWithSubtasks,
  ProjectTemplateWithTasks,
  TeamInvitation,
  InsertTeamInvitation,
  UserProjectPermission,
  InsertUserProjectPermission,
  UserSpacePermission,
  InsertUserSpacePermission,
  CustomStatus,
  InsertCustomStatus,
  DiscoveryFieldConfig,
  InsertDiscoveryFieldConfig,
  DiscoveryTab,
  InsertDiscoveryTab,
  OnboardingTab,
  InsertOnboardingTab,
  OnboardingFieldConfig,
  InsertOnboardingFieldConfig,
  EmailIntegrationConfig,
  InsertEmailIntegrationConfig,
  KeywordStrategyProject,
  InsertKeywordStrategyProject,
  SeoBrief,
  InsertSeoBrief,
  SeoKeyword,
  InsertSeoKeyword,
  KeywordMetrics,
  InsertKeywordMetrics,
  KeywordIntent,
  InsertKeywordIntent,
  KeywordCluster,
  InsertKeywordCluster,
  ClusterKeyword,
  InsertClusterKeyword,
  ScoreConfig,
  InsertScoreConfig,
  KeywordScore,
  InsertKeywordScore,
  ContentBrief,
  InsertContentBrief,
  RoadmapItem,
  InsertRoadmapItem,
  KeywordPipelineState,
  InsertKeywordPipelineState,
  SeoKeywordWithDetails,
  KeywordClusterWithKeywords,
  TaskDocument,
  InsertTaskDocument
} from "@shared/schema";

neonConfig.webSocketConstructor = ws;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Handle pool errors to prevent crashes from transient database connection issues
pool.on('error', (err) => {
  console.error('[Database Pool] Unexpected error on idle client:', err.message);
  // Don't crash the process - the pool will handle reconnection
});

export const db = drizzle({ client: pool, schema });

export class DatabaseStorage implements IStorage {
  // User operations - required for Replit Auth
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    // Check if user exists to preserve their role
    const existingUser = await this.getUser(userData.id);
    
    if (existingUser) {
      // Update existing user but preserve their role
      const [user] = await db
        .update(schema.users)
        .set({
          username: userData.username,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          // Do NOT update role - preserve existing role
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, userData.id))
        .returning();
      return user;
    } else {
      // Insert new user with default role
      const [user] = await db
        .insert(schema.users)
        .values(userData)
        .returning();
      return user;
    }
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(schema.users);
  }

  async updateUser(id: string, userData: Partial<UpsertUser>): Promise<User> {
    const [user] = await db
      .update(schema.users)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(schema.users.id, id))
      .returning();
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(schema.users).where(eq(schema.users.id, id));
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    return user;
  }

  async updateUserReplitId(oldId: string, newId: string): Promise<void> {
    // Update the user's ID to match Replit Auth ID
    await db.update(schema.users)
      .set({ id: newId, updatedAt: new Date() })
      .where(eq(schema.users.id, oldId));
  }

  // Space operations
  async getSpaces(userId: string, isAdmin: boolean = false): Promise<Space[]> {
    if (isAdmin) {
      return await db.select().from(schema.spaces);
    }
    return await db.select().from(schema.spaces).where(eq(schema.spaces.ownerId, userId));
  }

  async getSpace(id: number): Promise<Space | undefined> {
    const [space] = await db.select().from(schema.spaces).where(eq(schema.spaces.id, id));
    return space;
  }

  async createSpace(spaceData: InsertSpace): Promise<Space> {
    const [space] = await db
      .insert(schema.spaces)
      .values(spaceData)
      .returning();
    return space;
  }

  async updateSpace(id: number, spaceData: Partial<InsertSpace>): Promise<Space> {
    const [space] = await db
      .update(schema.spaces)
      .set({ ...spaceData, updatedAt: new Date() })
      .where(eq(schema.spaces.id, id))
      .returning();
    return space;
  }

  async deleteSpace(id: number): Promise<void> {
    await db.delete(schema.spaces).where(eq(schema.spaces.id, id));
  }

  async getSpaceWithProjects(id: number): Promise<SpaceWithProjects | undefined> {
    const space = await this.getSpace(id);
    if (!space) return undefined;
    
    const projects = await db.select().from(schema.projects).where(eq(schema.projects.spaceId, id));
    
    return {
      ...space,
      projects
    };
  }

  // Project operations
  async getProjects(userId: string, isAdmin: boolean = false): Promise<Project[]> {
    if (isAdmin) {
      return await db.select().from(schema.projects);
    }
    return await db.select().from(schema.projects).where(eq(schema.projects.ownerId, userId));
  }

  async getProject(id: number): Promise<Project | undefined> {
    const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, id));
    return project;
  }

  async createProject(projectData: InsertProject): Promise<Project> {
    const [project] = await db
      .insert(schema.projects)
      .values(projectData)
      .returning();
    return project;
  }

  async updateProject(id: number, projectData: Partial<InsertProject>): Promise<Project> {
    const [project] = await db
      .update(schema.projects)
      .set({ ...projectData, updatedAt: new Date() })
      .where(eq(schema.projects.id, id))
      .returning();
    return project;
  }

  async deleteProject(id: number): Promise<void> {
    await db.delete(schema.projects).where(eq(schema.projects.id, id));
  }

  async getProjectWithClient(id: number): Promise<ProjectWithClient | undefined> {
    const project = await this.getProject(id);
    if (!project) return undefined;
    
    let client = undefined;
    if (project.clientId) {
      client = await this.getClient(project.clientId);
    }
    
    return {
      ...project,
      client
    };
  }

  async assignProjectToClient(projectId: number, clientId: number): Promise<void> {
    await db
      .update(schema.projects)
      .set({ clientId })
      .where(eq(schema.projects.id, projectId));
  }

  async removeProjectFromClient(projectId: number): Promise<void> {
    await db
      .update(schema.projects)
      .set({ clientId: null })
      .where(eq(schema.projects.id, projectId));
  }

  // Task operations
  async getTasks(projectId: number): Promise<TaskWithDetails[]> {
    const tasks = await db.select().from(schema.tasks).where(eq(schema.tasks.projectId, projectId));
    
    const tasksWithDetails = await Promise.all(
      tasks.map(async (task) => {
        const [assignee, client, comments, files, labels] = await Promise.all([
          task.assigneeId ? this.getUser(task.assigneeId) : undefined,
          task.clientId ? this.getClient(task.clientId) : undefined,
          this.getComments("task", task.id),
          this.getFiles(task.id),
          this.getTaskLabels(task.id)
        ]);
        
        return {
          ...task,
          assignee,
          client,
          comments,
          files,
          labels
        };
      })
    );
    
    return tasksWithDetails;
  }

  async getTask(id: number): Promise<TaskWithDetails | undefined> {
    const [task] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
    if (!task) return undefined;
    
    const [assignee, client, comments, files, labels] = await Promise.all([
      task.assigneeId ? this.getUser(task.assigneeId) : undefined,
      task.clientId ? this.getClient(task.clientId) : undefined,
      this.getComments("task", task.id),
      this.getFiles(task.id),
      this.getTaskLabels(task.id)
    ]);
    
    return {
      ...task,
      assignee,
      client,
      comments,
      files,
      labels
    };
  }

  async createTask(taskData: InsertTask): Promise<Task> {
    const [task] = await db
      .insert(schema.tasks)
      .values(taskData)
      .returning();
    return task;
  }

  async updateTask(id: number, taskData: Partial<InsertTask>): Promise<Task> {
    const [task] = await db
      .update(schema.tasks)
      .set({ ...taskData, updatedAt: new Date() })
      .where(eq(schema.tasks.id, id))
      .returning();
    return task;
  }

  async reorderTasks(items: Array<{id: number, parentTaskId: number | null, position: number}>): Promise<void> {
    await db.transaction(async (tx) => {
      for (const item of items) {
        await tx
          .update(schema.tasks)
          .set({
            parentTaskId: item.parentTaskId,
            position: item.position,
            updatedAt: new Date()
          })
          .where(eq(schema.tasks.id, item.id));
      }
    });
  }

  async deleteTask(id: number): Promise<void> {
    await db.delete(schema.tasks).where(eq(schema.tasks.id, id));
  }

  async updateProjectTasksClient(projectId: number, clientId: number | null): Promise<void> {
    await db
      .update(schema.tasks)
      .set({ clientId, updatedAt: new Date() })
      .where(eq(schema.tasks.projectId, projectId));
  }

  async getTasksByClient(clientId: number): Promise<TaskWithDetails[]> {
    const tasks = await db.select().from(schema.tasks).where(eq(schema.tasks.clientId, clientId));
    
    const tasksWithDetails = await Promise.all(
      tasks.map(async (task) => {
        const [assignee, client, comments, files, labels] = await Promise.all([
          task.assigneeId ? this.getUser(task.assigneeId) : undefined,
          task.clientId ? this.getClient(task.clientId) : undefined,
          this.getComments("task", task.id),
          this.getFiles(task.id),
          this.getTaskLabels(task.id)
        ]);
        
        return {
          ...task,
          assignee,
          client,
          comments,
          files,
          labels
        };
      })
    );
    
    return tasksWithDetails;
  }

  async getTasksByAssignee(userId: string): Promise<TaskWithDetails[]> {
    const tasks = await db.select().from(schema.tasks).where(eq(schema.tasks.assigneeId, userId));
    
    const tasksWithDetails = await Promise.all(
      tasks.map(async (task) => {
        const [assignee, client, comments, files, labels] = await Promise.all([
          task.assigneeId ? this.getUser(task.assigneeId) : undefined,
          task.clientId ? this.getClient(task.clientId) : undefined,
          this.getComments("task", task.id),
          this.getFiles(task.id),
          this.getTaskLabels(task.id)
        ]);
        
        return {
          ...task,
          assignee,
          client,
          comments,
          files,
          labels
        };
      })
    );
    
    return tasksWithDetails;
  }

  async assignTaskToClient(taskId: number, clientId: number): Promise<void> {
    await db
      .update(schema.tasks)
      .set({ clientId })
      .where(eq(schema.tasks.id, taskId));
  }

  async removeTaskFromClient(taskId: number): Promise<void> {
    await db
      .update(schema.tasks)
      .set({ clientId: null })
      .where(eq(schema.tasks.id, taskId));
  }

  // Comment operations
  async getComments(entityType: string, entityId: number): Promise<Comment[]> {
    return await db.select().from(schema.comments).where(
      and(
        eq(schema.comments.entityType, entityType),
        eq(schema.comments.entityId, entityId)
      )
    ).orderBy(desc(schema.comments.createdAt));
  }

  async getCommentById(id: number): Promise<Comment | null> {
    const [comment] = await db.select().from(schema.comments).where(
      eq(schema.comments.id, id)
    );
    return comment || null;
  }

  async createComment(commentData: InsertComment): Promise<Comment> {
    const [comment] = await db
      .insert(schema.comments)
      .values(commentData as typeof schema.comments.$inferInsert)
      .returning();
    return comment;
  }

  async deleteComment(id: number): Promise<void> {
    await db.delete(schema.comments).where(eq(schema.comments.id, id));
  }


  async updateComment(id: number, commentData: Partial<InsertComment>): Promise<Comment> {
    const [comment] = await db
      .update(schema.comments)
      .set(commentData)
      .where(eq(schema.comments.id, id))
      .returning();
    return comment;
  }

  // File operations
  async getFiles(taskId: number): Promise<File[]> {
    return await db.select().from(schema.files).where(eq(schema.files.taskId, taskId));
  }

  async createFile(fileData: InsertFile): Promise<File> {
    const [file] = await db
      .insert(schema.files)
      .values(fileData)
      .returning();
    return file;
  }

  async deleteFile(id: number): Promise<void> {
    await db.delete(schema.files).where(eq(schema.files.id, id));
  }

  // Task document operations (local documents attached to tasks)
  async getTaskDocuments(taskId: number): Promise<TaskDocument[]> {
    return await db.select().from(schema.taskDocuments).where(eq(schema.taskDocuments.taskId, taskId)).orderBy(desc(schema.taskDocuments.createdAt));
  }

  async getTaskDocument(id: number): Promise<TaskDocument | undefined> {
    const [document] = await db.select().from(schema.taskDocuments).where(eq(schema.taskDocuments.id, id));
    return document;
  }

  async createTaskDocument(docData: InsertTaskDocument): Promise<TaskDocument> {
    const [document] = await db.insert(schema.taskDocuments).values(docData).returning();
    return document;
  }

  async updateTaskDocument(id: number, docData: Partial<InsertTaskDocument>): Promise<TaskDocument | undefined> {
    const [document] = await db.update(schema.taskDocuments).set({ ...docData, updatedAt: new Date() }).where(eq(schema.taskDocuments.id, id)).returning();
    return document;
  }

  async deleteTaskDocument(id: number): Promise<void> {
    await db.delete(schema.taskDocuments).where(eq(schema.taskDocuments.id, id));
  }

  // Comment attachment operations
  async getCommentAttachments(commentId: number): Promise<CommentAttachment[]> {
    return await db.select().from(schema.commentAttachments).where(eq(schema.commentAttachments.commentId, commentId));
  }

  async createCommentAttachment(attachmentData: InsertCommentAttachment): Promise<CommentAttachment> {
    const [attachment] = await db
      .insert(schema.commentAttachments)
      .values(attachmentData)
      .returning();
    return attachment;
  }

  async deleteCommentAttachment(id: number): Promise<void> {
    await db.delete(schema.commentAttachments).where(eq(schema.commentAttachments.id, id));
  }

  // Label operations
  async getLabels(projectId: number): Promise<Label[]> {
    return await db.select().from(schema.labels).where(eq(schema.labels.projectId, projectId));
  }

  async createLabel(labelData: InsertLabel): Promise<Label> {
    const [label] = await db
      .insert(schema.labels)
      .values(labelData)
      .returning();
    return label;
  }

  async deleteLabel(id: number): Promise<void> {
    await db.delete(schema.labels).where(eq(schema.labels.id, id));
  }

  private async getTaskLabels(taskId: number): Promise<Label[]> {
    const taskLabels = await db.select().from(schema.taskLabels).where(eq(schema.taskLabels.taskId, taskId));
    const labels = await Promise.all(
      taskLabels.map(async (tl) => {
        const [label] = await db.select().from(schema.labels).where(eq(schema.labels.id, tl.labelId));
        return label;
      })
    );
    return labels.filter(Boolean);
  }

  async addLabelToTask(taskId: number, labelId: number): Promise<void> {
    await db
      .insert(schema.taskLabels)
      .values({ taskId, labelId })
      .onConflictDoNothing();
  }

  async removeLabelFromTask(taskId: number, labelId: number): Promise<void> {
    await db
      .delete(schema.taskLabels)
      .where(eq(schema.taskLabels.taskId, taskId));
  }

  // Activity operations
  async getActivities(projectId: number): Promise<ActivityWithUser[]> {
    const activities = await db.select().from(schema.activities).where(eq(schema.activities.projectId, projectId));
    
    const activitiesWithUsers = await Promise.all(
      activities.map(async (activity) => {
        const user = await this.getUser(activity.userId);
        return {
          ...activity,
          user: user!
        };
      })
    );
    
    return activitiesWithUsers;
  }

  async createActivity(activityData: InsertActivity): Promise<Activity> {
    const [activity] = await db
      .insert(schema.activities)
      .values(activityData)
      .returning();
    return activity;
  }

  // Client operations
  async getClients(userId: string, isAdmin: boolean = false): Promise<Client[]> {
    // Clients are always visible to everyone (no ownerId filter)
    return await db.select().from(schema.clients);
  }

  async getClient(id: number): Promise<Client | undefined> {
    const [client] = await db.select().from(schema.clients).where(eq(schema.clients.id, id));
    return client;
  }

  async createClient(clientData: InsertClient): Promise<Client> {
    const [client] = await db
      .insert(schema.clients)
      .values(clientData)
      .returning();
    return client;
  }

  async updateClient(id: number, clientData: Partial<InsertClient>): Promise<Client> {
    const [client] = await db
      .update(schema.clients)
      .set({ ...clientData, updatedAt: new Date() })
      .where(eq(schema.clients.id, id))
      .returning();
    return client;
  }

  async deleteClient(id: number): Promise<void> {
    await db.delete(schema.clients).where(eq(schema.clients.id, id));
  }

  async getClientWithProducts(id: number): Promise<ClientWithProducts | undefined> {
    const client = await this.getClient(id);
    if (!client) return undefined;
    
    const products = await this.getClientProducts(id);
    
    return {
      ...client,
      products
    };
  }

  async getClientWithProjects(id: number): Promise<ClientWithProjects | undefined> {
    const client = await this.getClient(id);
    if (!client) return undefined;
    
    const projects = await db.select().from(schema.projects).where(eq(schema.projects.clientId, id));
    
    return {
      ...client,
      projects
    };
  }

  // Client lifecycle operations
  async getClientLifecycles(ownerId?: string): Promise<any[]> {
    let query = db
      .select({
        lifecycle: schema.clientLifecycle,
        client: {
          id: schema.clients.id,
          name: schema.clients.name,
          company: schema.clients.company,
        }
      })
      .from(schema.clientLifecycle)
      .leftJoin(schema.clients, eq(schema.clientLifecycle.clientId, schema.clients.id));
    
    // If ownerId is provided, filter by it. Otherwise, return all (admin mode)
    const results = ownerId 
      ? await query.where(eq(schema.clientLifecycle.ownerId, ownerId)).orderBy(schema.clientLifecycle.updatedAt)
      : await query.orderBy(schema.clientLifecycle.updatedAt);

    return results.map(result => ({
      ...result.lifecycle,
      client: result.client
    }));
  }

  async getClientLifecycle(id: number): Promise<any | undefined> {
    const [result] = await db
      .select({
        lifecycle: schema.clientLifecycle,
        client: {
          id: schema.clients.id,
          name: schema.clients.name,
          company: schema.clients.company,
        }
      })
      .from(schema.clientLifecycle)
      .leftJoin(schema.clients, eq(schema.clientLifecycle.clientId, schema.clients.id))
      .where(eq(schema.clientLifecycle.id, id));

    if (!result) return undefined;

    return {
      ...result.lifecycle,
      client: result.client
    };
  }

  async createClientLifecycle(data: any): Promise<any> {
    const [lifecycle] = await db
      .insert(schema.clientLifecycle)
      .values({
        ...data,
        ownerId: data.ownerId || "demo-user",
      })
      .returning();

    return this.getClientLifecycle(lifecycle.id);
  }

  async updateClientLifecycle(id: number, data: any): Promise<any> {
    // Exclure les champs non-modifiables
    const { id: _, createdAt, updatedAt, client, ...updateData } = data;
    
    const [lifecycle] = await db
      .update(schema.clientLifecycle)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(schema.clientLifecycle.id, id))
      .returning();

    return this.getClientLifecycle(lifecycle.id);
  }

  async deleteClientLifecycle(id: number): Promise<void> {
    await db.delete(schema.clientLifecycle).where(eq(schema.clientLifecycle.id, id));
  }

  // Product operations
  async getProducts(userId: string, isAdmin: boolean = false): Promise<Product[]> {
    if (isAdmin) {
      return await db.select().from(schema.products);
    }
    return await db.select().from(schema.products).where(eq(schema.products.ownerId, userId));
  }

  async getProduct(id: number): Promise<Product | undefined> {
    const [product] = await db.select().from(schema.products).where(eq(schema.products.id, id));
    return product;
  }

  async createProduct(productData: InsertProduct): Promise<Product> {
    const dbData = {
      ...productData,
      price: productData.price != null ? String(productData.price) : null,
    };
    const [product] = await db
      .insert(schema.products)
      .values(dbData as typeof schema.products.$inferInsert)
      .returning();
    return product;
  }

  async updateProduct(id: number, productData: Partial<InsertProduct>): Promise<Product> {
    const dbData = {
      ...productData,
      price: productData.price != null ? String(productData.price) : productData.price,
      updatedAt: new Date(),
    };
    const [product] = await db
      .update(schema.products)
      .set(dbData as Partial<typeof schema.products.$inferInsert>)
      .where(eq(schema.products.id, id))
      .returning();
    return product;
  }

  async deleteProduct(id: number): Promise<void> {
    await db.delete(schema.products).where(eq(schema.products.id, id));
  }

  async getProductWithClients(id: number): Promise<ProductWithClients | undefined> {
    const product = await this.getProduct(id);
    if (!product) return undefined;
    
    const clients = await this.getProductClients(id);
    
    return {
      ...product,
      clients
    };
  }

  // Client-Product operations
  async assignProductToClient(clientId: number, productId: number, notes?: string): Promise<void> {
    await db
      .insert(schema.clientProducts)
      .values({ clientId, productId, notes })
      .onConflictDoNothing();
  }

  async removeProductFromClient(clientId: number, productId: number): Promise<void> {
    await db
      .delete(schema.clientProducts)
      .where(eq(schema.clientProducts.clientId, clientId));
  }

  async getClientProducts(clientId: number): Promise<(Product & { notes?: string })[]> {
    const clientProductRelations = await db.select().from(schema.clientProducts).where(eq(schema.clientProducts.clientId, clientId));
    const products = await Promise.all(
      clientProductRelations.map(async (cp) => {
        const product = await this.getProduct(cp.productId);
        return {
          ...product!,
          notes: cp.notes || undefined
        };
      })
    );
    return products;
  }

  async getProductClients(productId: number): Promise<Client[]> {
    const productClients = await db.select().from(schema.clientProducts).where(eq(schema.clientProducts.productId, productId));
    const clients = await Promise.all(
      productClients.map(async (pc) => {
        const client = await this.getClient(pc.clientId);
        return client!;
      })
    );
    return clients;
  }

  // List operations
  async getLists(projectId: number): Promise<List[]> {
    return await db.select().from(schema.lists).where(eq(schema.lists.projectId, projectId));
  }

  async getList(id: number): Promise<List | undefined> {
    const [list] = await db.select().from(schema.lists).where(eq(schema.lists.id, id));
    return list;
  }

  async createList(listData: InsertList): Promise<List> {
    const [list] = await db
      .insert(schema.lists)
      .values(listData)
      .returning();
    return list;
  }

  async updateList(id: number, listData: Partial<InsertList>): Promise<List> {
    const [list] = await db
      .update(schema.lists)
      .set({ ...listData, updatedAt: new Date() })
      .where(eq(schema.lists.id, id))
      .returning();
    return list;
  }

  async deleteList(id: number): Promise<void> {
    await db.delete(schema.lists).where(eq(schema.lists.id, id));
  }

  async getListWithTasks(id: number): Promise<ListWithTasks | undefined> {
    const list = await this.getList(id);
    if (!list) return undefined;
    
    const tasks = await db.select().from(schema.tasks).where(eq(schema.tasks.listId, id));
    
    const tasksWithDetails = await Promise.all(
      tasks.map(async (task) => {
        const [assignee, client, comments, files, labels] = await Promise.all([
          task.assigneeId ? this.getUser(task.assigneeId) : undefined,
          task.clientId ? this.getClient(task.clientId) : undefined,
          this.getComments("task", task.id),
          this.getFiles(task.id),
          this.getTaskLabels(task.id)
        ]);
        
        return {
          ...task,
          assignee,
          client,
          comments,
          files,
          labels
        };
      })
    );
    
    return {
      ...list,
      tasks: tasksWithDetails
    };
  }

  // Email integration operations
  async createEmailIntegration(emailData: InsertEmailIntegration): Promise<EmailIntegration> {
    const [email] = await db
      .insert(schema.emailIntegration)
      .values(emailData)
      .returning();
    return email;
  }

  async getEmailIntegrations(): Promise<EmailIntegration[]> {
    return await db.select().from(schema.emailIntegration);
  }

  async getEmailIntegrationById(id: number): Promise<EmailIntegration | undefined> {
    const [email] = await db.select().from(schema.emailIntegration).where(eq(schema.emailIntegration.id, id));
    return email;
  }

  async updateEmailIntegration(id: number, data: Partial<InsertEmailIntegration>): Promise<EmailIntegration> {
    const [email] = await db
      .update(schema.emailIntegration)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.emailIntegration.id, id))
      .returning();
    return email;
  }

  async checkEmailProcessed(messageId: string): Promise<boolean> {
    const [result] = await db
      .select()
      .from(schema.emailIntegration)
      .where(eq(schema.emailIntegration.messageId, messageId));
    return !!result;
  }

  async markEmailAsProcessed(data: { messageId: string; emailIntegrationConfigId: number; taskId: number; fromEmail: string; subject: string }): Promise<void> {
    const config = await this.getEmailIntegrationConfig(data.emailIntegrationConfigId);
    if (!config) {
      throw new Error(`Email integration config not found: ${data.emailIntegrationConfigId}`);
    }

    await db
      .insert(schema.emailIntegration)
      .values({
        messageId: data.messageId,
        fromEmail: data.fromEmail,
        toEmail: config.targetEmail,
        subject: data.subject,
        body: "",
        taskId: data.taskId,
        projectId: config.projectId,
        processed: true,
      });
  }

  async findSAVProject(): Promise<Project | undefined> {
    const [project] = await db.select().from(schema.projects).where(eq(schema.projects.name, "SAV"));
    return project;
  }

  // Project Template operations
  async getProjectTemplates(userId: string, isAdmin: boolean = false): Promise<ProjectTemplate[]> {
    if (isAdmin) {
      return await db.select().from(schema.projectTemplates);
    }
    return await db.select().from(schema.projectTemplates).where(eq(schema.projectTemplates.ownerId, userId));
  }

  async getProjectTemplate(id: number): Promise<ProjectTemplate | undefined> {
    const [template] = await db.select().from(schema.projectTemplates).where(eq(schema.projectTemplates.id, id));
    return template;
  }

  async createProjectTemplate(templateData: InsertProjectTemplate): Promise<ProjectTemplate> {
    const [template] = await db
      .insert(schema.projectTemplates)
      .values(templateData)
      .returning();
    return template;
  }

  async updateProjectTemplate(id: number, templateData: Partial<InsertProjectTemplate>): Promise<ProjectTemplate> {
    const [template] = await db
      .update(schema.projectTemplates)
      .set({ ...templateData, updatedAt: new Date() })
      .where(eq(schema.projectTemplates.id, id))
      .returning();
    return template;
  }

  async deleteProjectTemplate(id: number): Promise<void> {
    await db.delete(schema.projectTemplates).where(eq(schema.projectTemplates.id, id));
    // Delete related template tasks
    await db.delete(schema.templateTasks).where(eq(schema.templateTasks.templateId, id));
  }

  async createProjectFromTemplate(templateId: number, projectData: { name: string; spaceId: number; clientId?: number; startDate?: string }): Promise<Project> {
    // Get template details
    const template = await this.getProjectTemplate(templateId);
    if (!template) throw new Error("Template not found");

    // Create project
    const [project] = await db
      .insert(schema.projects)
      .values({
        name: projectData.name,
        description: template.description,
        spaceId: projectData.spaceId,
        clientId: projectData.clientId || null,
        status: "active",
        ownerId: template.ownerId,
      })
      .returning();

    // Get template tasks in hierarchical structure
    const templateTasks = await this.getTemplateTasksWithSubtasks(templateId);
    const taskMap = new Map<number, number>(); // templateTaskId -> projectTaskId

    // Helper function to create tasks recursively
    const createTasksRecursively = async (tasks: TemplateTaskWithSubtasks[], parentProjectTaskId: number | null = null) => {
      for (const templateTask of tasks) {
        // Calculate task dates based on project start date and template task settings
        const projectStartDate = projectData.startDate ? new Date(projectData.startDate) : new Date();
        const taskStartDate = new Date(projectStartDate.getTime() + (templateTask.daysFromStart || 0) * 24 * 60 * 60 * 1000);
        const taskDueDate = templateTask.duration ? new Date(taskStartDate.getTime() + templateTask.duration * 60 * 60 * 1000) : null;

        // Create the current task
        const [projectTask] = await db
          .insert(schema.tasks)
          .values({
            title: templateTask.title,
            description: templateTask.description,
            status: templateTask.status,
            priority: templateTask.priority,
            projectId: project.id,
            listId: null,
            assigneeId: null,
            clientId: projectData.clientId || null,
            startDate: taskStartDate,
            duration: templateTask.duration || null,
            dueDate: taskDueDate,
            parentTaskId: parentProjectTaskId,
          })
          .returning();
        
        // Map template task ID to project task ID
        taskMap.set(templateTask.id, projectTask.id);
        
        // Create subtasks recursively
        if (templateTask.subtasks && templateTask.subtasks.length > 0) {
          await createTasksRecursively(templateTask.subtasks, projectTask.id);
        }
      }
    };

    // Create all tasks starting from root level
    await createTasksRecursively(templateTasks);

    return project;
  }

  // Template task operations
  async getTemplateTasks(templateId: number): Promise<TemplateTask[]> {
    return await db.select().from(schema.templateTasks).where(eq(schema.templateTasks.templateId, templateId));
  }

  async createTemplateTask(task: InsertTemplateTask): Promise<TemplateTask> {
    const [templateTask] = await db
      .insert(schema.templateTasks)
      .values(task)
      .returning();
    return templateTask;
  }

  async updateTemplateTask(id: number, task: Partial<InsertTemplateTask>): Promise<TemplateTask> {
    const [templateTask] = await db
      .update(schema.templateTasks)
      .set({ ...task, updatedAt: new Date() })
      .where(eq(schema.templateTasks.id, id))
      .returning();
    return templateTask;
  }

  async deleteTemplateTask(id: number): Promise<void> {
    await db.delete(schema.templateTasks).where(eq(schema.templateTasks.id, id));
  }

  async getProjectTemplateWithTasks(id: number): Promise<ProjectTemplateWithTasks | undefined> {
    const template = await this.getProjectTemplate(id);
    if (!template) return undefined;
    
    const tasks = await this.getTemplateTasks(id);
    
    return {
      ...template,
      tasks
    };
  }

  async getTemplateTasksWithSubtasks(templateId: number): Promise<TemplateTaskWithSubtasks[]> {
    const tasks = await db.select().from(schema.templateTasks).where(eq(schema.templateTasks.templateId, templateId));
    
    // Build hierarchy
    const taskMap = new Map<number, TemplateTaskWithSubtasks>();
    const rootTasks: TemplateTaskWithSubtasks[] = [];

    // Initialize all tasks
    tasks.forEach(task => {
      taskMap.set(task.id, { ...task, subtasks: [] });
    });

    // Build hierarchy
    tasks.forEach(task => {
      const taskWithSubtasks = taskMap.get(task.id)!;
      if (task.parentId) {
        const parent = taskMap.get(task.parentId);
        if (parent) {
          parent.subtasks.push(taskWithSubtasks);
        }
      } else {
        rootTasks.push(taskWithSubtasks);
      }
    });

    return rootTasks;
  }

  // Team invitation operations
  async createTeamInvitation(invitation: InsertTeamInvitation): Promise<TeamInvitation> {
    // Generate a unique token for the invitation
    const token = Math.random().toString(36).substring(2) + Date.now().toString(36);
    
    const [teamInvitation] = await db
      .insert(schema.teamInvitations)
      .values({
        ...invitation,
        token,
      })
      .returning();
    return teamInvitation;
  }


  async getTeamInvitationByToken(token: string): Promise<TeamInvitation | undefined> {
    const [invitation] = await db.select().from(schema.teamInvitations).where(eq(schema.teamInvitations.token, token));
    return invitation;
  }

  async updateTeamInvitation(id: number, invitation: Partial<InsertTeamInvitation>): Promise<TeamInvitation> {
    const [teamInvitation] = await db
      .update(schema.teamInvitations)
      .set({ ...invitation, updatedAt: new Date() })
      .where(eq(schema.teamInvitations.id, id))
      .returning();
    return teamInvitation;
  }

  async deleteTeamInvitation(id: number): Promise<void> {
    await db.delete(schema.teamInvitations).where(eq(schema.teamInvitations.id, id));
  }

  async acceptTeamInvitation(token: string, userId: string): Promise<void> {
    // Implementation placeholder
  }

  // Team management operations
  async getTeamMembers(ownerId: string): Promise<User[]> {
    return await db.select().from(schema.users);
  }

  async getTeamInvitations(ownerId: string): Promise<TeamInvitation[]> {
    return await db.select().from(schema.teamInvitations).where(eq(schema.teamInvitations.invitedBy, ownerId));
  }

  // Permission operations
  async getUserProjectPermissions(userId: string): Promise<UserProjectPermission[]> {
    return [];
  }

  async getUserSpacePermissions(userId: string): Promise<UserSpacePermission[]> {
    return [];
  }

  async updateUserProjectPermissions(userId: string, permissions: number[]): Promise<void> {
    // Implementation placeholder
  }

  async updateUserSpacePermissions(userId: string, permissions: number[]): Promise<void> {
    // Implementation placeholder
  }

  async checkProjectPermission(userId: string, projectId: number): Promise<boolean> {
    return true;
  }

  async checkSpacePermission(userId: string, spaceId: number): Promise<boolean> {
    return true;
  }

  // Discovery field config operations
  async getDiscoveryFieldConfigs(): Promise<DiscoveryFieldConfig[]> {
    return await db
      .select()
      .from(schema.discoveryFieldConfigs)
      .where(eq(schema.discoveryFieldConfigs.isActive, true))
      .orderBy(schema.discoveryFieldConfigs.displayOrder);
  }

  async getDiscoveryFieldConfig(id: number): Promise<DiscoveryFieldConfig | undefined> {
    const [config] = await db
      .select()
      .from(schema.discoveryFieldConfigs)
      .where(eq(schema.discoveryFieldConfigs.id, id));
    return config;
  }

  async createDiscoveryFieldConfig(configData: InsertDiscoveryFieldConfig): Promise<DiscoveryFieldConfig> {
    const [config] = await db
      .insert(schema.discoveryFieldConfigs)
      .values(configData)
      .returning();
    return config;
  }

  async updateDiscoveryFieldConfig(id: number, configData: Partial<InsertDiscoveryFieldConfig>): Promise<DiscoveryFieldConfig> {
    const [config] = await db
      .update(schema.discoveryFieldConfigs)
      .set({ ...configData, updatedAt: new Date() })
      .where(eq(schema.discoveryFieldConfigs.id, id))
      .returning();
    return config;
  }

  async deleteDiscoveryFieldConfig(id: number): Promise<void> {
    await db.delete(schema.discoveryFieldConfigs).where(eq(schema.discoveryFieldConfigs.id, id));
  }
  
  // Discovery tabs operations
  async getDiscoveryTabs(): Promise<DiscoveryTab[]> {
    return await db
      .select()
      .from(schema.discoveryTabs)
      .where(eq(schema.discoveryTabs.isActive, true))
      .orderBy(schema.discoveryTabs.displayOrder);
  }
  
  async getDiscoveryTab(id: number): Promise<DiscoveryTab | undefined> {
    const [tab] = await db
      .select()
      .from(schema.discoveryTabs)
      .where(eq(schema.discoveryTabs.id, id));
    return tab;
  }
  
  async getDiscoveryTabByKey(key: string): Promise<DiscoveryTab | undefined> {
    const [tab] = await db
      .select()
      .from(schema.discoveryTabs)
      .where(eq(schema.discoveryTabs.key, key));
    return tab;
  }
  
  async createDiscoveryTab(tabData: InsertDiscoveryTab): Promise<DiscoveryTab> {
    const [tab] = await db
      .insert(schema.discoveryTabs)
      .values(tabData)
      .returning();
    return tab;
  }
  
  async updateDiscoveryTab(id: number, tabData: Partial<InsertDiscoveryTab>): Promise<DiscoveryTab> {
    const [tab] = await db
      .update(schema.discoveryTabs)
      .set({ ...tabData, updatedAt: new Date() })
      .where(eq(schema.discoveryTabs.id, id))
      .returning();
    return tab;
  }
  
  async deleteDiscoveryTab(id: number): Promise<void> {
    await db.delete(schema.discoveryTabs).where(eq(schema.discoveryTabs.id, id));
  }
  
  // Onboarding tabs operations
  async getOnboardingTabs(): Promise<OnboardingTab[]> {
    return await db
      .select()
      .from(schema.onboardingTabs)
      .where(eq(schema.onboardingTabs.isActive, true))
      .orderBy(schema.onboardingTabs.displayOrder);
  }
  
  async getOnboardingTab(id: number): Promise<OnboardingTab | undefined> {
    const [tab] = await db
      .select()
      .from(schema.onboardingTabs)
      .where(eq(schema.onboardingTabs.id, id));
    return tab;
  }
  
  async getOnboardingTabByKey(key: string): Promise<OnboardingTab | undefined> {
    const [tab] = await db
      .select()
      .from(schema.onboardingTabs)
      .where(eq(schema.onboardingTabs.key, key));
    return tab;
  }
  
  async createOnboardingTab(tabData: InsertOnboardingTab): Promise<OnboardingTab> {
    const [tab] = await db
      .insert(schema.onboardingTabs)
      .values(tabData)
      .returning();
    return tab;
  }
  
  async updateOnboardingTab(id: number, tabData: Partial<InsertOnboardingTab>): Promise<OnboardingTab> {
    const [tab] = await db
      .update(schema.onboardingTabs)
      .set({ ...tabData, updatedAt: new Date() })
      .where(eq(schema.onboardingTabs.id, id))
      .returning();
    return tab;
  }
  
  async deleteOnboardingTab(id: number): Promise<void> {
    await db.delete(schema.onboardingTabs).where(eq(schema.onboardingTabs.id, id));
  }
  
  // Onboarding field config operations
  async getOnboardingFieldConfigs(): Promise<OnboardingFieldConfig[]> {
    return await db
      .select()
      .from(schema.onboardingFieldConfigs)
      .where(eq(schema.onboardingFieldConfigs.isActive, true))
      .orderBy(schema.onboardingFieldConfigs.displayOrder);
  }

  async getOnboardingFieldConfig(id: number): Promise<OnboardingFieldConfig | undefined> {
    const [config] = await db
      .select()
      .from(schema.onboardingFieldConfigs)
      .where(eq(schema.onboardingFieldConfigs.id, id));
    return config;
  }

  async createOnboardingFieldConfig(configData: InsertOnboardingFieldConfig): Promise<OnboardingFieldConfig> {
    const [config] = await db
      .insert(schema.onboardingFieldConfigs)
      .values(configData)
      .returning();
    return config;
  }

  async updateOnboardingFieldConfig(id: number, configData: Partial<InsertOnboardingFieldConfig>): Promise<OnboardingFieldConfig> {
    const [config] = await db
      .update(schema.onboardingFieldConfigs)
      .set({ ...configData, updatedAt: new Date() })
      .where(eq(schema.onboardingFieldConfigs.id, id))
      .returning();
    return config;
  }

  async deleteOnboardingFieldConfig(id: number): Promise<void> {
    await db.delete(schema.onboardingFieldConfigs).where(eq(schema.onboardingFieldConfigs.id, id));
  }
  
  // Custom status operations
  async getCustomStatuses(): Promise<CustomStatus[]> {
    return await db
      .select()
      .from(schema.customStatuses)
      .orderBy(schema.customStatuses.position);
  }

  async getCustomStatus(id: number): Promise<CustomStatus | undefined> {
    const [status] = await db
      .select()
      .from(schema.customStatuses)
      .where(eq(schema.customStatuses.id, id));
    return status;
  }

  async createCustomStatus(statusData: InsertCustomStatus): Promise<CustomStatus> {
    const [status] = await db
      .insert(schema.customStatuses)
      .values(statusData)
      .returning();
    return status;
  }

  async updateCustomStatus(id: number, statusData: Partial<InsertCustomStatus>): Promise<CustomStatus> {
    const [status] = await db
      .update(schema.customStatuses)
      .set({ ...statusData, updatedAt: new Date() })
      .where(eq(schema.customStatuses.id, id))
      .returning();
    return status;
  }

  async deleteCustomStatus(id: number): Promise<void> {
    await db.delete(schema.customStatuses).where(eq(schema.customStatuses.id, id));
  }

  // Email Integration Config operations
  async getEmailIntegrationConfigs(): Promise<EmailIntegrationConfig[]> {
    return await db
      .select()
      .from(schema.emailIntegrationConfigs)
      .orderBy(schema.emailIntegrationConfigs.createdAt);
  }

  async getEmailIntegrationConfig(id: number): Promise<EmailIntegrationConfig | undefined> {
    const [config] = await db
      .select()
      .from(schema.emailIntegrationConfigs)
      .where(eq(schema.emailIntegrationConfigs.id, id));
    return config;
  }

  async getEmailIntegrationConfigByTargetEmail(email: string): Promise<EmailIntegrationConfig | undefined> {
    const [config] = await db
      .select()
      .from(schema.emailIntegrationConfigs)
      .where(eq(schema.emailIntegrationConfigs.targetEmail, email));
    return config;
  }

  async createEmailIntegrationConfig(config: InsertEmailIntegrationConfig): Promise<EmailIntegrationConfig> {
    const [newConfig] = await db
      .insert(schema.emailIntegrationConfigs)
      .values(config)
      .returning();
    return newConfig;
  }

  async updateEmailIntegrationConfig(id: number, config: Partial<InsertEmailIntegrationConfig>): Promise<EmailIntegrationConfig> {
    const [updated] = await db
      .update(schema.emailIntegrationConfigs)
      .set({ ...config, updatedAt: new Date() })
      .where(eq(schema.emailIntegrationConfigs.id, id))
      .returning();
    return updated;
  }

  async deleteEmailIntegrationConfig(id: number): Promise<void> {
    await db.delete(schema.emailIntegrationConfigs).where(eq(schema.emailIntegrationConfigs.id, id));
  }

  async getAdminStats(): Promise<{
    users: number;
    clients: number;
    spaces: number;
    projects: number;
    tasks: number;
    labels: number;
    templates: number;
    products: number;
    customStatuses: number;
    activities: number;
  }> {
    const [usersCount, clientsCount, spacesCount, projectsCount, tasksCount, labelsCount, templatesCount, productsCount, customStatusesCount, activitiesCount] = await Promise.all([
      db.select({ value: count() }).from(schema.users),
      db.select({ value: count() }).from(schema.clients),
      db.select({ value: count() }).from(schema.spaces),
      db.select({ value: count() }).from(schema.projects),
      db.select({ value: count() }).from(schema.tasks),
      db.select({ value: count() }).from(schema.labels),
      db.select({ value: count() }).from(schema.projectTemplates),
      db.select({ value: count() }).from(schema.products),
      db.select({ value: count() }).from(schema.customStatuses),
      db.select({ value: count() }).from(schema.activities)
    ]);

    return {
      users: Number(usersCount[0]?.value ?? 0),
      clients: Number(clientsCount[0]?.value ?? 0),
      spaces: Number(spacesCount[0]?.value ?? 0),
      projects: Number(projectsCount[0]?.value ?? 0),
      tasks: Number(tasksCount[0]?.value ?? 0),
      labels: Number(labelsCount[0]?.value ?? 0),
      templates: Number(templatesCount[0]?.value ?? 0),
      products: Number(productsCount[0]?.value ?? 0),
      customStatuses: Number(customStatusesCount[0]?.value ?? 0),
      activities: Number(activitiesCount[0]?.value ?? 0)
    };
  }

  // ========== KEYWORD STRATEGY BUILDER ==========

  // Keyword Strategy Projects
  async getKeywordStrategyProjects(): Promise<KeywordStrategyProject[]> {
    return await db.select().from(schema.keywordStrategyProjects)
      .orderBy(desc(schema.keywordStrategyProjects.updatedAt));
  }

  async getKeywordStrategyProject(id: number): Promise<KeywordStrategyProject | undefined> {
    const [project] = await db.select().from(schema.keywordStrategyProjects)
      .where(eq(schema.keywordStrategyProjects.id, id));
    return project;
  }

  async createKeywordStrategyProject(data: InsertKeywordStrategyProject): Promise<KeywordStrategyProject> {
    const [project] = await db.insert(schema.keywordStrategyProjects)
      .values(data as typeof schema.keywordStrategyProjects.$inferInsert)
      .returning();
    return project;
  }

  async updateKeywordStrategyProject(id: number, data: Partial<InsertKeywordStrategyProject>): Promise<KeywordStrategyProject | undefined> {
    const [project] = await db.update(schema.keywordStrategyProjects)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.keywordStrategyProjects.id, id))
      .returning();
    return project;
  }

  async deleteKeywordStrategyProject(id: number): Promise<void> {
    await db.delete(schema.keywordStrategyProjects)
      .where(eq(schema.keywordStrategyProjects.id, id));
  }

  // SEO Brief operations
  async getSeoBrief(projectId: number): Promise<SeoBrief | undefined> {
    const [brief] = await db.select().from(schema.seoBriefs).where(eq(schema.seoBriefs.projectId, projectId));
    return brief;
  }

  async createSeoBrief(data: InsertSeoBrief): Promise<SeoBrief> {
    const [brief] = await db.insert(schema.seoBriefs).values(data as typeof schema.seoBriefs.$inferInsert).returning();
    return brief;
  }

  async updateSeoBrief(projectId: number, data: Partial<InsertSeoBrief>): Promise<SeoBrief> {
    const [brief] = await db.update(schema.seoBriefs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.seoBriefs.projectId, projectId))
      .returning();
    return brief;
  }

  // SEO Keywords operations
  async getSeoKeywords(projectId: number): Promise<SeoKeyword[]> {
    return await db.select().from(schema.seoKeywords)
      .where(eq(schema.seoKeywords.projectId, projectId))
      .orderBy(schema.seoKeywords.id);
  }

  async getSeoKeyword(id: number): Promise<SeoKeyword | undefined> {
    const [keyword] = await db.select().from(schema.seoKeywords).where(eq(schema.seoKeywords.id, id));
    return keyword;
  }

  async createSeoKeyword(data: InsertSeoKeyword): Promise<SeoKeyword> {
    const normalized = data.phrase?.toLowerCase().trim();
    const [keyword] = await db.insert(schema.seoKeywords)
      .values({ ...data, normalized } as typeof schema.seoKeywords.$inferInsert)
      .returning();
    return keyword;
  }

  async createSeoKeywordsBulk(keywords: InsertSeoKeyword[]): Promise<SeoKeyword[]> {
    const dataWithNormalized = keywords.map(k => ({
      ...k,
      normalized: k.phrase?.toLowerCase().trim()
    }));
    return await db.insert(schema.seoKeywords)
      .values(dataWithNormalized as (typeof schema.seoKeywords.$inferInsert)[])
      .returning();
  }

  async updateSeoKeyword(id: number, data: Partial<InsertSeoKeyword>): Promise<SeoKeyword> {
    const updateData = { ...data, updatedAt: new Date() };
    if (data.phrase) {
      (updateData as any).normalized = data.phrase.toLowerCase().trim();
    }
    const [keyword] = await db.update(schema.seoKeywords)
      .set(updateData)
      .where(eq(schema.seoKeywords.id, id))
      .returning();
    return keyword;
  }

  async deleteSeoKeyword(id: number): Promise<void> {
    await db.delete(schema.seoKeywords).where(eq(schema.seoKeywords.id, id));
  }

  // Keyword Metrics operations
  async getKeywordMetrics(keywordId: number): Promise<KeywordMetrics | undefined> {
    const [metrics] = await db.select().from(schema.keywordMetrics).where(eq(schema.keywordMetrics.keywordId, keywordId));
    return metrics;
  }

  async upsertKeywordMetrics(data: InsertKeywordMetrics): Promise<KeywordMetrics> {
    const existing = await this.getKeywordMetrics(data.keywordId);
    if (existing) {
      const [updated] = await db.update(schema.keywordMetrics)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(schema.keywordMetrics.keywordId, data.keywordId))
        .returning();
      return updated;
    }
    const [metrics] = await db.insert(schema.keywordMetrics)
      .values(data as typeof schema.keywordMetrics.$inferInsert)
      .returning();
    return metrics;
  }

  // Keyword Intent operations
  async getKeywordIntent(keywordId: number): Promise<KeywordIntent | undefined> {
    const [intent] = await db.select().from(schema.keywordIntents).where(eq(schema.keywordIntents.keywordId, keywordId));
    return intent;
  }

  async upsertKeywordIntent(data: InsertKeywordIntent): Promise<KeywordIntent> {
    const existing = await this.getKeywordIntent(data.keywordId);
    if (existing) {
      const [updated] = await db.update(schema.keywordIntents)
        .set(data)
        .where(eq(schema.keywordIntents.keywordId, data.keywordId))
        .returning();
      return updated;
    }
    const [intent] = await db.insert(schema.keywordIntents)
      .values(data as typeof schema.keywordIntents.$inferInsert)
      .returning();
    return intent;
  }

  // Keyword Clusters operations
  async getKeywordClusters(projectId: number): Promise<KeywordCluster[]> {
    return await db.select().from(schema.keywordClusters)
      .where(eq(schema.keywordClusters.projectId, projectId))
      .orderBy(schema.keywordClusters.position);
  }

  async getKeywordCluster(id: number): Promise<KeywordCluster | undefined> {
    const [cluster] = await db.select().from(schema.keywordClusters).where(eq(schema.keywordClusters.id, id));
    return cluster;
  }

  async createKeywordCluster(data: InsertKeywordCluster): Promise<KeywordCluster> {
    const [cluster] = await db.insert(schema.keywordClusters)
      .values(data as typeof schema.keywordClusters.$inferInsert)
      .returning();
    return cluster;
  }

  async updateKeywordCluster(id: number, data: Partial<InsertKeywordCluster>): Promise<KeywordCluster> {
    const [cluster] = await db.update(schema.keywordClusters)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.keywordClusters.id, id))
      .returning();
    return cluster;
  }

  async deleteKeywordCluster(id: number): Promise<void> {
    await db.delete(schema.clusterKeywords).where(eq(schema.clusterKeywords.clusterId, id));
    await db.delete(schema.keywordClusters).where(eq(schema.keywordClusters.id, id));
  }

  // Cluster Keywords operations
  async getClusterKeywords(clusterId: number): Promise<ClusterKeyword[]> {
    return await db.select().from(schema.clusterKeywords)
      .where(eq(schema.clusterKeywords.clusterId, clusterId))
      .orderBy(schema.clusterKeywords.position);
  }

  async addKeywordToCluster(data: InsertClusterKeyword): Promise<ClusterKeyword> {
    const [relation] = await db.insert(schema.clusterKeywords)
      .values(data as typeof schema.clusterKeywords.$inferInsert)
      .returning();
    return relation;
  }

  async removeKeywordFromCluster(clusterId: number, keywordId: number): Promise<void> {
    await db.delete(schema.clusterKeywords)
      .where(and(
        eq(schema.clusterKeywords.clusterId, clusterId),
        eq(schema.clusterKeywords.keywordId, keywordId)
      ));
  }

  // Score Config operations
  async getScoreConfigs(projectId: number): Promise<ScoreConfig[]> {
    return await db.select().from(schema.scoreConfigs)
      .where(eq(schema.scoreConfigs.projectId, projectId));
  }

  async getScoreConfig(id: number): Promise<ScoreConfig | undefined> {
    const [config] = await db.select().from(schema.scoreConfigs)
      .where(eq(schema.scoreConfigs.id, id));
    return config;
  }

  async getDefaultScoreConfig(projectId: number): Promise<ScoreConfig | undefined> {
    const [config] = await db.select().from(schema.scoreConfigs)
      .where(and(
        eq(schema.scoreConfigs.projectId, projectId),
        eq(schema.scoreConfigs.isDefault, true)
      ));
    return config;
  }

  async createScoreConfig(data: InsertScoreConfig): Promise<ScoreConfig> {
    const [config] = await db.insert(schema.scoreConfigs)
      .values(data as typeof schema.scoreConfigs.$inferInsert)
      .returning();
    return config;
  }

  async updateScoreConfig(id: number, data: Partial<InsertScoreConfig>): Promise<ScoreConfig> {
    const [config] = await db.update(schema.scoreConfigs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.scoreConfigs.id, id))
      .returning();
    return config;
  }

  // Keyword Score operations
  async getKeywordScore(keywordId: number, configId: number): Promise<KeywordScore | undefined> {
    const [score] = await db.select().from(schema.keywordScores)
      .where(and(
        eq(schema.keywordScores.keywordId, keywordId),
        eq(schema.keywordScores.configId, configId)
      ));
    return score;
  }

  async upsertKeywordScore(data: InsertKeywordScore): Promise<KeywordScore> {
    const existing = await this.getKeywordScore(data.keywordId, data.configId);
    if (existing) {
      const [updated] = await db.update(schema.keywordScores)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(schema.keywordScores.id, existing.id))
        .returning();
      return updated;
    }
    const [score] = await db.insert(schema.keywordScores)
      .values(data as typeof schema.keywordScores.$inferInsert)
      .returning();
    return score;
  }

  // Content Brief operations
  async getContentBrief(clusterId: number): Promise<ContentBrief | undefined> {
    const [brief] = await db.select().from(schema.contentBriefs).where(eq(schema.contentBriefs.clusterId, clusterId));
    return brief;
  }

  async createContentBrief(data: InsertContentBrief): Promise<ContentBrief> {
    const [brief] = await db.insert(schema.contentBriefs)
      .values(data as typeof schema.contentBriefs.$inferInsert)
      .returning();
    return brief;
  }

  async updateContentBrief(id: number, data: Partial<InsertContentBrief>): Promise<ContentBrief> {
    const [brief] = await db.update(schema.contentBriefs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.contentBriefs.id, id))
      .returning();
    return brief;
  }

  // Roadmap Item operations
  async getRoadmapItems(projectId: number): Promise<RoadmapItem[]> {
    return await db.select().from(schema.roadmapItems)
      .where(eq(schema.roadmapItems.projectId, projectId))
      .orderBy(schema.roadmapItems.priority);
  }

  async getRoadmapItem(id: number): Promise<RoadmapItem | undefined> {
    const [item] = await db.select().from(schema.roadmapItems).where(eq(schema.roadmapItems.id, id));
    return item;
  }

  async createRoadmapItem(data: InsertRoadmapItem): Promise<RoadmapItem> {
    const [item] = await db.insert(schema.roadmapItems)
      .values(data as typeof schema.roadmapItems.$inferInsert)
      .returning();
    return item;
  }

  async updateRoadmapItem(id: number, data: Partial<InsertRoadmapItem>): Promise<RoadmapItem> {
    const [item] = await db.update(schema.roadmapItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.roadmapItems.id, id))
      .returning();
    return item;
  }

  async deleteRoadmapItem(id: number): Promise<void> {
    await db.delete(schema.roadmapItems).where(eq(schema.roadmapItems.id, id));
  }

  // Pipeline State operations
  async getPipelineState(projectId: number): Promise<KeywordPipelineState | undefined> {
    const [state] = await db.select().from(schema.keywordPipelineState)
      .where(eq(schema.keywordPipelineState.projectId, projectId));
    return state;
  }

  async upsertPipelineState(data: InsertKeywordPipelineState): Promise<KeywordPipelineState> {
    const existing = await this.getPipelineState(data.projectId);
    if (existing) {
      const [updated] = await db.update(schema.keywordPipelineState)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(schema.keywordPipelineState.projectId, data.projectId))
        .returning();
      return updated;
    }
    const [state] = await db.insert(schema.keywordPipelineState)
      .values(data as typeof schema.keywordPipelineState.$inferInsert)
      .returning();
    return state;
  }
}

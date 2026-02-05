import {
  users,
  projects,
  tasks,
  comments,
  commentAttachments,
  files,
  taskDocuments,
  labels,
  taskLabels,
  activities,
  clients,
  products,
  clientProducts,
  emailIntegration,
  emailIntegrationConfigs,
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
  type CommentAttachment,
  type InsertCommentAttachment,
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
  type EmailIntegrationConfig,
  type InsertEmailIntegrationConfig,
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
  type DiscoveryTab,
  type InsertDiscoveryTab,
  type DiscoveryFieldConfig,
  type InsertDiscoveryFieldConfig,
  type OnboardingTab,
  type InsertOnboardingTab,
  type OnboardingFieldConfig,
  type InsertOnboardingFieldConfig,
  type TaskDocument,
  type InsertTaskDocument,
} from "@shared/schema";

export interface IStorage {
  // User operations - required for Replit Auth
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, user: Partial<UpsertUser>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  getUserByEmail(email: string): Promise<User | undefined>;
  updateUserReplitId(oldId: string, newId: string): Promise<void>;
  
  // Team invitation operations
  createTeamInvitation(invitation: InsertTeamInvitation): Promise<TeamInvitation>;
  getTeamInvitations(ownerId: string): Promise<TeamInvitation[]>;
  getTeamInvitationByToken(token: string): Promise<TeamInvitation | undefined>;
  updateTeamInvitation(id: number, invitation: Partial<InsertTeamInvitation>): Promise<TeamInvitation>;
  deleteTeamInvitation(id: number): Promise<void>;
  
  // Space operations
  getSpaces(userId: string, isAdmin?: boolean): Promise<Space[]>;
  getSpace(id: number): Promise<Space | undefined>;
  getSpaceWithProjects(id: number): Promise<SpaceWithProjects | undefined>;
  createSpace(space: InsertSpace): Promise<Space>;
  updateSpace(id: number, space: Partial<InsertSpace>): Promise<Space>;
  deleteSpace(id: number): Promise<void>;
  
  // Project operations
  getProjects(userId: string, isAdmin?: boolean): Promise<Project[]>;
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
  getTasksByAssignee(userId: string): Promise<TaskWithDetails[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: number, task: Partial<InsertTask>): Promise<Task>;
  reorderTasks(items: Array<{id: number, parentTaskId: number | null, position: number}>): Promise<void>;
  deleteTask(id: number): Promise<void>;
  updateProjectTasksClient(projectId: number, clientId: number | null): Promise<void>;
  assignTaskToClient(taskId: number, clientId: number): Promise<void>;
  removeTaskFromClient(taskId: number): Promise<void>;
  
  // Comment operations (polymorphic - supports projects, tasks, subtasks)
  getComments(entityType: string, entityId: number): Promise<Comment[]>;
  getCommentById(id: number): Promise<Comment | null>;
  createComment(comment: InsertComment): Promise<Comment>;
  deleteComment(id: number): Promise<void>;
  updateComment(id: number, comment: Partial<InsertComment>): Promise<Comment>;
  
  // Comment attachment operations
  getCommentAttachments(commentId: number): Promise<CommentAttachment[]>;
  createCommentAttachment(attachment: InsertCommentAttachment): Promise<CommentAttachment>;
  deleteCommentAttachment(id: number): Promise<void>;
  
  // File operations
  getFiles(taskId: number): Promise<File[]>;
  createFile(file: InsertFile): Promise<File>;
  deleteFile(id: number): Promise<void>;
  
  // Task document operations (local documents attached to tasks)
  getTaskDocuments(taskId: number): Promise<TaskDocument[]>;
  getTaskDocument(id: number): Promise<TaskDocument | undefined>;
  createTaskDocument(doc: InsertTaskDocument): Promise<TaskDocument>;
  updateTaskDocument(id: number, doc: Partial<InsertTaskDocument>): Promise<TaskDocument | undefined>;
  deleteTaskDocument(id: number): Promise<void>;
  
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
  getClients(userId: string, isAdmin?: boolean): Promise<Client[]>;
  getClient(id: number): Promise<Client | undefined>;
  getClientWithProducts(id: number): Promise<ClientWithProducts | undefined>;
  getClientWithProjects(id: number): Promise<ClientWithProjects | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: number, client: Partial<InsertClient>): Promise<Client>;
  deleteClient(id: number): Promise<void>;
  
  // Product operations
  getProducts(userId: string, isAdmin?: boolean): Promise<Product[]>;
  getProduct(id: number): Promise<Product | undefined>;
  getProductWithClients(id: number): Promise<ProductWithClients | undefined>;
  createProduct(product: InsertProduct): Promise<Product>;
  updateProduct(id: number, product: Partial<InsertProduct>): Promise<Product>;
  deleteProduct(id: number): Promise<void>;
  
  // Client-Product operations
  assignProductToClient(clientId: number, productId: number, notes?: string): Promise<void>;
  removeProductFromClient(clientId: number, productId: number): Promise<void>;
  getClientProducts(clientId: number): Promise<(Product & { notes?: string })[]>;
  getProductClients(productId: number): Promise<Client[]>;
  
  // Email integration operations
  createEmailIntegration(email: InsertEmailIntegration): Promise<EmailIntegration>;
  getEmailIntegrations(): Promise<EmailIntegration[]>;
  getEmailIntegrationById(id: number): Promise<EmailIntegration | undefined>;
  updateEmailIntegration(id: number, data: Partial<InsertEmailIntegration>): Promise<EmailIntegration>;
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
  
  // Discovery field config operations
  getDiscoveryFieldConfigs(): Promise<DiscoveryFieldConfig[]>;
  getDiscoveryFieldConfig(id: number): Promise<DiscoveryFieldConfig | undefined>;
  createDiscoveryFieldConfig(config: InsertDiscoveryFieldConfig): Promise<DiscoveryFieldConfig>;
  updateDiscoveryFieldConfig(id: number, config: Partial<InsertDiscoveryFieldConfig>): Promise<DiscoveryFieldConfig>;
  deleteDiscoveryFieldConfig(id: number): Promise<void>;
  
  // Discovery tabs operations
  getDiscoveryTabs(): Promise<DiscoveryTab[]>;
  getDiscoveryTab(id: number): Promise<DiscoveryTab | undefined>;
  getDiscoveryTabByKey(key: string): Promise<DiscoveryTab | undefined>;
  createDiscoveryTab(tab: InsertDiscoveryTab): Promise<DiscoveryTab>;
  updateDiscoveryTab(id: number, tab: Partial<InsertDiscoveryTab>): Promise<DiscoveryTab>;
  deleteDiscoveryTab(id: number): Promise<void>;
  
  // Onboarding tabs operations
  getOnboardingTabs(): Promise<OnboardingTab[]>;
  getOnboardingTab(id: number): Promise<OnboardingTab | undefined>;
  getOnboardingTabByKey(key: string): Promise<OnboardingTab | undefined>;
  createOnboardingTab(tab: InsertOnboardingTab): Promise<OnboardingTab>;
  updateOnboardingTab(id: number, tab: Partial<InsertOnboardingTab>): Promise<OnboardingTab>;
  deleteOnboardingTab(id: number): Promise<void>;
  
  // Onboarding field config operations
  getOnboardingFieldConfigs(): Promise<OnboardingFieldConfig[]>;
  getOnboardingFieldConfig(id: number): Promise<OnboardingFieldConfig | undefined>;
  createOnboardingFieldConfig(config: InsertOnboardingFieldConfig): Promise<OnboardingFieldConfig>;
  updateOnboardingFieldConfig(id: number, config: Partial<InsertOnboardingFieldConfig>): Promise<OnboardingFieldConfig>;
  deleteOnboardingFieldConfig(id: number): Promise<void>;
  
  // Custom status operations
  getCustomStatuses(): Promise<CustomStatus[]>;
  getCustomStatus(id: number): Promise<CustomStatus | undefined>;
  createCustomStatus(status: InsertCustomStatus): Promise<CustomStatus>;
  updateCustomStatus(id: number, status: Partial<InsertCustomStatus>): Promise<CustomStatus>;
  deleteCustomStatus(id: number): Promise<void>;
  
  // Email integration config operations
  getEmailIntegrationConfigs(): Promise<EmailIntegrationConfig[]>;
  getEmailIntegrationConfig(id: number): Promise<EmailIntegrationConfig | undefined>;
  getEmailIntegrationConfigByTargetEmail(email: string): Promise<EmailIntegrationConfig | undefined>;
  createEmailIntegrationConfig(config: InsertEmailIntegrationConfig): Promise<EmailIntegrationConfig>;
  updateEmailIntegrationConfig(id: number, config: Partial<InsertEmailIntegrationConfig>): Promise<EmailIntegrationConfig>;
  deleteEmailIntegrationConfig(id: number): Promise<void>;
  
  // Processed emails tracking
  checkEmailProcessed(messageId: string): Promise<boolean>;
  markEmailAsProcessed(data: { messageId: string; emailIntegrationConfigId: number; taskId: number; fromEmail: string; subject: string }): Promise<void>;
  
  // Admin statistics
  getAdminStats(): Promise<{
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
  }>;
}

// Import and export DatabaseStorage
import { DatabaseStorage } from './db';
export const storage = new DatabaseStorage();
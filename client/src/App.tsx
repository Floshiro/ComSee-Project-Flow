import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/Layout";
import { AuthProvider, useAuth } from "@/hooks/useAuth.tsx";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import Clients from "@/pages/Clients";
import ClientDetail from "@/pages/ClientDetail";
import Products from "@/pages/Products";
import Calendar from "@/pages/Calendar";
import { Spaces } from "@/pages/Spaces";
import SpaceDetail from "@/pages/SpaceDetail";
import ProjectDetail from "@/pages/ProjectDetail";
import { Lists } from "@/pages/Lists";
import MyTasks from "@/pages/MyTasks";
import TasksTable from "@/pages/TasksTable";
import WebhookIntegration from "@/pages/WebhookIntegration";
import WebhookAdministration from "@/pages/WebhookAdministration";
import StatusManager from "@/pages/StatusManager";
import DiscoveryFieldsAdmin from "@/pages/DiscoveryFieldsAdmin";
import OnboardingTabsAdmin from "@/pages/OnboardingTabsAdmin";
import ProjectTemplates from "@/pages/ProjectTemplates";
import ClientLifecycle from "@/pages/ClientLifecycle";
import ClientDocuments from "@/pages/ClientDocuments";
import EmailToTaskIntegration from "@/pages/EmailToTaskIntegration";
import EmailIntegrations from "@/pages/EmailIntegrations";
import SeoContent from "@/pages/SeoContent";
import SecureVault from "@/pages/SecureVault";
import InviteAccept from "@/pages/InviteAccept";
import Team from "@/pages/Team";
import Login from "@/pages/Login";
import NotFound from "@/pages/not-found";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminSpaces from "@/pages/admin/AdminSpaces";
import AdminClients from "@/pages/admin/AdminClients";
import AdminProjects from "@/pages/admin/AdminProjects";
import AdminUsers from "@/pages/admin/AdminUsers";
import AdminTasks from "@/pages/admin/AdminTasks";
import AdminCustomStatuses from "@/pages/admin/AdminCustomStatuses";
import AdminProducts from "@/pages/admin/AdminProducts";
import AdminLabels from "@/pages/admin/AdminLabels";
import AdminSchemaBuilder from "@/pages/admin/AdminSchemaBuilder";
import MenuAdministration from "@/pages/MenuAdministration";
import UserMenuPermissions from "@/pages/UserMenuPermissions";
import GoogleAdsTracking from "@/pages/GoogleAdsTracking";
import SocialAdsTracking from "@/pages/SocialAdsTracking";
import AuditSeo from "@/pages/AuditSeo";
import WireframeBuilder from "@/pages/WireframeBuilder";
import ContentWorkflow from "@/pages/ContentWorkflow";
import KeywordStrategy from "@/pages/KeywordStrategy";
import PublicationManager from "@/pages/PublicationManager";
import PublicationNotifications from "@/pages/PublicationNotifications";
import AiPromptsAdmin from "@/pages/AiPromptsAdmin";
import ImagePromptsAdmin from "@/pages/ImagePromptsAdmin";
import SavEmailAdmin from "@/pages/SavEmailAdmin";
import BacklinksManager from "@/pages/BacklinksManager";
import AutomationBuilder from "@/pages/AutomationBuilder";
import SeoAnalytics from "@/pages/SeoAnalytics";
import WordPressManager from "@/pages/WordPressManager";
import DrvAdmin from "@/pages/DrvAdmin";
import RankTracker from "@/pages/RankTracker";
import BatchImageGenerator from "@/pages/BatchImageGenerator";
import ImageStudio from "@/pages/ImageStudio";
import ApiKeysAdmin from "@/pages/ApiKeysAdmin";
import DocumentEditor from "@/pages/DocumentEditor";
import AnalyticsIntelligence from "@/pages/AnalyticsIntelligence";
import Configuration from "@/pages/Configuration";
import ChecklistQualite from "@/pages/ChecklistQualite";
import McpDocs from "@/pages/McpDocs";

function Router() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <Switch>
        <Route path="/invite/:invitationId" component={InviteAccept} />
        <Route component={Landing} />
      </Switch>
    );
  }

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/spaces" component={Spaces} />
        <Route path="/spaces/:spaceId" component={SpaceDetail} />
        <Route path="/projects/:projectId" component={ProjectDetail} />
        <Route path="/projects/:projectId/lists" component={Lists} />
        <Route path="/projects/:projectId/lists/:listId" component={Dashboard} />
        <Route path="/tasks" component={MyTasks} />
        <Route path="/tasks-table" component={TasksTable} />
        <Route path="/calendar" component={Calendar} />
        <Route path="/team" component={Team} />
        <Route path="/clients" component={Clients} />
        <Route path="/clients/:id" component={ClientDetail} />
        <Route path="/products" component={Products} />
        <Route path="/seo-content" component={SeoContent} />
        <Route path="/secure-vault" component={SecureVault} />
        <Route path="/webhook-integration" component={WebhookIntegration} />
        <Route path="/webhook-administration" component={WebhookAdministration} />
        <Route path="/status-manager" component={StatusManager} />
        <Route path="/discovery-fields-admin" component={DiscoveryFieldsAdmin} />
        <Route path="/onboarding-tabs-admin" component={OnboardingTabsAdmin} />
        <Route path="/project-templates" component={ProjectTemplates} />
        <Route path="/client-lifecycle" component={ClientLifecycle} />
        <Route path="/client-documents" component={ClientDocuments} />
        <Route path="/email-to-task" component={EmailToTaskIntegration} />
        <Route path="/email-integrations" component={EmailIntegrations} />
        <Route path="/invite/:invitationId" component={InviteAccept} />
        <Route path="/landing" component={Landing} />
        <Route path="/admin" component={AdminDashboard} />
        <Route path="/admin/spaces" component={AdminSpaces} />
        <Route path="/admin/clients" component={AdminClients} />
        <Route path="/admin/projects" component={AdminProjects} />
        <Route path="/admin/users" component={AdminUsers} />
        <Route path="/admin/tasks" component={AdminTasks} />
        <Route path="/admin/custom-statuses" component={AdminCustomStatuses} />
        <Route path="/admin/products" component={AdminProducts} />
        <Route path="/admin/labels" component={AdminLabels} />
        <Route path="/admin/schema-builder" component={AdminSchemaBuilder} />
        <Route path="/menu-administration" component={MenuAdministration} />
        <Route path="/admin/menu" component={MenuAdministration} />
        <Route path="/admin/user-menu-permissions" component={UserMenuPermissions} />
        <Route path="/google-ads-tracking" component={GoogleAdsTracking} />
        <Route path="/social-ads-tracking" component={SocialAdsTracking} />
        <Route path="/audit-seo" component={AuditSeo} />
        <Route path="/wireframe" component={WireframeBuilder} />
        <Route path="/wireframe/:id" component={WireframeBuilder} />
        <Route path="/content-workflow" component={ContentWorkflow} />
        <Route path="/content-workflow/:auditId" component={ContentWorkflow} />
        <Route path="/keyword-strategy" component={KeywordStrategy} />
        <Route path="/keyword-strategy/:projectId" component={KeywordStrategy} />
        <Route path="/strategie-mots-cles" component={KeywordStrategy} />
        <Route path="/strategie-mots-cles/:projectId" component={KeywordStrategy} />
        <Route path="/publication-manager" component={PublicationManager} />
        <Route path="/publication-notifications" component={PublicationNotifications} />
        <Route path="/admin/ai-prompts" component={AiPromptsAdmin} />
        <Route path="/admin/image-prompts" component={ImagePromptsAdmin} />
        <Route path="/admin/sav-emails" component={SavEmailAdmin} />
        <Route path="/backlinks" component={BacklinksManager} />
        <Route path="/automation" component={AutomationBuilder} />
        <Route path="/seo-analytics" component={SeoAnalytics} />
        <Route path="/rank-tracker" component={RankTracker} />
        <Route path="/wordpress-manager" component={WordPressManager} />
        <Route path="/admin/drv" component={DrvAdmin} />
        <Route path="/admin/api-keys" component={ApiKeysAdmin} />
        <Route path="/batch-image-generator" component={BatchImageGenerator} />
        <Route path="/image-prompts" component={BatchImageGenerator} />
        <Route path="/image-studio" component={ImageStudio} />
        <Route path="/documents/:id" component={DocumentEditor} />
        <Route path="/analytics-intelligence" component={AnalyticsIntelligence} />
        <Route path="/configuration" component={Configuration} />
        <Route path="/checklist-qualite" component={ChecklistQualite} />
        <Route path="/mcp-docs" component={McpDocs} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;

import { useLocation, useSearch } from "wouter";
import {
  Settings,
  Key,
  Users,
  Shield,
  FolderOpen,
  Mail,
  MailCheck,
  Webhook,
  Zap,
  Menu,
  MessageSquare,
  Sliders,
  CalendarCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

import ApiKeysAdmin from "@/pages/ApiKeysAdmin";
import Team from "@/pages/Team";
import AdminDashboard from "@/pages/AdminDashboard";
import ProjectTemplates from "@/pages/ProjectTemplates";
import StatusManager from "@/pages/StatusManager";
import EmailIntegrations from "@/pages/EmailIntegrations";
import SavEmailAdmin from "@/pages/SavEmailAdmin";
import WebhookAdministration from "@/pages/WebhookAdministration";
import AutomationBuilder from "@/pages/AutomationBuilder";
import MenuAdministration from "@/pages/MenuAdministration";
import AiPromptsAdmin from "@/pages/AiPromptsAdmin";
import DiscoveryFieldsAdmin from "@/pages/DiscoveryFieldsAdmin";
import OnboardingTabsAdmin from "@/pages/OnboardingTabsAdmin";
import DrvAdmin from "@/pages/DrvAdmin";

const tabs = [
  { id: "api-keys", label: "Clé API", icon: Key, component: ApiKeysAdmin },
  { id: "equipe", label: "Équipe", icon: Users, component: Team },
  { id: "admin-dashboard", label: "Dashboard Admin", icon: Shield, component: AdminDashboard },
  { id: "modeles-projets", label: "Modèles de Projets", icon: FolderOpen, component: ProjectTemplates },
  { id: "statuts", label: "Gestion des Statuts", icon: Settings, component: StatusManager },
  { id: "email-integrations", label: "Intégrations Email", icon: Mail, component: EmailIntegrations },
  { id: "sav-emails", label: "Emails SAV", icon: MailCheck, component: SavEmailAdmin },
  { id: "webhooks", label: "Administration Webhooks", icon: Webhook, component: WebhookAdministration },
  { id: "automatisations", label: "Automatisations", icon: Zap, component: AutomationBuilder },
  { id: "menu", label: "Gestion du Menu", icon: Menu, component: MenuAdministration },
  { id: "prompts-chatgpt", label: "Prompts ChatGPT", icon: MessageSquare, component: AiPromptsAdmin },
  { id: "decouverte", label: "Config. Découverte", icon: Sliders, component: DiscoveryFieldsAdmin },
  { id: "onboarding", label: "Config. Onboarding", icon: Sliders, component: OnboardingTabsAdmin },
  { id: "drv", label: "Gestion DRV", icon: CalendarCheck, component: DrvAdmin },
];

export default function Configuration() {
  const search = useSearch();
  const [, setLocation] = useLocation();

  const params = new URLSearchParams(search);
  const tabParam = params.get("tab");
  const activeTab = tabs.find((t) => t.id === tabParam)?.id || tabs[0].id;

  const setActiveTab = (tabId: string) => {
    setLocation(`/configuration?tab=${tabId}`, { replace: true });
  };

  const activeTabConfig = tabs.find((t) => t.id === activeTab)!;
  const ActiveComponent = activeTabConfig.component;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center gap-3 px-6 pt-6 pb-4 border-b border-border bg-background">
        <Settings className="h-7 w-7 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-foreground">Configuration</h1>
          <p className="text-sm text-muted-foreground">
            Gérez tous les paramètres de votre plateforme
          </p>
        </div>
      </div>

      <div className="md:hidden border-b border-border bg-background">
        <ScrollArea className="w-full">
          <div className="flex gap-1 p-2 min-w-max">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors",
                    activeTab === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <aside className="hidden md:flex flex-col w-64 border-r border-border bg-muted/30 shrink-0">
          <ScrollArea className="flex-1">
            <nav className="flex flex-col gap-1 p-3">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left w-full",
                      activeTab === tab.id
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </ScrollArea>
        </aside>

        <main className="flex-1 overflow-auto">
          <ActiveComponent />
        </main>
      </div>
    </div>
  );
}
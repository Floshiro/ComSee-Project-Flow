import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import Clients from "@/pages/Clients";
import Products from "@/pages/Products";
import Calendar from "@/pages/Calendar";
import { Spaces } from "@/pages/Spaces";
import SpaceDetail from "@/pages/SpaceDetail";
import ProjectDetail from "@/pages/ProjectDetail";
import { Lists } from "@/pages/Lists";
import MyTasks from "@/pages/MyTasks";
import EmailIntegration from "@/pages/EmailIntegration";
import InviteAccept from "@/pages/InviteAccept";
import Team from "@/pages/Team";
import NotFound from "@/pages/not-found";

function Router() {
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
        <Route path="/calendar" component={Calendar} />
        <Route path="/team" component={Team} />
        <Route path="/clients" component={Clients} />
        <Route path="/products" component={Products} />
        <Route path="/email-integration" component={EmailIntegration} />
        <Route path="/invite/:invitationId" component={InviteAccept} />
        <Route path="/landing" component={Landing} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FolderOpen, CheckSquare, Users, Calendar, BarChart, Shield } from "lucide-react";

export default function Landing() {
  const features = [
    {
      icon: FolderOpen,
      title: "Project Management",
      description: "Organize your projects with hierarchical structure and custom workflows"
    },
    {
      icon: CheckSquare,
      title: "Task Management",
      description: "Create, assign, and track tasks with multiple priority levels and statuses"
    },
    {
      icon: Users,
      title: "Team Collaboration",
      description: "Work together with real-time updates, comments, and file sharing"
    },
    {
      icon: Calendar,
      title: "Multiple Views",
      description: "Switch between list, Kanban board, and calendar views"
    },
    {
      icon: BarChart,
      title: "Activity Tracking",
      description: "Monitor project progress with detailed activity logs and insights"
    },
    {
      icon: Shield,
      title: "Role-Based Access",
      description: "Secure access control with admin, collaborator, and client roles"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-accent">
      {/* Header */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <FolderOpen className="h-8 w-8 text-primary" />
              <h1 className="text-2xl font-bold text-foreground">ProjectFlow</h1>
            </div>
            <Button onClick={() => window.location.href = "/api/login"}>
              Get Started
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-5xl font-bold text-foreground mb-6">
            Streamline Your Project Management
          </h2>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            A comprehensive project management platform that helps teams collaborate effectively, 
            track progress, and deliver projects on time.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              size="lg" 
              onClick={() => window.location.href = "/api/login"}
              className="text-lg px-8 py-4"
            >
              Start Managing Projects
            </Button>
            <Button 
              variant="outline" 
              size="lg" 
              className="text-lg px-8 py-4"
            >
              Learn More
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h3 className="text-3xl font-bold text-foreground mb-4">
              Everything You Need to Manage Projects
            </h3>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              From task management to team collaboration, ProjectFlow provides all the tools 
              you need to keep your projects on track.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature) => (
              <Card key={feature.title} className="border-border hover:shadow-lg transition-shadow">
                <CardHeader>
                  <feature.icon className="h-10 w-10 text-primary mb-4" />
                  <CardTitle className="text-foreground">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{feature.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="container mx-auto px-4 text-center">
          <h3 className="text-3xl font-bold text-foreground mb-4">
            Ready to Transform Your Project Management?
          </h3>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Join thousands of teams who trust ProjectFlow to deliver their projects successfully.
          </p>
          <Button 
            size="lg" 
            onClick={() => window.location.href = "/api/login"}
            className="text-lg px-8 py-4"
          >
            Get Started Now
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <FolderOpen className="h-6 w-6 text-primary" />
              <span className="text-sm text-muted-foreground">© 2024 ProjectFlow. All rights reserved.</span>
            </div>
            <div className="flex space-x-6">
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground">Privacy</a>
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground">Terms</a>
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground">Support</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

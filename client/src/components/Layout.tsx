import { ReactNode } from "react";
import { useLocation } from "wouter";
import { Sidebar } from "@/components/Sidebar";
import { SectionTabs } from "@/components/SectionTabs";
import { GlobalTimeTracker } from "@/components/TimeTracker";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const isFullPage = location.startsWith("/documents/");

  if (isFullPage) {
    return (
      <div className="min-h-screen bg-background">
        {children}
        <GlobalTimeTracker />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      <Sidebar currentPath={location} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <SectionTabs currentPath={location} />
        {children}
      </div>
      <GlobalTimeTracker />
    </div>
  );
}

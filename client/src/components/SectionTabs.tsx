import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import * as Icons from "lucide-react";
import type { MenuItem } from "@shared/schema";

interface SectionTabsProps {
  currentPath: string;
}

export function SectionTabs({ currentPath }: SectionTabsProps) {
  const { data: menuItems = [] } = useQuery<(MenuItem & { children?: MenuItem[] })[]>({
    queryKey: ["/api/menu-items"],
    retry: false,
  });

  const sections = menuItems.filter(item => item.type === "section");

  const activeSection = sections.find(section =>
    section.children?.some(child => child.path === currentPath)
  );

  if (!activeSection || !activeSection.children || activeSection.children.length === 0) {
    return null;
  }

  const getIconComponent = (iconName: string) => {
    const Icon = Icons[iconName as keyof typeof Icons];
    return (Icon || Icons.Circle) as React.ElementType;
  };

  return (
    <div className="border-b border-gray-200 bg-white px-6">
      <div className="flex items-center gap-1 overflow-x-auto">
        {activeSection.children.map(child => {
          const ChildIcon = getIconComponent(child.icon);
          const isActive = currentPath === child.path;
          return (
            <Link key={child.id} href={child.path || "#"}>
              <div
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                  isActive
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
                }`}
              >
                <ChildIcon className="w-4 h-4" />
                {child.label}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

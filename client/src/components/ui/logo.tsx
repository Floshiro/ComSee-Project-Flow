import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

export function Logo({ className, size = "md", showText = true }: LogoProps) {
  const sizeClasses = {
    sm: "w-6 h-6",
    md: "w-8 h-8", 
    lg: "w-12 h-12"
  };

  const textSizeClasses = {
    sm: "text-sm",
    md: "text-lg",
    lg: "text-2xl"
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className={cn("relative flex items-center justify-center", sizeClasses[size])}>
        <img 
          src="@assets/cropped-Design-sans-titre-2023-10-19T100036.844-e1704272345439_1753178336182.png"
          alt="ProjectFlow Logo"
          className="w-full h-full object-contain"
        />
      </div>
      
      {showText && (
        <span className={cn(
          "font-bold bg-gradient-to-r from-[hsl(var(--brand-blue))] via-[hsl(var(--brand-coral))] to-[hsl(var(--brand-pink))] bg-clip-text text-transparent",
          textSizeClasses[size]
        )}>
          ProjectFlow
        </span>
      )}
    </div>
  );
}
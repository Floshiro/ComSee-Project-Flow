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
      <div className={cn("relative flex items-center justify-center rounded-lg", sizeClasses[size])}>
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          {/* Background circle with gradient */}
          <defs>
            <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="hsl(283, 39%, 53%)" />
              <stop offset="50%" stopColor="hsl(207, 90%, 54%)" />
              <stop offset="100%" stopColor="hsl(159, 100%, 35%)" />
            </linearGradient>
          </defs>
          
          <circle cx="16" cy="16" r="14" fill="url(#logoGradient)" />
          
          {/* Letter P stylized */}
          <path
            d="M10 8v16h3v-6h4c3.3 0 6-2.7 6-6s-2.7-6-6-6h-7zm3 3h4c1.7 0 3 1.3 3 3s-1.3 3-3 3h-4v-6z"
            fill="white"
          />
          
          {/* Small dot accent */}
          <circle cx="22" cy="10" r="2" fill="hsl(25, 95%, 53%)" />
        </svg>
      </div>
      
      {showText && (
        <span className={cn(
          "font-bold bg-gradient-to-r from-[hsl(283,39%,53%)] via-[hsl(207,90%,54%)] to-[hsl(159,100%,35%)] bg-clip-text text-transparent",
          textSizeClasses[size]
        )}>
          ProjectFlow
        </span>
      )}
    </div>
  );
}
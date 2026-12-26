import * as React from "react";
import { cn } from "@/lib/utils";

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function PageContainer({ children, className, ...props }: PageContainerProps) {
  return (
    <div
      className={cn("mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-8 py-6 space-y-6", className)}
      {...props}
    >
      {children}
    </div>
  );
}

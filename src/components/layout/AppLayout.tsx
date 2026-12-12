import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import Navbar from "./Navbar";

interface AppLayoutProps {
  children: ReactNode;
  className?: string;
}

const AppLayout = ({ children, className }: AppLayoutProps) => (
  <div className="flex min-h-screen flex-col bg-background text-foreground">
    <Navbar />
    <main className={cn("container mx-auto flex-1 px-4 py-8", className)}>{children}</main>
    <footer className="border-t">
      <div className="container mx-auto flex h-14 items-center justify-between px-4 text-sm text-muted-foreground">
        <span>&copy; {new Date().getFullYear()} Fixathon</span>
        <span>Built at Norrsken</span>
      </div>
    </footer>
  </div>
);

export default AppLayout;

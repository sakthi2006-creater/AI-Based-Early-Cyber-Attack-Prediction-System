import { useNavigate } from "react-router-dom";
import { ChevronDown, GitBranch, LogIn, LogOut, Settings, ShieldCheck, Users } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu() {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label="Operator profile and administration menu"
          className="h-9 gap-2.5 border-transparent bg-transparent hover:bg-[#14223B] px-2 rounded-full"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#2B59D9] to-[#1A357A] border border-[#4E79FF]/50 text-[#EDF2FA] text-[13px] font-semibold">
            {(isAuthenticated && user ? user.display_name : "Analyst").charAt(0).toUpperCase()}
          </span>
          <span className="hidden xl:inline text-[13px] font-medium text-[#EDF2FA]">
            {isAuthenticated && user ? user.display_name : "Demo Session"}
          </span>
          <ChevronDown className="hidden xl:inline h-3.5 w-3.5 text-[#A3ADC0]" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 border-border bg-card text-card-foreground">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            {isAuthenticated && user ? (
              <>
                <p className="text-xs font-semibold text-foreground">{user.display_name}</p>
                <p className="text-[11px] font-mono text-cs-electric">{user.role}</p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-foreground">Unauthenticated Session</p>
                <p className="text-[11px] font-mono text-muted-foreground">
                  Demo mode — sign in for persistence
                </p>
              </>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate("/administration")}>
          <Users className="mr-2 h-4 w-4 text-cs-electric" aria-hidden="true" />
          <span>User Management</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/administration/settings")}>
          <Settings className="mr-2 h-4 w-4 text-cs-electric" aria-hidden="true" />
          <span>System Settings</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/administration/audit-logs")}>
          <GitBranch className="mr-2 h-4 w-4 text-cs-electric" aria-hidden="true" />
          <span>Audit Logs</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {isAuthenticated ? (
          <DropdownMenuItem onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4 text-cs-red" aria-hidden="true" />
            <span>Sign Out</span>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => navigate("/login")}>
            <LogIn className="mr-2 h-4 w-4 text-cs-mint" aria-hidden="true" />
            <span>Sign In</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5 flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-cs-blue shrink-0" aria-hidden="true" />
          <span>Theme: Midnight Navy (Locked)</span>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md w-full rounded-lg border border-border bg-card p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-cs-red/40 bg-cs-crimson/15 text-cs-red">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground telemetry-num">404</h1>
        <p className="text-sm text-muted-foreground">
          The requested route <code className="font-mono text-foreground">{location.pathname}</code> does not exist.
        </p>
        <Button asChild variant="default">
          <Link to="/">Return to Command View</Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;

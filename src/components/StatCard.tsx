import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  variant?: "blue" | "green" | "red" | "orange";
}

const variants = {
  blue: "border-cs-blue/35 hover:border-cs-electric/55",
  green: "border-cs-mint/35 hover:border-cs-mint/55",
  red: "border-cs-red/35 hover:border-cs-red/55",
  orange: "border-cs-amber/35 hover:border-cs-amber/55",
};

const iconVariants = {
  blue: "text-cs-electric",
  green: "text-cs-mint",
  red: "text-cs-red",
  orange: "text-cs-amber",
};

export function StatCard({ title, value, icon: Icon, trend, variant = "blue" }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`rounded-lg border bg-card p-5 transition-colors ${variants[variant]}`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{title}</span>
        <Icon className={`h-4 w-4 ${iconVariants[variant]}`} aria-hidden="true" />
      </div>
      <p className="text-2xl font-semibold text-foreground telemetry-num">
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
      {trend && <p className="text-xs text-muted-foreground mt-1 font-mono">{trend}</p>}
    </motion.div>
  );
}

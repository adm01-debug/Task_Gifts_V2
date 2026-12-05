import { motion, AnimatePresence } from "framer-motion";
import {  } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CloseButton } from "@/components/ui/close-button";

export interface CopilotAlert {
  id: string;
  type: "urgent" | "warning" | "positive" | "suggestion";
  icon: React.ElementType;
  title: string;
  description: string;
  userId?: string;
  userName?: string;
  userAvatar?: string;
  actions?: {
    label: string;
    onClick: () => void;
    variant?: "default" | "outline" | "ghost";
  }[];
  metadata?: Record<string, unknown>;
}

export function getAlertStyle(type: CopilotAlert["type"]) {
  switch (type) {
    case "urgent":
      return "bg-destructive/10 border-destructive/40 hover:border-destructive/40";
    case "warning":
      return "bg-warning/10 border-warning/40 hover:border-warning/40";
    case "positive":
      return "bg-success/10 border-success/40 hover:border-success/40";
    case "suggestion":
      return "bg-blue-500/10 border-blue-500/30 hover:border-blue-500/50";
    default:
      return "bg-muted/30 border-border/50";
  }
}

export function getAlertIconColor(type: CopilotAlert["type"]) {
  switch (type) {
    case "urgent":
      return "text-destructive";
    case "warning":
      return "text-warning-strong";
    case "positive":
      return "text-success";
    case "suggestion":
      return "text-blue-500";
    default:
      return "text-muted-foreground";
  }
}

interface UrgentAlertCardProps {
  alert: CopilotAlert;
  onDismiss: (id: string) => void;
}

export function UrgentAlertCard({ alert, onDismiss }: UrgentAlertCardProps) {
  return (
    <motion.div
      key={alert.id}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.2 }}
    >
      <Card className={`border ${getAlertStyle(alert.type)} transition-all`}>
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-lg bg-destructive/10">
              <alert.icon className={`w-5 h-5 ${getAlertIconColor(alert.type)}`} />
            </div>
            {alert.userAvatar !== undefined && (
              <Avatar className="w-10 h-10">
                <AvatarImage src={alert.userAvatar || ""} />
                <AvatarFallback>{alert.userName?.charAt(0)}</AvatarFallback>
              </Avatar>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground">{alert.title}</p>
              <p className="text-sm text-muted-foreground mt-0.5">{alert.description}</p>
              {alert.actions && alert.actions.length > 0 && (
                <div className="flex gap-2 mt-3">
                  {alert.actions.map((action, idx) => (
                    <Button
                      key={idx}
                      size="sm"
                      variant={action.variant || "default"}
                      onClick={action.onClick}
                    >
                      {action.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
            <CloseButton
              className="shrink-0"
              onClick={() => onDismiss(alert.id)}
            />
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

interface CompactAlertCardProps {
  alert: CopilotAlert;
  onDismiss: (id: string) => void;
}

export function CompactAlertCard({ alert, onDismiss }: CompactAlertCardProps) {
  return (
    <motion.div
      key={alert.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`p-3 rounded-lg border ${getAlertStyle(alert.type)}`}
    >
      <div className="flex items-start gap-3">
        {alert.userAvatar !== undefined ? (
          <Avatar className="w-8 h-8">
            <AvatarImage src={alert.userAvatar || ""} />
            <AvatarFallback>{alert.userName?.charAt(0)}</AvatarFallback>
          </Avatar>
        ) : (
          <alert.icon className={`w-5 h-5 ${getAlertIconColor(alert.type)} shrink-0 mt-0.5`} />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">{alert.title}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{alert.description}</p>
        </div>
        <CloseButton
          className="size-7 shrink-0"
          iconClassName="size-4"
          onClick={() => onDismiss(alert.id)}
        />
      </div>
    </motion.div>
  );
}

import { CheckCircle2, Circle, Video, Brain, ListChecks, Lock, ArrowDown } from "lucide-react";
import { motion } from "framer-motion";

const steps = [
  {
    key: "video",
    icon: Video,
    label: "Watch Lesson",
    description: "Watch an educational video to understand the concept",
    color: "text-blue-500",
    bg: "bg-blue-50",
    border: "border-blue-200",
  },
  {
    key: "quiz",
    icon: Brain,
    label: "Take Quiz",
    description: "Test your understanding with 7 questions",
    color: "text-purple-500",
    bg: "bg-purple-50",
    border: "border-purple-200",
  },
  {
    key: "tasks",
    icon: ListChecks,
    label: "Practice Tasks",
    description: "Solve real problems to build mastery",
    color: "text-emerald-500",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
  },
];

export default function TopicRoadmap({ progress, onSelectTab }) {
  const getStepStatus = (key) => {
    if (key === "video") return progress?.video_watched ? "done" : "available";
    if (key === "quiz") {
      if (!progress?.video_watched) return "locked";
      return progress?.quiz_total > 0 ? "done" : "available";
    }
    if (key === "tasks") {
      if (!progress?.quiz_total) return "locked";
      return progress?.tasks_completed > 0 ? "done" : "available";
    }
    return "available";
  };

  return (
    <div className="flex flex-col items-center gap-1 py-4">
      {steps.map((step, idx) => {
        const status = getStepStatus(step.key);
        const Icon = step.icon;
        return (
          <motion.div key={step.key} className="w-full max-w-sm" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.1 }}>
            <button
              disabled={status === "locked"}
              onClick={() => status !== "locked" && onSelectTab(step.key)}
              className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left ${
                status === "done"
                  ? `${step.bg} ${step.border}`
                  : status === "available"
                  ? "bg-card border-border hover:border-primary hover:shadow-md cursor-pointer"
                  : "bg-secondary/30 border-border opacity-50 cursor-not-allowed"
              }`}
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${status === "done" ? step.bg : "bg-secondary"}`}>
                {status === "locked" ? (
                  <Lock className="w-5 h-5 text-muted-foreground" />
                ) : (
                  <Icon className={`w-5 h-5 ${status === "done" ? step.color : "text-muted-foreground"}`} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm">{step.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
                {step.key === "quiz" && progress?.quiz_total > 0 && (
                  <p className="text-xs font-medium text-purple-600 mt-1">Score: {progress.quiz_score}/{progress.quiz_total}</p>
                )}
                {step.key === "tasks" && progress?.tasks_completed > 0 && (
                  <p className="text-xs font-medium text-emerald-600 mt-1">Completed: {progress.tasks_completed}/{progress.tasks_total}</p>
                )}
              </div>
              <div className="flex-shrink-0">
                {status === "done" ? (
                  <CheckCircle2 className={`w-5 h-5 ${step.color}`} />
                ) : status === "available" ? (
                  <Circle className="w-5 h-5 text-muted-foreground" />
                ) : (
                  <Lock className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
            </button>
            {idx < steps.length - 1 && (
              <div className="flex justify-center my-1">
                <ArrowDown className="w-4 h-4 text-muted-foreground/50" />
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
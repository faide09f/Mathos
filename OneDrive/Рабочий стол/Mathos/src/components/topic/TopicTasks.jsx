import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListChecks, Loader2, CheckCircle2, XCircle, Star, ArrowRight, RotateCcw } from "lucide-react";
import { motion } from "framer-motion";

export default function TopicTasks({ topic, progress, profile, onRefresh }) {
  const [tasks, setTasks] = useState([]);
  const [currentTask, setCurrentTask] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [total, setTotal] = useState(0);
  const [difficulty, setDifficulty] = useState("easy");
  const [showCompletion, setShowCompletion] = useState(false);
  const [finalCompleted, setFinalCompleted] = useState(0);
  const [finalTotal, setFinalTotal] = useState(0);

  const generateTasks = async (diff) => {
    setLoading(true);
    setDifficulty(diff);
    setCurrentTask(0);
    setCompleted(0);
    setFeedback(null);
    setUserAnswer("");

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `Generate 5 math practice problems about "${topic.name}".
      Difficulty: ${diff}.
      Each should be a clear math problem with a specific numerical or expression answer.
      Include step-by-step solution.`,
      response_json_schema: {
        type: "object",
        properties: {
          tasks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                problem: { type: "string" },
                answer: { type: "string" },
                solution_steps: { type: "string" },
                hint: { type: "string" }
              }
            }
          }
        }
      }
    });

    setTasks(result.tasks || []);
    setTotal(result.tasks?.length || 0);
    setLoading(false);
  };

  const checkAnswer = () => {
    setChecking(true);
    const task = tasks[currentTask];

    // Local comparison — normalize both sides (no LLM needed, instant)
    const normalize = (s) => String(s).toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9./+-]/g, "");
    const userNorm = normalize(userAnswer);
    const correctNorm = normalize(task.answer);
    const isCorrect = userNorm === correctNorm || userNorm.includes(correctNorm) || correctNorm.includes(userNorm);

    const result = {
      correct: isCorrect,
      feedback: isCorrect
        ? "Great job! That's correct."
        : `Not quite. The correct answer is: ${task.answer}`
    };

    setFeedback({ ...result, solution: task.solution_steps });
    if (result.correct) {
      setCompleted(prev => prev + 1);
    }
    setChecking(false);
  };

  const nextTask = async () => {
    if (currentTask < tasks.length - 1) {
      setCurrentTask(currentTask + 1);
      setUserAnswer("");
      setFeedback(null);
    } else {
      // Finished all tasks — update progress
      const taskMastery = Math.round((completed / total) * 30);
      const isPerfect = completed === total;

      if (progress) {
        const videoMastery = progress.video_watched ? 30 : 0;
        const quizMastery = progress.quiz_total ? Math.round((progress.quiz_score / progress.quiz_total) * 40) : 0;
        const newMastery = Math.min(100, videoMastery + quizMastery + taskMastery);
        const newStars = (progress.stars_earned || 0) + (isPerfect ? 1 : 0);

        await base44.entities.TopicProgress.update(progress.id, {
          tasks_completed: completed,
          tasks_total: total,
          mastery_percent: newMastery,
          stars_earned: newStars,
        });
      } else {
        await base44.entities.TopicProgress.create({
          user_email: profile.user_email,
          topic_id: topic.id,
          topic_name: topic.name,
          category: topic.category,
          tasks_completed: completed,
          tasks_total: total,
          mastery_percent: taskMastery,
          stars_earned: isPerfect ? 1 : 0,
        });
      }

      // Re-fetch profile to get latest values and ensure we have the id
      const profiles = await base44.entities.UserProfile.filter({ user_email: profile.user_email });
      if (profiles.length > 0) {
        await base44.entities.UserProfile.update(profiles[0].id, {
          mastery_points: (profiles[0].mastery_points || 0) + completed * 3,
          total_stars: (profiles[0].total_stars || 0) + (isPerfect ? 1 : 0),
        });
      }

      await onRefresh();
      setFinalCompleted(completed);
      setFinalTotal(total);
      setShowCompletion(true);
      setTasks([]);
    }
  };

  if (loading) {
    return (
      <Card className="border-0 shadow-sm">
        <CardContent className="p-12 text-center">
          <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Generating {difficulty} tasks...</p>
        </CardContent>
      </Card>
    );
  }

  if (showCompletion) {
    const isPerfect = finalCompleted === finalTotal;
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-8 text-center">
            {isPerfect ? (
              <Star className="w-16 h-16 text-amber-400 fill-amber-400 mx-auto mb-3" />
            ) : (
              <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-3" />
            )}
            <h3 className="text-2xl font-extrabold mb-1">
              {isPerfect ? "Perfect! ⭐" : "Tasks Complete!"}
            </h3>
            <p className="text-muted-foreground mb-2">
              You solved {finalCompleted} out of {finalTotal} problems correctly.
            </p>
            {isPerfect && <p className="text-amber-600 font-medium mb-4">You earned a star!</p>}
            <div className="flex flex-wrap justify-center gap-3 mt-4">
              <Button variant="outline" onClick={() => { setShowCompletion(false); setFinalCompleted(0); setFinalTotal(0); }} className="rounded-xl gap-2">
                <RotateCcw className="w-4 h-4" /> Try Again
              </Button>
              <Button onClick={() => { setShowCompletion(false); setFinalCompleted(0); setFinalTotal(0); }} className="rounded-xl gap-2">
                <ArrowRight className="w-4 h-4" /> New Set of Tasks
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  if (tasks.length === 0) {
    return (
      <Card className="border-0 shadow-sm">
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
            <ListChecks className="w-8 h-8 text-emerald-500" />
          </div>
          <h3 className="text-lg font-bold mb-2">Practice Tasks</h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
            Solve problems from easy to hard. Get 100% for a star!
          </p>
          {progress?.tasks_completed > 0 && (
            <p className="text-sm text-muted-foreground mb-4">
              Previous: {progress.tasks_completed}/{progress.tasks_total} correct
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            {["easy", "medium", "hard"].map((diff) => (
              <Button
                key={diff}
                onClick={() => generateTasks(diff)}
                variant={diff === "easy" ? "default" : "outline"}
                className="rounded-xl px-6 capitalize"
              >
                {diff} Tasks
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const task = tasks[currentTask];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <Card className="border-0 shadow-sm">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <span className="text-sm text-muted-foreground font-medium">
              Task {currentTask + 1} of {tasks.length} • <span className="capitalize">{difficulty}</span>
            </span>
            <span className="text-sm font-bold text-primary">{completed} correct</span>
          </div>

          <div className="p-5 bg-secondary rounded-xl mb-6">
            <p className="font-medium">{task.problem}</p>
          </div>

          {!feedback ? (
            <div className="flex gap-3">
              <Input
                placeholder="Enter your answer..."
                value={userAnswer}
                onChange={e => setUserAnswer(e.target.value)}
                onKeyDown={e => e.key === "Enter" && userAnswer && checkAnswer()}
                className="rounded-xl"
              />
              <Button
                onClick={checkAnswer}
                disabled={!userAnswer || checking}
                className="rounded-xl px-6"
              >
                {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : "Check"}
              </Button>
            </div>
          ) : (
            <div>
              <div className={`p-4 rounded-xl mb-4 ${feedback.correct ? "bg-emerald-50" : "bg-red-50"}`}>
                <div className="flex items-center gap-2 mb-2">
                  {feedback.correct ? (
                    <><CheckCircle2 className="w-5 h-5 text-emerald-500" /><span className="font-bold text-emerald-700">Correct!</span></>
                  ) : (
                    <><XCircle className="w-5 h-5 text-red-500" /><span className="font-bold text-red-700">Not quite</span></>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{feedback.feedback}</p>
              </div>

              {feedback.solution && (
                <div className="p-4 bg-blue-50 rounded-xl mb-4">
                  <p className="text-sm font-medium mb-1">Solution:</p>
                  <p className="text-sm text-muted-foreground">{feedback.solution}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {!feedback.correct && (
                  <Button variant="outline" onClick={() => { setUserAnswer(""); setFeedback(null); }} className="rounded-xl gap-2">
                    <RotateCcw className="w-4 h-4" /> Try Again
                  </Button>
                )}
                <Button onClick={nextTask} className="rounded-xl gap-2">
                  {currentTask < tasks.length - 1 ? (
                    <>Next Task <ArrowRight className="w-4 h-4" /></>
                  ) : (
                    <>Finish Tasks <Star className="w-4 h-4" /></>
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
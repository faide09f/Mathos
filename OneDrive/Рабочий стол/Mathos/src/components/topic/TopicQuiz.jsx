import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Brain, Loader2, CheckCircle2, XCircle, Star, Lightbulb, RotateCcw, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function TopicQuiz({ topic, progress, profile, onRefresh }) {
  const [questions, setQuestions] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [showResult, setShowResult] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [advice, setAdvice] = useState("");
  const [score, setScore] = useState(0);

  const generateQuiz = async () => {
    setLoading(true);
    setLoadingStep(0);
    setShowResult(false);
    setAnswers([]);
    setCurrentQ(0);

    const steps = [
      setTimeout(() => setLoadingStep(1), 800),
      setTimeout(() => setLoadingStep(2), 2000),
      setTimeout(() => setLoadingStep(3), 3500),
    ];

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `Generate a quiz with 7 multiple choice questions about "${topic.name}" in mathematics.
      Difficulty level: ${topic.difficulty}.
      Each question should have 4 options with one correct answer.
      Make questions progressive from easier to harder.`,
      response_json_schema: {
        type: "object",
        properties: {
          questions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                question: { type: "string" },
                options: { type: "array", items: { type: "string" } },
                correct_answer: { type: "string" },
                explanation: { type: "string" }
              }
            }
          }
        }
      }
    });

    setQuestions(result.questions || []);
    setLoading(false);
    setLoadingStep(0);
  };

  const handleAnswer = (answer) => {
    const newAnswers = [...answers, answer];
    setAnswers(newAnswers);

    if (currentQ < questions.length - 1) {
      setCurrentQ(currentQ + 1);
    } else {
      finishQuiz(newAnswers);
    }
  };

  const finishQuiz = async (finalAnswers) => {
    const correct = finalAnswers.filter((a, i) => a === questions[i].correct_answer).length;
    const total = questions.length;
    setScore(correct);
    setShowResult(true); // show result immediately

    const isPerfect = correct === total;
    const quizMasteryAdd = Math.round((correct / total) * 40);

    // Save progress immediately (no waiting)
    if (progress) {
      const newMastery = Math.min(100, (progress.video_watched ? 30 : 0) + quizMasteryAdd + (progress.tasks_completed ? Math.round((progress.tasks_completed / (progress.tasks_total || 1)) * 30) : 0));
      const newStars = (progress.stars_earned || 0) + (isPerfect ? 1 : 0);
      base44.entities.TopicProgress.update(progress.id, {
        quiz_score: correct, quiz_total: total, mastery_percent: newMastery, stars_earned: newStars,
      });
    } else {
      base44.entities.TopicProgress.create({
        user_email: profile.user_email, topic_id: topic.id, topic_name: topic.name, category: topic.category,
        quiz_score: correct, quiz_total: total, mastery_percent: quizMasteryAdd, stars_earned: isPerfect ? 1 : 0,
      });
    }

    // Update profile (no waiting)
    base44.entities.UserProfile.filter({ user_email: profile.user_email }).then(profiles => {
      if (profiles.length > 0) {
        base44.entities.UserProfile.update(profiles[0].id, {
          mastery_points: (profiles[0].mastery_points || 0) + correct * 5,
          total_stars: (profiles[0].total_stars || 0) + (isPerfect ? 1 : 0),
        });
      }
    });

    onRefresh();

    // Get advice in background — doesn't block UI
    base44.integrations.Core.InvokeLLM({
      prompt: `A student scored ${correct}/${total} on a quiz about "${topic.name}". Give brief, encouraging advice. 2 sentences max.`,
    }).then(adviceResult => {
      setAdvice(adviceResult);
      // Also save advice to progress record in background
      if (progress) {
        base44.entities.TopicProgress.update(progress.id, { quiz_advice: adviceResult });
      }
    });
  };

  const quizLoadingSteps = [
    "Analysing topic difficulty...",
    "Crafting your questions...",
    "Adding answer choices...",
    "Almost ready!",
  ];

  if (loading) {
    return (
      <Card className="border-0 shadow-sm">
        <CardContent className="p-12 text-center">
          <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-5" />
          <p className="font-semibold mb-2">Generating your quiz</p>
          <div className="space-y-2 max-w-xs mx-auto">
            {quizLoadingSteps.map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0.3 }}
                animate={{ opacity: i <= loadingStep ? 1 : 0.3 }}
                className={`text-sm flex items-center gap-2 ${i <= loadingStep ? "text-primary font-medium" : "text-muted-foreground"}`}
              >
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${i <= loadingStep ? "bg-primary" : "bg-border"}`} />
                {step}
              </motion.div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (questions.length === 0) {
    return (
      <Card className="border-0 shadow-sm">
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-purple-50 flex items-center justify-center mx-auto mb-4">
            <Brain className="w-8 h-8 text-purple-500" />
          </div>
          <h3 className="text-lg font-bold mb-2">Test Your Knowledge</h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
            Take a quiz on {topic.name} — get 100% for a star!
          </p>
          {progress?.quiz_score != null && (
            <p className="text-sm text-muted-foreground mb-4">
              Previous score: {progress.quiz_score}/{progress.quiz_total}
            </p>
          )}
          <Button onClick={generateQuiz} className="rounded-xl px-8">
            <Brain className="w-4 h-4 mr-2" />
            {progress?.quiz_score != null ? "Retake Quiz" : "Start Quiz"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (showResult) {
    const isPerfect = score === questions.length;
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-8 text-center">
            {isPerfect ? (
              <div className="mb-4">
                <Star className="w-16 h-16 text-amber-400 fill-amber-400 mx-auto mb-2" />
                <h3 className="text-2xl font-extrabold text-amber-600">Perfect Score! ⭐</h3>
                <p className="text-muted-foreground">You earned a star!</p>
              </div>
            ) : (
              <div className="mb-4">
                <div className="text-5xl font-extrabold text-primary mb-2">{score}/{questions.length}</div>
                <h3 className="text-lg font-bold">
                  {score / questions.length >= 0.7 ? "Great job!" : "Keep practicing!"}
                </h3>
              </div>
            )}

            {/* Question review */}
            <div className="text-left mt-6 space-y-3 max-w-lg mx-auto">
              {questions.map((q, i) => {
                const isCorrect = answers[i] === q.correct_answer;
                return (
                  <div key={i} className={`p-3 rounded-xl text-sm ${isCorrect ? "bg-emerald-50" : "bg-red-50"}`}>
                    <div className="flex items-start gap-2">
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-500 mt-0.5" />
                      )}
                      <div>
                        <p className="font-medium">{q.question}</p>
                        {!isCorrect && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Correct: {q.correct_answer}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {advice && (
              <div className="mt-6 p-4 bg-blue-50 rounded-xl text-left max-w-lg mx-auto">
                <div className="flex items-start gap-2">
                  <Lightbulb className="w-4 h-4 text-primary mt-0.5" />
                  <p className="text-sm text-muted-foreground">{advice}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3 mt-6">
              <Button onClick={generateQuiz} variant="outline" className="rounded-xl px-6 gap-2">
                <RotateCcw className="w-4 h-4" /> Try Again
              </Button>
              <Button onClick={() => { setQuestions([]); setShowResult(false); setAnswers([]); setCurrentQ(0); setScore(0); }} className="rounded-xl px-6 gap-2">
                <ArrowRight className="w-4 h-4" /> Explore More Topics
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  // Quiz in progress
  const q = questions[currentQ];
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={currentQ}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
      >
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-6">
              <span className="text-sm text-muted-foreground font-medium">
                Question {currentQ + 1} of {questions.length}
              </span>
              <div className="flex gap-1">
                {questions.map((_, i) => (
                  <div key={i} className={`w-2 h-2 rounded-full ${
                    i < currentQ ? (answers[i] === questions[i].correct_answer ? "bg-emerald-400" : "bg-red-400") :
                    i === currentQ ? "bg-primary" : "bg-border"
                  }`} />
                ))}
              </div>
            </div>

            <h3 className="text-lg font-bold mb-6">{q.question}</h3>

            <div className="space-y-3">
              {q.options.map((option, i) => (
                <button
                  key={i}
                  onClick={() => handleAnswer(option)}
                  className="w-full p-4 rounded-xl border-2 border-border text-left font-medium text-sm hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-secondary text-xs font-bold mr-3">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {option}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}
import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { Zap, CheckCircle2, XCircle, RefreshCw, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const STORAGE_KEY = "mathos_daily_challenge";

function getTodayKey() {
  return new Date().toISOString().split("T")[0]; // "2026-04-09"
}

export default function DailyChallenge({ profile }) {
  const [challenge, setChallenge] = useState(null);
  const [userAnswer, setUserAnswer] = useState("");
  const [result, setResult] = useState(null); // "correct" | "wrong"
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    loadOrGenerate();
  }, []);

  const loadOrGenerate = async () => {
    setLoading(true);
    const todayKey = getTodayKey();
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");

    if (stored.date === todayKey && stored.challenge) {
      setChallenge(stored.challenge);
      setResult(stored.result || null);
      setLoading(false);
      return;
    }

    await generateChallenge(todayKey);
  };

  const generateChallenge = async (todayKey = getTodayKey()) => {
    setLoading(true);
    setResult(null);
    setUserAnswer("");
    const level = profile?.math_level || "beginner";
    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Generate a single math challenge question for a ${level} level student.
      Return ONLY a JSON with: { "question": "...", "answer": "...", "hint": "..." }
      The answer should be a simple number or short expression. Keep the question concise.`,
      response_json_schema: {
        type: "object",
        properties: {
          question: { type: "string" },
          answer: { type: "string" },
          hint: { type: "string" },
        },
      },
    });

    const todayData = { date: todayKey, challenge: res, result: null };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todayData));
    setChallenge(res);
    setLoading(false);
  };

  const checkAnswer = async () => {
    if (!userAnswer.trim()) return;
    setChecking(true);
    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `The math question is: "${challenge.question}". The correct answer is: "${challenge.answer}". The student answered: "${userAnswer}".
      Is the student's answer mathematically correct or equivalent? Reply ONLY with "correct" or "wrong".`,
    });
    const verdict = res.toLowerCase().includes("correct") ? "correct" : "wrong";
    setResult(verdict);
    setChecking(false);

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...stored, result: verdict }));
  };

  return (
    <Card className="border-0 shadow-sm overflow-hidden mb-8">
      <div className="h-1 bg-gradient-to-r from-amber-400 to-orange-400" />
      <CardContent className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
            <Zap className="w-4 h-4 text-amber-500" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Daily Challenge</h3>
            <p className="text-xs text-muted-foreground">A new problem every day</p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={challenge?.question} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="text-base font-semibold mb-4 leading-relaxed">{challenge?.question}</p>

              {result === null ? (
                <div className="flex gap-2">
                  <Input
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && checkAnswer()}
                    placeholder="Your answer..."
                    className="flex-1"
                    disabled={checking}
                  />
                  <Button onClick={checkAnswer} disabled={checking || !userAnswer.trim()} className="px-4">
                    {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : "Check"}
                  </Button>
                </div>
              ) : (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  {result === "correct" ? (
                    <div className="flex items-center gap-2 text-emerald-600 font-semibold">
                      <CheckCircle2 className="w-5 h-5" /> Correct! Well done! 🎉
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2 text-destructive font-semibold mb-1">
                        <XCircle className="w-5 h-5" /> Not quite!
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Hint: {challenge?.hint}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Answer: <span className="font-medium text-foreground">{challenge?.answer}</span>
                      </p>
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-3 text-xs gap-1"
                    onClick={() => generateChallenge()}
                  >
                    <RefreshCw className="w-3 h-3" /> New challenge
                  </Button>
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </CardContent>
    </Card>
  );
}
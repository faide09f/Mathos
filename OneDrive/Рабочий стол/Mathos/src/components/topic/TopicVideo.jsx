import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

function extractYouTubeId(url) {
  if (!url) return null;
  const patterns = [
    /youtube\.com\/embed\/([^?&]+)/,
    /youtube\.com\/watch\?v=([^&]+)/,
    /youtu\.be\/([^?]+)/,
    /youtube\.com\/v\/([^?&]+)/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

export default function TopicVideo({ topic, progress, profile, onRefresh }) {
  const [videoData, setVideoData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [marking, setMarking] = useState(false);

  const fetchVideo = async () => {
    setLoading(true);
    setLoadingStep(0);
    setTimeout(() => setLoadingStep(1), 900);
    setTimeout(() => setLoadingStep(2), 2200);
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `Find a specific YouTube video for the math topic "${topic.name}". Search query: "${topic.videoSearch} Khan Academy OR math tutorial".
      Return the exact YouTube video ID (just the ID like 'dQw4w9WgXcQ', not the full URL), video title, and a brief description. Make sure it is a real, existing YouTube video.`,
      add_context_from_internet: true,
      response_json_schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          video_id: { type: "string" },
          embed_url: { type: "string" },
          description: { type: "string" },
          watch_url: { type: "string" }
        }
      },
      model: "gemini_3_flash"
    });
    // Resolve the best embed URL
    const videoId = result.video_id || extractYouTubeId(result.embed_url) || extractYouTubeId(result.watch_url);
    const cleanEmbedUrl = videoId ? `https://www.youtube.com/embed/${videoId}` : result.embed_url;
    setVideoData({ ...result, embed_url: cleanEmbedUrl, watch_url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : result.watch_url });
    setLoading(false);
    setLoadingStep(0);
  };

  const markWatched = async () => {
    setMarking(true);
    if (progress) {
      const newMastery = Math.min(100, (progress.mastery_percent || 0) + 30);
      await base44.entities.TopicProgress.update(progress.id, {
        video_watched: true,
        mastery_percent: newMastery,
      });
    } else {
      await base44.entities.TopicProgress.create({
        user_email: profile.user_email,
        topic_id: topic.id,
        topic_name: topic.name,
        category: topic.category,
        video_watched: true,
        mastery_percent: 30,
      });
    }
    // Add mastery points to UserProfile
    const profiles = await base44.entities.UserProfile.filter({ user_email: profile.user_email });
    if (profiles.length > 0) {
      await base44.entities.UserProfile.update(profiles[0].id, {
        mastery_points: (profiles[0].mastery_points || 0) + 10,
      });
    }
    await onRefresh();
    setMarking(false);
  };

  return (
    <div>
      {!videoData && !loading && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Play className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-lg font-bold mb-2">Watch a Video Lesson</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
              Learn about {topic.name} through a curated video tutorial
            </p>
            <Button onClick={fetchVideo} className="rounded-xl px-8">
              <Play className="w-4 h-4 mr-2" />
              Find Video Lesson
            </Button>
          </CardContent>
        </Card>
      )}

      {loading && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-12 text-center">
            <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-5" />
            <p className="font-semibold mb-2">Finding the best video</p>
            <div className="space-y-2 max-w-xs mx-auto">
              {["Searching educational content...", "Checking video quality...", "Almost there!"].map((step, i) => (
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
      )}

      {videoData && (
        <div className="space-y-4">
          <Card className="border-0 shadow-sm overflow-hidden">
            <div className="aspect-video">
              <iframe
                src={videoData.embed_url}
                title={videoData.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <CardContent className="p-5">
              <h3 className="font-bold text-lg mb-1">{videoData.title}</h3>
              <p className="text-sm text-muted-foreground mb-4">{videoData.description}</p>
              <div className="flex flex-wrap gap-3">
                {!progress?.video_watched ? (
                  <Button onClick={markWatched} disabled={marking} className="rounded-xl">
                    {marking ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                    )}
                    Mark as Watched
                  </Button>
                ) : (
                  <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    Video watched! +10 mastery points
                  </div>
                )}
                <Button variant="outline" className="rounded-xl" onClick={fetchVideo}>
                  Find Another Video
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
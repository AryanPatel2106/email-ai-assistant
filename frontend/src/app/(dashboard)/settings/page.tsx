"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Activity, Mail, Play, Tag, UserCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";

type EnqueueJobResponse = {
  job_id: string;
  queue: string;
  status: string;
};

type JobStatusResponse = {
  job_id: string;
  queue: string;
  state: string;
  progress: number | Record<string, unknown>;
  result: Record<string, unknown> | null;
  failed_reason: string | null;
};

export default function SettingsPage() {
  const user = useAuthStore((state) => state.user);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const enqueueMutation = useMutation({
    mutationFn: () =>
      apiFetch<EnqueueJobResponse>("/jobs/test", { method: "POST" }),
    onSuccess: (data) => {
      setActiveJobId(data.job_id);
      toast.success(`Job #${data.job_id} queued`);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to queue job");
    },
  });

  const jobQuery = useQuery({
    queryKey: ["job", activeJobId],
    queryFn: () => apiFetch<JobStatusResponse>(`/jobs/${activeJobId}`),
    enabled: Boolean(activeJobId),
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      if (state === "completed" || state === "failed") {
        return false;
      }
      return 1000;
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
          Settings
        </h1>
        <p className="text-sm text-[#6B7280]">
          Manage your profile, connected Gmail accounts, custom categories, and
          background worker diagnostics.
        </p>
      </div>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
            <UserCheck className="h-4 w-4" />
            Account Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p className="font-medium text-[#111827]">{user?.name}</p>
          <p className="text-[#6B7280]">{user?.email}</p>
        </CardContent>
      </Card>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
            <Mail className="h-4 w-4" />
            Connected Gmail Accounts
          </CardTitle>
          <CardDescription className="text-sm text-[#6B7280]">
            Link one or more Gmail accounts via Google OAuth 2.0 (wired in Week
            5).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            onClick={() => toast.info("Gmail OAuth will be connected in Week 5")}
            className="bg-[#111827] text-white hover:bg-[#1F2937]"
          >
            Connect Gmail Account
          </Button>
        </CardContent>
      </Card>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
            <Tag className="h-4 w-4" />
            Custom Categories
          </CardTitle>
          <CardDescription className="text-sm text-[#6B7280]">
            8 default categories are included. Custom category creation will be
            enabled in Week 7.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
            <Activity className="h-4 w-4" />
            Background Worker Diagnostics (BullMQ + Redis)
          </CardTitle>
          <CardDescription className="text-sm text-[#6B7280]">
            Trigger a test job to verify end-to-end queuing and live status
            polling.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            type="button"
            variant="outline"
            disabled={enqueueMutation.isPending}
            onClick={() => enqueueMutation.mutate()}
            className="gap-2"
          >
            <Play className="h-3.5 w-3.5" />
            {enqueueMutation.isPending
              ? "Queuing..."
              : "Test Background Worker Job"}
          </Button>

          {activeJobId && (
            <div className="space-y-2 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280]">Job ID</span>
                <span className="font-mono text-xs text-[#111827]">
                  {activeJobId}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280]">State</span>
                <Badge
                  variant={
                    jobQuery.data?.state === "completed"
                      ? "default"
                      : "secondary"
                  }
                >
                  {jobQuery.data?.state || "checking..."}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280]">Progress</span>
                <span className="font-medium text-[#111827]">
                  {String(jobQuery.data?.progress ?? 0)}%
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

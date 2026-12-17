"use client";

import { CheckCircle2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuthStore } from "@/stores/authStore";

export default function InboxPage() {
  const user = useAuthStore((state) => state.user);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
          Welcome, {user?.name}
        </h1>
        <p className="text-sm text-[#6B7280]">
          Your intelligent email workspace is ready. Connect a Gmail account in
          Week 5 to start syncing emails.
        </p>
      </div>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardHeader className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-[#111827]" />
            <CardTitle className="text-lg font-semibold text-[#111827]">
              Connect Your Gmail Account
            </CardTitle>
          </div>
          <CardDescription className="text-sm text-[#6B7280]">
            You can link one or multiple Gmail accounts safely using Google
            OAuth 2.0.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="space-y-2.5 text-sm text-[#374151]">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>Read and AI-categorize incoming emails securely</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>Save drafts and send replies only after your confirmation</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>Move cleaned clutter to Gmail Trash (never permanently deleted)</span>
            </div>
          </div>

          <Button
            type="button"
            onClick={() =>
              toast.info("Google OAuth connection will be wired in Week 5")
            }
            className="bg-[#111827] text-white hover:bg-[#1F2937]"
          >
            Connect Gmail with Google OAuth
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { BellOff, MailWarning, Megaphone, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const CLEANUP_PRESETS = [
  {
    title: "Promotional Clutter",
    description: "Promotions older than 90 days",
    query: "Delete all promotional emails older than three months",
    icon: Megaphone,
  },
  {
    title: "Stale Unread",
    description: "Unread emails older than 30 days",
    query: "Find unread emails older than 30 days",
    icon: MailWarning,
  },
  {
    title: "Automated Notifications",
    description: "Social & no-reply alerts older than 14 days",
    query: "Find social and automated notifications older than 14 days",
    icon: BellOff,
  },
];

export default function CleanupPage() {
  const [prompt, setPrompt] = useState(
    "Delete all promotional emails older than three months",
  );

  function handlePreview(e: FormEvent) {
    e.preventDefault();
    toast.info("Smart Cleanup preview will be wired in Week 11");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
          Smart Inbox Cleanup
        </h1>
        <p className="text-sm text-[#6B7280]">
          Preview clutter with natural language and confirm before moving
          selected emails to Gmail Trash.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {CLEANUP_PRESETS.map((preset) => {
          const Icon = preset.icon;
          return (
            <Card
              key={preset.title}
              className="border-[#EAEAEA] bg-white shadow-none"
            >
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[#111827]" />
                  <p className="text-sm font-semibold text-[#111827]">
                    {preset.title}
                  </p>
                </div>
                <p className="text-xs text-[#6B7280]">{preset.description}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPrompt(preset.query)}
                  className="w-full"
                >
                  Load Preset
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardContent className="p-4 sm:p-6">
          <form
            onSubmit={handlePreview}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe what clutter to review..."
            />
            <Button
              type="submit"
              className="bg-[#111827] text-white hover:bg-[#1F2937]"
            >
              Preview Matches
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
            <Trash2 className="h-4 w-4" />
            Preview Results (Safe Trash Mode)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-[#6B7280]">
            Matching emails will appear here with checkboxes so you can review
            and uncheck exceptions before confirming Trash. Nothing is ever
            permanently deleted.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { Calendar, CheckSquare, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TASK_KPIS = [
  { label: "Overdue", value: "0" },
  { label: "Due Within 48h", value: "0" },
  { label: "Pending Tasks", value: "0" },
  { label: "Upcoming Meetings", value: "0" },
];

export default function TasksPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
            Tasks & Events
          </h1>
          <p className="text-sm text-[#6B7280]">
            Action items, deadlines, and meetings extracted from your emails.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => toast.info("Task creation will be wired in Week 10")}
          className="gap-2 bg-[#111827] text-white hover:bg-[#1F2937]"
        >
          <Plus className="h-4 w-4" />
          Add Manual Task
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {TASK_KPIS.map((item) => (
          <Card key={item.label} className="border-[#EAEAEA] bg-white shadow-none">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[#6B7280]">{item.label}</p>
              <p className="mt-1 text-2xl font-semibold text-[#111827]">
                {item.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="in_progress">In Progress</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-[#EAEAEA] bg-white shadow-none lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
              <CheckSquare className="h-4 w-4" />
              Actionable Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-[#6B7280]">
              No tasks yet. Once Gmail sync and AI extraction are active in Week
              10, deadlines and assignments will appear here automatically.
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#EAEAEA] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
              <Calendar className="h-4 w-4" />
              Upcoming Meetings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-[#6B7280]">
              No upcoming meetings detected yet.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

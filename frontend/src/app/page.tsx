"use client";

import { useQuery } from "@tanstack/react-query";
// useQuery is a hook that is used to fetch data from an API and cache it.
import { CheckCircle2, Mail, RefreshCw, XCircle } from "lucide-react";
// lucide-react provides icons
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";

type HealthResponse = {
  status: string;
  database: string;
  redis: string;
  environment: string;
};

export default function HomePage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["health"],  // names used to cache data
    queryFn: () => apiFetch<HealthResponse>("/health"),  // function to fetch data
  });

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md border-[#E5E7EB] bg-white shadow-sm">
        <CardHeader className="space-y-2">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-[#111827]" />
            <CardTitle className="text-xl font-semibold text-[#111827]">
              MailPilot AI
            </CardTitle>
          </div>
          <p className="text-sm text-[#6B7280]">
            Frontend skeleton connected to your Express + PostgreSQL + Redis stack.
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#6B7280]">Backend API</span>
              {isLoading && <Badge variant="secondary">Checking...</Badge>}
              {isError && (
                <Badge variant="destructive" className="gap-1">
                  <XCircle className="h-3 w-3" /> Offline
                </Badge>
              )}
              {data && (
                <Badge className="gap-1 bg-[#16A34A] text-white">
                  <CheckCircle2 className="h-3 w-3" /> {data.status}
                </Badge>
              )}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#6B7280]">PostgreSQL</span>
              <span className="font-medium text-[#111827]">
                {data?.database || (isError ? "unreachable" : "...")}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#6B7280]">Redis</span>
              <span className="font-medium text-[#111827]">
                {data?.redis || (isError ? "unreachable" : "...")}
              </span>
            </div>
          </div>

          <Button
            onClick={() => refetch()}
            variant="outline"
            className="w-full gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Recheck Connection
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

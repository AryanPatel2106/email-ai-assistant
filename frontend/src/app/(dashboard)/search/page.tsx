"use client";

import { Search, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const EXAMPLE_QUERIES = [
  "Find the email where my professor mentioned the assignment deadline",
  "Show emails received from the HR department",
  "Find all emails related to my upcoming interviews",
  "What did my manager say about the project?",
  "Find emails containing meeting schedules",
];

export default function SearchPage() {
  const [query, setQuery] = useState("");

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    toast.info("Semantic RAG search will be connected in Week 11");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
          AI Semantic Search
        </h1>
        <p className="text-sm text-[#6B7280]">
          Ask questions or search across your synced inbox using natural
          language.
        </p>
      </div>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardContent className="space-y-4 p-4 sm:p-6">
          <form
            onSubmit={handleSearch}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask anything about your emails..."
                className="pl-9"
              />
            </div>
            <Button
              type="submit"
              className="bg-[#111827] text-white hover:bg-[#1F2937]"
            >
              Ask AI
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {EXAMPLE_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setQuery(sample)}
                className="rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-left text-xs text-[#4B5563] transition-colors hover:border-[#D1D5DB] hover:text-[#111827]"
              >
                {sample}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-[#EAEAEA] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
            <Sparkles className="h-4 w-4" />
            Grounded Answer & Citations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-[#6B7280]">
            Enter a natural-language question above once pgvector embeddings are
            indexed in Week 11 to see cited answers and ranked source emails.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

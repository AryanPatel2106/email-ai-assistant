"use client";

import { BarChart2 } from "lucide-react";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const RANGES = [
  { label: "7D", value: "7d" },
  { label: "30D", value: "30d" },
  { label: "90D", value: "90d" },
  { label: "All", value: "all" },
];

const KPI_CARDS = [
  { label: "Total Received", value: "0" },
  { label: "Unread Emails", value: "0" },
  { label: "High Priority", value: "0" },
  { label: "Suspicious Flagged", value: "0" },
  { label: "Open Tasks", value: "0" },
];

export default function AnalyticsPage() {
  const [range, setRange] = useState("30d");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
            Email Analytics
          </h1>
          <p className="text-sm text-[#6B7280]">
            Inbox volume trends, category breakdown, frequent senders, and reply
            metrics.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-[#E5E7EB] bg-white p-1">
          {RANGES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setRange(item.value)}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                range === item.value
                  ? "bg-[#111827] text-white"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {KPI_CARDS.map((card) => (
          <Card key={card.label} className="border-[#EAEAEA] bg-white shadow-none">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[#6B7280]">{card.label}</p>
              <p className="mt-1 text-2xl font-semibold text-[#111827]">
                {card.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-[#EAEAEA] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#111827]">
              <BarChart2 className="h-4 w-4" />
              Volume Trends ({range.toUpperCase()})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex h-48 items-center justify-center text-sm text-[#6B7280]">
            Recharts volume trend chart will render here in Week 12.
          </CardContent>
        </Card>

        <Card className="border-[#EAEAEA] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-[#111827]">
              Category Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="flex h-48 items-center justify-center text-sm text-[#6B7280]">
            Recharts category donut chart will render here in Week 12.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

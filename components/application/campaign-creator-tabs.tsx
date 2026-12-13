"use client";
import { useState } from "react";
import { FileEdit, Sparkles } from "lucide-react";
import type { Project } from "../../lib/application/data";
import { CreateCampaignForm } from "./campaigns";
import { AiCampaignForm } from "./ai-campaign-form";

export function CampaignCreatorTabs({
  workspaceId,
  projects,
  aiEnabled,
  aiDisabledReason,
}: {
  workspaceId: string;
  projects: Project[];
  aiEnabled: boolean;
  aiDisabledReason?: "provider" | "plan" | "workspace";
}) {
  const [mode, setMode] = useState<"ai" | "manual">(aiEnabled ? "ai" : "manual");

  return (
    <div>
      <div
        className="a-preview-controls"
        role="tablist"
        aria-label="Campaign creation method"
        style={{ marginBottom: 14 }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "ai"}
          className={mode === "ai" ? "a-button" : "a-button secondary"}
          onClick={() => setMode("ai")}
        >
          <Sparkles size={14} /> AI Campaign Builder
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          className={mode === "manual" ? "a-button" : "a-button secondary"}
          onClick={() => setMode("manual")}
        >
          <FileEdit size={14} /> Scenario / manual
        </button>
      </div>
      <p
        style={{
          fontSize: 12,
          color: "#5b6472",
          margin: "0 0 16px",
          lineHeight: 1.5,
        }}
      >
        {mode === "ai"
          ? "Generate a complete draft from your project context and goal. Independent of the manual scenario form."
          : "Build a draft yourself or start from a ready-made scenario template without using AI units."}
      </p>
      {mode === "ai" ? (
        <AiCampaignForm
          workspaceId={workspaceId}
          projects={projects}
          enabled={aiEnabled}
          disabledReason={aiDisabledReason}
        />
      ) : (
        <CreateCampaignForm workspaceId={workspaceId} projects={projects} />
      )}
    </div>
  );
}

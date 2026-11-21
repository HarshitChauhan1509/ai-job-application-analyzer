import { Metadata } from "next";
import { getCareerDigestAction } from "@/app/actions/digest";
import { DigestClient } from "./digest-client";

export const metadata: Metadata = {
  title: "Executive Career Digest | CareerPilot",
  description: "Weekly automated executive briefing on job applications, recruiter follow-ups, and curated startup matches.",
};

export default async function DigestPage() {
  const result = await getCareerDigestAction();

  if (!result.success || !result.digest) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-destructive">Failed to Load Career Digest</h2>
        <p className="text-muted-foreground text-sm max-w-md">
          {result.error || "An unexpected error occurred while compiling your career telemetry."}
        </p>
      </div>
    );
  }

  return (
    <DigestClient
      initialDigest={result.digest}
      connectedEmail={result.connectedEmail || null}
      userEmail={result.userEmail || null}
    />
  );
}

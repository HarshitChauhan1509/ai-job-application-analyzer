import { Metadata } from "next";
import { getPersonalBrandDataAction } from "@/app/actions/brand";
import { BrandClient } from "./brand-client";

export const metadata: Metadata = {
  title: "AI LinkedIn & Personal Brand Studio | CareerPilot",
  description: "Transform your master resume and GitHub proof-of-work into an inbound recruiter magnet with optimized headlines, SEO-tuned About narratives, and featured projects.",
};

export default async function BrandStudioPage() {
  const result = await getPersonalBrandDataAction();

  if (!result.success || !result.data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-destructive">Failed to Load Profile Data</h2>
        <p className="text-muted-foreground text-sm max-w-md">
          {result.error || "An unexpected error occurred while loading your profile data."}
        </p>
      </div>
    );
  }

  return <BrandClient initialData={result.data} />;
}

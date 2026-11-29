import { redirect } from "next/navigation";
import { DashboardOverviewClient } from "@/components/dashboard/overview-client";
import { getDashboardOverviewData } from "@/lib/dashboard-overview-data";
import { getCurrentSession } from "@/lib/session";

type DashboardPageProps = {
  searchParams?: Promise<{
    startDate?: string;
    endDate?: string;
    location?: string;
  }>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const session = await getCurrentSession();
  const resolvedSearchParams = (await searchParams) ?? {};
  
  const now = new Date();
  const oneMonthAgo = new Date();
  oneMonthAgo.setDate(now.getDate() - 30);
  
  const defaultStartDate = oneMonthAgo.toISOString().split("T")[0];
  const defaultEndDate = now.toISOString().split("T")[0];
  
  const selectedStartDate = resolvedSearchParams.startDate ?? defaultStartDate;
  const selectedEndDate = resolvedSearchParams.endDate ?? defaultEndDate;
  const selectedLocation = resolvedSearchParams.location ?? "all";

  if (!session) {
    redirect("/");
  }

  const overviewData = await getDashboardOverviewData({
    startDate: selectedStartDate,
    endDate: selectedEndDate,
    location: selectedLocation,
  });

  return (
    <DashboardOverviewClient
      overviewData={overviewData}
      selectedStartDate={selectedStartDate}
      selectedEndDate={selectedEndDate}
      selectedLocation={selectedLocation}
    />
  );
}

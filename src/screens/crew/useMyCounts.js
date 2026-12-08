import { useQuery } from "@tanstack/react-query";

import client from "@/api/client";

// The rider's own numbers for Crew: today's and this week's completed orders from the real
// earnings API (the same cached queries the Earnings screen uses), and their initials.
export default function useMyCounts() {
  const { data: today } = useQuery({
    queryKey: ["partner", "earnings", "today"],
    queryFn: () => client.get("/partner/earnings?period=today"),
  });
  const { data: week } = useQuery({
    queryKey: ["partner", "earnings", "weekly"],
    queryFn: () => client.get("/partner/earnings?period=weekly"),
  });
  const { data: profile } = useQuery({ queryKey: ["partner", "profile"], queryFn: () => client.get("/partner/profile") });
  const name = profile?.partner?.fullName ?? "";
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("") || "Me";
  return { today: Number(today?.orders) || 0, week: Number(week?.orders) || 0, initials };
}

import { useQuery } from "@tanstack/react-query";
import { fetchCreditBalance } from "@/services/credits";
import { useAuth } from "@/app/auth-context";

export function useCredits() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["credits", "balance", user?.id],
    queryFn: fetchCreditBalance,
    enabled: Boolean(user),
  });
}

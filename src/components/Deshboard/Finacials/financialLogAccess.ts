import { useAppSelector } from "@/hooks/useRedux";
import { selectCurrentUser } from "@/redux/features/auth/authSlice";

/** Who may download the Financial Log — the server enforces the same list. */
const FINANCIAL_LOG_ROLES = ["SUPER_ADMIN", "ADMIN", "FINANCE"];

export const useCanDownloadFinancialLog = () => {
  const user = useAppSelector(selectCurrentUser);
  return FINANCIAL_LOG_ROLES.includes(user?.role || "");
};

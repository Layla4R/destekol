import { adminAuthMode, legacyAdminEnabled } from "@/lib/admin-auth-config";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default function AdminLogin({ searchParams }: { searchParams: { microsoft?: string } }) {
    const mode = adminAuthMode();
    const microsoftError = searchParams.microsoft === "denied" ? "This Microsoft account does not have admin access."
        : searchParams.microsoft === "failed" ? "Microsoft sign-in failed. Please try again."
        : searchParams.microsoft === "unavailable" || mode === "invalid" ? "Microsoft sign-in is temporarily unavailable."
        : undefined;
    return <LoginForm legacy={legacyAdminEnabled()} microsoft={mode === "pilot" || mode === "entra"} microsoftError={microsoftError} />;
}

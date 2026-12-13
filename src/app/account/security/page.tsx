import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { ChangePassword } from "./change-password";
import { TwoStep } from "./two-step";

export const metadata: Metadata = { title: "Security" };

export default async function SecurityPage({ searchParams }: PageProps<"/account/security">) {
  const viewer = await requireViewer();
  const { required } = await searchParams;
  return (
    <div className="grid gap-8">
      <h1 className="text-4xl leading-tight font-bold">Security</h1>
      {required === "staff" && !viewer.twoFactorEnabled && (
        <Alert>Staff screens need two-step login. Switch it on below, then open them again.</Alert>
      )}
      <TwoStep enabled={viewer.twoFactorEnabled} />
      <ChangePassword />
    </div>
  );
}

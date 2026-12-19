import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-pay-50 text-pay">
        <ShieldCheck className="size-6" aria-hidden />
      </span>
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      <p className="mt-2 text-slate">
        For security, passwords are reset by your Admin. Ask them to set a new temporary password for your mobile
        number, then sign in and change it from <span className="font-medium text-ink">My profile</span>.
      </p>
      <ol className="mt-6 space-y-3 text-sm">
        <li className="flex gap-3"><Step n={1} />Contact your Admin or Sales Manager.</li>
        <li className="flex gap-3"><Step n={2} />Sign in with the temporary password they give you.</li>
        <li className="flex gap-3"><Step n={3} />Open My profile and choose a new password.</li>
      </ol>
      <Link href="/login" className={buttonClass("secondary", "md", "mt-8 w-full")}>Back to sign in</Link>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{n}</span>;
}

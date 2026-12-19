import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <Logo withWordmark={false} size={56} className="justify-center" />
        <h1 className="mt-6 text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-slate">The page does not exist, or you do not have access to it.</p>
        <Link href="/" className={buttonClass("primary", "md", "mt-6")}>Go to my dashboard</Link>
      </div>
    </main>
  );
}

import Link from "next/link";
import { APP_NAME } from "@/lib/config";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="poster inline-flex items-center gap-2.5 text-2xl">
      <img src="/logo.svg" alt="" className="h-6 w-auto" />
      <span>{APP_NAME}</span>
    </Link>
  );
}

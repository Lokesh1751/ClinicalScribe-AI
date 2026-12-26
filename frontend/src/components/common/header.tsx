import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function Header() {
  const ehrUrl =
    process.env.NEXT_PUBLIC_EHR_URL || "https://eleven.openemr.io/a/openemr";

  return (
    <header className="flex min-h-16 items-center justify-between border-b bg-background px-6">
      <Badge variant="secondary">Synthetic data only</Badge>

      {ehrUrl && (
        <a
          href={ehrUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Open EHR
          <ExternalLink size={15} />
        </a>
      )}
    </header>
  );
}

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading settings"
    >
      <div className="space-y-2">
        <Skeleton className="h-8 w-28 sm:h-9" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-3 w-56" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-4 w-60" />
          </CardHeader>
          <CardContent className="space-y-5">
            <Skeleton className="h-14 w-full rounded-xl" />
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Skeleton className="h-10 w-32 rounded-lg" />
              <Skeleton className="h-4 w-56" />
            </div>
            <div className="space-y-3 border-t border-border pt-5">
              <div className="flex items-start gap-2.5">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
              <Skeleton className="h-10 w-36 rounded-lg" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

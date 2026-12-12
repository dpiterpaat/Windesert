import { useQuery } from "@tanstack/react-query";
import { Activity, CheckCircle2, Clock, Users } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface Item {
  id: string;
  title: string;
}

// Placeholder fetcher. Replace with a real Supabase query, for example:
//
//   import { supabase } from "@/integrations/supabase/client";
//
//   const fetchItems = async (): Promise<Item[]> => {
//     const { data, error } = await supabase
//       .from("items")
//       .select("id, title")
//       .order("created_at", { ascending: false });
//     if (error) throw error;
//     return data ?? [];
//   };
const fetchItems = async (): Promise<Item[]> => {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return [
    { id: "1", title: "Example item one" },
    { id: "2", title: "Example item two" },
    { id: "3", title: "Example item three" },
  ];
};

const stats = [
  { label: "Active projects", value: "3", icon: Activity },
  { label: "Team members", value: "4", icon: Users },
  { label: "Tasks done", value: "12", icon: CheckCircle2 },
  { label: "Hours left", value: "36", icon: Clock },
];

const Dashboard = () => {
  const { user } = useAuth();
  const { data: items, isLoading, error } = useQuery({
    queryKey: ["items"],
    queryFn: fetchItems,
  });

  return (
    <AppLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-muted-foreground">Signed in as {user?.email}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardHeader>
              <CardDescription className="flex items-center justify-between">
                {label}
                <Icon className="size-4 text-muted-foreground" />
              </CardDescription>
              <CardTitle className="text-3xl">{value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Recent items</CardTitle>
          <CardDescription>Example data loaded with React Query.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-3/5" />
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">Could not load items.</p>
          ) : (
            <ul className="divide-y">
              {items?.map((item) => (
                <li key={item.id} className="py-2 text-sm">
                  {item.title}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </AppLayout>
  );
};

export default Dashboard;

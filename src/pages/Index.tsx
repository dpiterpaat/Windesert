import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import AppLayout from "@/components/layout/AppLayout";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const features = [
  {
    icon: Zap,
    title: "Fast to build",
    description: "Ship a working prototype in hours with a ready-made stack and UI kit.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by default",
    description: "Authentication and protected routes are wired up from the start.",
  },
  {
    icon: Sparkles,
    title: "Polished UI",
    description: "Accessible components and theme tokens keep everything consistent.",
  },
];

const Index = () => (
  <AppLayout className="py-0">
    <section className="flex flex-col items-center py-20 text-center md:py-28">
      <h1 className="max-w-3xl text-4xl font-bold tracking-tight md:text-6xl">
        Fix real problems, together.
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
        Fixathon is where ideas turn into working solutions. Sign in, open your dashboard and
        start building.
      </p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link to="/dashboard" className={cn(buttonVariants({ size: "lg" }), "px-6")}>
          Go to dashboard
          <ArrowRight />
        </Link>
        <Link to="/auth" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "px-6")}>
          Sign in
        </Link>
      </div>
    </section>

    <section className="grid gap-6 pb-20 md:grid-cols-3">
      {features.map(({ icon: Icon, title, description }) => (
        <Card key={title}>
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="size-5" />
            </div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
        </Card>
      ))}
    </section>
  </AppLayout>
);

export default Index;

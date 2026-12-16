import {
    ArrowRightIcon,
    BracketsCurlyIcon,
    ChartLineIcon,
    DatabaseIcon,
    GitBranchIcon,
    GlobeIcon,
    HammerIcon,
    HardDrivesIcon,
    RocketLaunchIcon,
    ShieldStarIcon,
    StackIcon,
    TerminalWindowIcon,
} from "@phosphor-icons/react/ssr";
import { HomeLayout } from "fumadocs-ui/layouts/home";
import type { ReactNode } from "react";
import { Provider, type ProviderProps } from "@/components/provider";
import { baseOptions } from "@/lib/layout.shared";

interface Feature {
    icon: ReactNode;
    title: string;
    description: string;
}

const features: Feature[] = [
    {
        icon: <StackIcon />,
        title: "Projects on a canvas",
        description:
            "Group services into projects and see how they connect. Compose files, databases, buckets and sandboxes live on one canvas.",
    },
    {
        icon: <GitBranchIcon />,
        title: "Git deploys and builds",
        description:
            "Deploy from Forgejo, GitHub or any Git server. Build images from your Dockerfiles or Railpack on your own cluster, no registry needed.",
    },
    {
        icon: <HammerIcon />,
        title: "Templates and databases",
        description:
            "One-click PostgreSQL, Redis, Forgejo, Jellyfin and more, with generated passwords and secrets and databases wired up automatically.",
    },
    {
        icon: <ChartLineIcon />,
        title: "Logs, metrics and terminals",
        description:
            "Stream logs, open a terminal and search history per resource. GreptimeDB and Alloy collect cluster metrics and logs for you.",
    },
    {
        icon: <HardDrivesIcon />,
        title: "Clusters and machines",
        description:
            "Create an Uncloud cluster over SSH or connect Kubernetes. Manage machines, domains, sidecars and monitoring from one dashboard.",
    },
    {
        icon: <DatabaseIcon />,
        title: "S3 buckets",
        description:
            "Create RustFS or Cloudflare R2 buckets and isolated access keys without leaving Clowder.",
    },
    {
        icon: <BracketsCurlyIcon />,
        title: "API first",
        description:
            "A versioned REST API with Terraform and Alchemy providers, plus MCP so your agents can deploy alongside you.",
    },
    {
        icon: <ShieldStarIcon />,
        title: "Self-hosted",
        description:
            "Your servers, your data. Organizations, members, API keys and notifications are built in.",
    },
    {
        icon: <GlobeIcon />,
        title: "Domains and TLS",
        description:
            "Apps get a free cluster domain or your own, with Caddy handling HTTPS. Ports and domains are declared in Compose.",
    },
];

const steps = [
    {
        icon: <TerminalWindowIcon />,
        title: "Install on your server",
        description:
            "Run the install script on a Linux server. It writes a Compose file and .env, then deploys Clowder.",
    },
    {
        icon: <RocketLaunchIcon />,
        title: "Connect a cluster",
        description:
            "Finish the wizard with the sidecar URL and token. Create a cluster over SSH or connect an existing one.",
    },
    {
        icon: <HammerIcon />,
        title: "Deploy a project",
        description:
            "Pick a template, an image or a Git repository. Edit variables, inspect logs and ship when ready.",
    },
];

function FeatureCard({ feature }: { feature: Feature }) {
    return (
        <div className="flex flex-col gap-2 rounded-2xl border bg-fd-card p-5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-fd-secondary text-fd-primary [&>svg]:size-5">
                {feature.icon}
            </div>
            <h3 className="mt-1 text-base font-semibold">{feature.title}</h3>
            <p className="text-sm leading-6 text-fd-muted-foreground">{feature.description}</p>
        </div>
    );
}

export function Landing(props: ProviderProps) {
    return (
        <Provider {...props}>
            <HomeLayout
                {...baseOptions()}
                links={[
                    { text: "Docs", url: "/docs" },
                    { text: "API reference", url: "/docs/api" },
                ]}
            >
                <main className="flex flex-col">
                    <section className="mx-auto flex w-full max-w-6xl flex-col items-center px-6 pt-16 pb-12 text-center sm:pt-24">
                        <h1 className="max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-6xl">
                            Deploy anything on your own servers.
                        </h1>
                        <p className="mt-5 max-w-xl text-pretty text-base leading-7 text-fd-muted-foreground sm:text-lg">
                            Clowder is a self-hosted PaaS built on Uncloud. A dashboard for your
                            clusters, projects, Compose files and databases, with the canvas and
                            workflow of Railway.
                        </p>
                        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                            <a
                                href="/docs/quickstart"
                                className="inline-flex h-10 items-center gap-2 rounded-lg bg-fd-primary px-4 text-sm font-medium text-fd-primary-foreground transition-colors hover:bg-fd-primary/90"
                            >
                                Get started
                                <ArrowRightIcon className="size-4" />
                            </a>
                            <a
                                href="/docs"
                                className="inline-flex h-10 items-center gap-2 rounded-lg border bg-fd-secondary px-4 text-sm font-medium transition-colors hover:bg-fd-accent"
                            >
                                Read the docs
                            </a>
                        </div>

                        <div className="mt-14 w-full rounded-2xl bg-fd-muted/50 p-1">
                            <img
                                src="/screenshots/quickstart/end_up_with.png"
                                alt="Clowder dashboard showing projects, clusters and recent deployments"
                                width={1616}
                                height={995}
                                className="w-full rounded-xl border bg-fd-background shadow-xs/5"
                            />
                        </div>
                    </section>

                    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-24">
                        <div className="max-w-2xl">
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                                Everything a PaaS should give you.
                            </h2>
                            <p className="mt-3 text-base leading-7 text-fd-muted-foreground">
                                No vendor lock-in. Clowder talks to Docker, Compose and Kubernetes
                                directly, and leaves your configuration where you can read it.
                            </p>
                        </div>
                        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {features.map((feature) => (
                                <FeatureCard key={feature.title} feature={feature} />
                            ))}
                        </div>
                    </section>

                    <section className="border-y bg-fd-muted/30">
                        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-16 lg:grid-cols-2 sm:py-24">
                            <div>
                                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                                    A canvas, not a pile of YAML.
                                </h2>
                                <p className="mt-3 text-base leading-7 text-fd-muted-foreground">
                                    Every project is a canvas of resources. Open a service to edit
                                    its Compose file and variables, read its logs, open a terminal
                                    or check its metrics. Connection lines show which resources
                                    reference each other&apos;s variables.
                                </p>
                                <ul className="mt-6 flex flex-col gap-3 text-sm">
                                    {[
                                        "Stage edits, then deploy when you are ready",
                                        "Per-resource .env with cross-resource references",
                                        "Deployment history with live build and deploy logs",
                                        "Databases, volumes and config files in trays under each resource",
                                    ].map((item) => (
                                        <li key={item} className="flex items-start gap-2.5">
                                            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-fd-primary" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div className="rounded-2xl bg-fd-muted/60 p-1">
                                <img
                                    src="/screenshots/concepts/trays_and_connection_line.png"
                                    alt="A project canvas with resources, connection lines and resource trays"
                                    width={1619}
                                    height={995}
                                    className="w-full rounded-xl border bg-fd-background shadow-xs/5"
                                />
                            </div>
                        </div>
                    </section>

                    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-24">
                        <div className="mx-auto max-w-2xl text-center">
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                                From a fresh server to your first deploy.
                            </h2>
                            <p className="mt-3 text-base leading-7 text-fd-muted-foreground">
                                One script installs Clowder on a server. Everything else happens in
                                the dashboard.
                            </p>
                        </div>
                        <div className="mt-10 grid gap-4 md:grid-cols-3">
                            {steps.map((step, index) => (
                                <div
                                    key={step.title}
                                    className="flex flex-col gap-2 rounded-2xl border bg-fd-card p-5"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex size-9 items-center justify-center rounded-lg bg-fd-secondary text-fd-primary [&>svg]:size-5">
                                            {step.icon}
                                        </div>
                                        <span className="font-mono text-xs text-fd-muted-foreground">
                                            0{index + 1}
                                        </span>
                                    </div>
                                    <h3 className="mt-1 text-base font-semibold">{step.title}</h3>
                                    <p className="text-sm leading-6 text-fd-muted-foreground">
                                        {step.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                        <div className="mt-6 rounded-2xl bg-fd-muted/50 p-1">
                            <pre className="overflow-x-auto rounded-xl border bg-fd-code p-4 font-mono text-sm text-fd-code-foreground">
                                <code>
                                    curl -fsSL
                                    https://raw.githubusercontent.com/clowder-run/Clowder/master/scripts/install.sh
                                    | bash
                                </code>
                            </pre>
                        </div>
                    </section>

                    <section className="border-t">
                        <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-6 py-16 text-center sm:py-20">
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                                Ready to run your own platform?
                            </h2>
                            <p className="mt-3 max-w-lg text-base leading-7 text-fd-muted-foreground">
                                Read the quickstart or browse the documentation to see how clusters,
                                projects and resources fit together.
                            </p>
                            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                                <a
                                    href="/docs/quickstart"
                                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-fd-primary px-4 text-sm font-medium text-fd-primary-foreground transition-colors hover:bg-fd-primary/90"
                                >
                                    Quickstart
                                    <ArrowRightIcon className="size-4" />
                                </a>
                                <a
                                    href="https://github.com/clowder-run/clowder"
                                    rel="noreferrer noopener"
                                    target="_blank"
                                    className="inline-flex h-10 items-center rounded-lg border bg-fd-secondary px-4 text-sm font-medium transition-colors hover:bg-fd-accent"
                                >
                                    View on GitHub
                                </a>
                            </div>
                        </div>
                    </section>
                </main>
            </HomeLayout>
        </Provider>
    );
}

export interface ComparisonRow {
    feature: string;
    clowder: string;
    other: string;
}

export interface ComparisonFaq {
    question: string;
    answer: string;
}

export interface Comparison {
    slug: string;
    name: string;
    title: string;
    description: string;
    headline: string;
    tldr: string;
    /** Each tool in a sentence, under its name. */
    clowderLine: string;
    otherLine: string;
    /** Where they differ. */
    rows: readonly ComparisonRow[];
    /** What both do. */
    same: readonly string[];
    chooseClowder: readonly string[];
    chooseOther: readonly string[];
    faqs: readonly ComparisonFaq[];
}

export const comparisons: readonly Comparison[] = [
    {
        slug: "railway",
        name: "Railway",
        title: "Clowder vs Railway - Open-Source Self-Hosted Alternative",
        description:
            "Compare Clowder and Railway. The same kind of project canvas, variable references and deploys, running on your own servers with no usage bill.",
        headline: "The Railway workflow, on servers you own.",
        tldr: "Railway is a hosted cloud billed by usage. Clowder is software you run on servers or a Kubernetes cluster you already pay for.",
        clowderLine: "The same kind of canvas, running on servers you already pay for.",
        otherLine: "A hosted cloud. Nothing to install or patch, billed by usage.",
        rows: [
            {
                feature: "Where it runs",
                clowder: "Any VPS, your own hardware or a Kubernetes cluster",
                other: "Railway’s cloud",
            },
            {
                feature: "What you pay",
                clowder: "Your server bill. Clowder is free",
                other: "A monthly plan plus usage",
            },
            {
                feature: "Several machines",
                clowder: "One WireGuard mesh across any providers",
                other: "Regions that Railway manages",
            },
            {
                feature: "If you leave",
                clowder: "Your apps keep running. They’re plain Compose files and manifests",
                other: "You move them to another host",
            },
            {
                feature: "SSO and audit logs",
                clowder: "Included",
                other: "On Enterprise, or with a yearly commitment",
            },
        ],
        same: [
            "A canvas of services with lines between them",
            "Variables that point at other services",
            "S3 buckets as part of the project",
        ],
        chooseClowder: [
            "You want the canvas without a usage bill",
            "You already rent or own servers",
            "Your data has to stay on your own machines",
            "You need SSO and audit logs without an enterprise contract",
        ],
        chooseOther: [
            "You never want to patch a Linux server",
            "You run small apps and like paying by usage",
        ],
        faqs: [
            {
                question: "Is it cheaper than Railway?",
                answer: "It depends on what you run. Clowder costs nothing, so your bill is your server bill, however many services you put on it.",
            },
            {
                question: "Does Clowder have the canvas and variable references?",
                answer: "Yes. Services, databases and buckets sit on a canvas, and {{ service.KEY }} references resolve on every deploy.",
            },
            {
                question: "What happens if I stop using Clowder?",
                answer: "Your apps keep running. They’re deployed to Uncloud or Kubernetes from standard files, and no Clowder proxy sits in front of your traffic.",
            },
        ],
    },
    {
        slug: "coolify",
        name: "Coolify",
        title: "Clowder vs Coolify - Self-Hosted PaaS Comparison",
        description:
            "Compare Clowder and Coolify. A project canvas, a WireGuard mesh across machines, builds without a registry, and Kubernetes next to Docker.",
        headline: "A canvas over a mesh of machines, with no registry to run.",
        tldr: "Coolify manages Docker servers through lists and forms, with a large library of one-click services. Clowder puts a canvas over a WireGuard mesh of machines, or over Kubernetes.",
        clowderLine: "A canvas over a mesh of machines, or over Kubernetes.",
        otherLine: "A dashboard over Docker servers, with hundreds of one-click services.",
        rows: [
            {
                feature: "Runs on",
                clowder: "Uncloud or Kubernetes",
                other: "Docker or Docker Swarm",
            },
            {
                feature: "A project looks like",
                clowder: "A canvas with environments and connections",
                other: "Lists and forms",
            },
            {
                feature: "Several machines",
                clowder: "One WireGuard mesh across any providers",
                other: "Separate servers, with your own load balancer in front",
            },
            {
                feature: "Images you build",
                clowder: "Sent straight to each machine",
                other: "Go through a registry to reach other servers",
            },
            {
                feature: "S3 buckets",
                clowder: "On the canvas, each with its own keys",
                other: "For backups",
            },
            {
                feature: "Infrastructure as code",
                clowder: "An official Alchemy provider in TypeScript",
                other: "REST API and CLI",
            },
        ],
        same: [
            "Open source and free to self-host",
            "Builds with your Dockerfile, or Railpack without one",
            "Databases, templates and HTTPS domains",
        ],
        chooseClowder: [
            "You want to see how your services connect",
            "You run several machines and want one private network",
            "You also deploy to Kubernetes",
            "You want your projects in code",
        ],
        chooseOther: [
            "You want its library of 360+ one-click services",
            "You’d rather pay for a hosted dashboard",
        ],
        faqs: [
            {
                question: "How do several servers work in each?",
                answer: "Clowder joins them into one encrypted WireGuard mesh, even across providers, and sends built images straight to each machine. Coolify deploys to each server on its own, with a registry to share images.",
            },
            {
                question: "Can Clowder manage Kubernetes as well as Docker Compose?",
                answer: "Yes. Connect a Kubernetes cluster and deploy manifests from the same dashboard.",
            },
            {
                question: "Is Clowder free?",
                answer: "Yes. It’s open source under Apache 2.0 with every feature included, SSO and audit logs too.",
            },
        ],
    },
    {
        slug: "dokploy",
        name: "Dokploy",
        title: "Clowder vs Dokploy - Self-Hosted PaaS Comparison",
        description:
            "Compare Clowder and Dokploy. A WireGuard mesh or Docker Swarm, a project canvas, S3 buckets, Kubernetes, and SSO without a paid license.",
        headline: "Built on Uncloud and Kubernetes, not Docker Swarm.",
        tldr: "Dokploy is a dashboard for Docker and Docker Swarm. Clowder runs on Uncloud or Kubernetes, with SSO and audit logs included in the free version.",
        clowderLine: "A canvas on Uncloud or Kubernetes, with every feature included.",
        otherLine: "A clean dashboard for Docker and Docker Swarm.",
        rows: [
            {
                feature: "Runs on",
                clowder: "Uncloud or Kubernetes",
                other: "Docker or Docker Swarm",
            },
            {
                feature: "A project looks like",
                clowder: "A canvas with environments and connections",
                other: "Cards and lists",
            },
            {
                feature: "Several machines",
                clowder: "One WireGuard mesh, no registry needed",
                other: "A Docker Swarm, with a registry",
            },
            {
                feature: "SSO and audit logs",
                clowder: "Included",
                other: "With an Enterprise license",
            },
            {
                feature: "S3 buckets",
                clowder: "On the canvas, each with its own keys",
                other: "For backups",
            },
            {
                feature: "Infrastructure as code",
                clowder: "An official Alchemy provider in TypeScript",
                other: "REST API and CLI",
            },
        ],
        same: [
            "Free to self-host",
            "Builds with your Dockerfile, or Railpack without one",
            "Databases and HTTPS domains",
        ],
        chooseClowder: [
            "You want several machines without running Docker Swarm",
            "You need SSO and audit logs for free",
            "You want to see how your services connect",
            "You also deploy to Kubernetes",
        ],
        chooseOther: [
            "Your team already runs Docker Swarm and Traefik",
            "You want a managed cloud, priced per server",
        ],
        faqs: [
            {
                question: "Why Uncloud instead of Docker Swarm?",
                answer: "It’s an encrypted WireGuard mesh between machines in any region, with HTTPS on each of them. There’s no quorum to look after and no registry to run.",
            },
            {
                question: "Are SSO and audit logs free in Clowder?",
                answer: "Yes. There’s no paid tier with extra features.",
            },
            {
                question: "Can I bring my Docker Compose files?",
                answer: "Yes. Clowder uses standard Compose, plus x-ports for public HTTPS domains.",
            },
        ],
    },
];

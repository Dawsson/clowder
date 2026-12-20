<script lang="ts">
    import { Lazy } from "$lib/lazy.svelte";
    import LazyError from "$lib/components/shared/lazy-error.svelte";
    import {
        activeSection,
        sectionParser,
        settingsGroups,
    } from "$lib/components/settings/settings-sections";
    import { isOwner } from "@clowder/db/roles";
    import { useQueryState } from "nuqs-svelte";

    let { data } = $props();

    const organization = $derived(
        data.organizations.find(
            (item) => item.id === data.activeOrganizationId,
        ),
    );

    const canManage = $derived(
        organization ? isOwner(organization.role) : false,
    );

    // The settings sidebar links to each section with ?section=.
    const section = useQueryState("section", sectionParser);

    const active = $derived(
        activeSection(
            settingsGroups(organization, data.user.role === "admin"),
            section.current,
        ),
    );

    const profile = new Lazy(
        () =>
            import("$lib/components/settings/profile-settings.svelte"),
    );

    const preferences = new Lazy(
        () =>
            import("$lib/components/settings/preferences-settings.svelte"),
    );

    const password = new Lazy(
        () =>
            import("$lib/components/settings/password-settings.svelte"),
    );

    const sessions = new Lazy(
        () =>
            import("$lib/components/settings/session-settings.svelte"),
    );

    const orgGeneral = new Lazy(
        () =>
            import("$lib/components/settings/organization-general.svelte"),
    );

    const orgMembers = new Lazy(
        () =>
            import("$lib/components/settings/organization-members.svelte"),
    );

    const orgSandboxImages = new Lazy(
        () =>
            import("$lib/components/settings/organization-sandbox-images.svelte"),
    );

    const orgNotifications = new Lazy(
        () =>
            import("$lib/components/settings/organization-notifications.svelte"),
    );

    const orgSso = new Lazy(
        () =>
            import("$lib/components/settings/organization-sso.svelte"),
    );

    const orgApiKeys = new Lazy(
        () =>
            import("$lib/components/settings/organization-api-keys.svelte"),
    );

    const orgAuditLog = new Lazy(
        () =>
            import("$lib/components/settings/organization-audit-log.svelte"),
    );

    const orgDanger = new Lazy(
        () =>
            import("$lib/components/settings/organization-danger.svelte"),
    );

    const activeSlot = $derived.by(() => {
        switch (active) {
            case "profile":
                return profile;
            case "preferences":
                return preferences;
            case "security":
                return password.error ? password : sessions;
            case "organization":
                return orgGeneral;
            case "members":
                return orgMembers;
            case "sandbox-images":
                return orgSandboxImages;
            case "notifications":
                return orgNotifications;
            case "single-sign-on":
                return orgSso;
            case "api-keys":
                return orgApiKeys;
            case "audit-log":
                return orgAuditLog;
            case "danger":
                return orgDanger;
            default:
                return undefined;
        }
    });

    $effect(() => {
        if (active === "security") {
            password.load();
            sessions.load();
        } else {
            activeSlot?.load();
        }
    });
</script>

<svelte:head><title>Settings / Clowder</title></svelte:head>
<div class="mx-auto w-full max-w-2xl pt-6 sm:pt-8">
    {#if activeSlot?.error}
        <LazyError
            error={activeSlot.error}
            onretry={() => {
                if (active === "security") {
                    if (password.error) password.retry();

                    if (sessions.error) sessions.retry();
                } else {
                    activeSlot.retry();
                }
            }}
        />
    {:else if active === "profile" && profile.current}
        <profile.current user={data.user} />
    {:else if active === "preferences" && preferences.current}
        <preferences.current />
    {:else if active === "security"}
        <div class="space-y-10">
            {#if password.current}
                <password.current />
            {/if}
            {#if sessions.current}
                <sessions.current />
            {/if}
        </div>
    {:else if organization}
        {#if active === "organization" && orgGeneral.current}
            <orgGeneral.current {organization} {canManage} />
        {:else if active === "members" && orgMembers.current}
            <orgMembers.current
                organizationId={organization.id}
                currentUserEmail={data.user.email}
                {canManage}
            />
        {:else if active === "sandbox-images" && orgSandboxImages.current}
            <orgSandboxImages.current />
        {:else if active === "notifications" && orgNotifications.current}
            <orgNotifications.current />
        {:else if active === "single-sign-on" && orgSso.current}
            <orgSso.current />
        {:else if active === "api-keys" && orgApiKeys.current}
            <orgApiKeys.current {organization} />
        {:else if active === "audit-log" && orgAuditLog.current}
            <orgAuditLog.current />
        {:else if active === "danger" && orgDanger.current}
            <orgDanger.current {organization} />
        {/if}
    {/if}
</div>

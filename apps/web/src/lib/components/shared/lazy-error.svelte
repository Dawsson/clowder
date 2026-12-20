<script lang="ts">
    import {
        Alert,
        AlertAction,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import { Button } from "$lib/components/ui/button";

    let {
        error,
        onretry,
    }: {
        error: Error;
        onretry: () => void;
    } = $props();
</script>

<Alert variant="error" class="m-4 w-auto">
    <AlertDescription>
        Unable to load this section: {error.message}
    </AlertDescription>
    <AlertAction>
        <Button size="sm" variant="outline" onclick={onretry}>
            Retry
        </Button>
    </AlertAction>
</Alert>

import { Client, type Notification } from "pg";
import type { Database } from "./index";

type ChangeSubscriber = {
    id?: string;
    pending: Map<string, string>;
    failure?: Error;
    wake?: () => void;
};

type ChannelListener = {
    client: Client;
    ready: Promise<void>;
    subscribers: Set<ChangeSubscriber>;
};

// One LISTEN connection per database and channel, shared by every subscriber in this process.
const channelListeners = new WeakMap<Database, Map<string, ChannelListener>>();

function openChannel(db: Database, channel: string, channels: Map<string, ChannelListener>) {
    // LISTEN requires a session, not a transaction-pooled connection. Keep the long-lived
    // listener outside the query pool so subscribers cannot starve their own reads.
    const client = new Client(db.$client.options);
    const subscribers = new Set<ChangeSubscriber>();

    // A broken connection fails its current subscribers; the next one opens a fresh listener.
    const fail = (error: Error) => {
        if (channels.get(channel) === listener) channels.delete(channel);

        for (const subscriber of subscribers) {
            subscriber.failure ??= error;
            subscriber.wake?.();
        }
    };

    client.on("notification", (notification: Notification) => {
        if (notification.channel !== channel || !notification.payload) return;

        // The triggers send two UUIDs separated by ':', never log text or Compose input.
        const [id, relatedId] = notification.payload.split(":");

        if (!id || !relatedId) return;

        for (const subscriber of subscribers) {
            if (subscriber.id && subscriber.id !== id) continue;

            subscriber.pending.set(id, relatedId);
            subscriber.wake?.();
        }
    });
    client.on("error", fail);
    client.on("end", () => fail(new Error("Notification connection closed.")));

    const ready = client.connect().then(async () => {
        await client.query(`LISTEN ${channel}`);
    });

    ready.catch(fail);

    const listener: ChannelListener = { client, ready, subscribers };

    return listener;
}

function joinChannel(db: Database, channel: string, subscriber: ChangeSubscriber) {
    let channels = channelListeners.get(db);

    if (!channels) {
        channels = new Map();
        channelListeners.set(db, channels);
    }

    let listener = channels.get(channel);

    if (!listener) {
        listener = openChannel(db, channel, channels);
        channels.set(channel, listener);
    }

    listener.subscribers.add(subscriber);

    return listener;
}

async function leaveChannel(
    db: Database,
    channel: string,
    listener: ChannelListener,
    subscriber: ChangeSubscriber,
) {
    listener.subscribers.delete(subscriber);

    if (listener.subscribers.size > 0) return;

    // Unregister before closing, so a subscriber joining meanwhile opens a fresh listener.
    const channels = channelListeners.get(db);

    if (channels?.get(channel) === listener) channels.delete(channel);

    await listener.client.end().catch(() => undefined);
}

/**
 * The pairs of IDs the triggers notify a channel with, only those starting with `id` when given.
 * The null IDs are a subscription-ready event: read once then to close the list/read race.
 */
export async function* watchChannel(
    db: Database,
    channel: string,
    options: { signal?: AbortSignal; id?: string } = {},
): AsyncGenerator<{ id: string | null; relatedId: string | null }> {
    const { signal, id: watchedId } = options;

    if (signal?.aborted) return;

    const subscriber: ChangeSubscriber = { id: watchedId, pending: new Map() };
    const listener = joinChannel(db, channel, subscriber);
    const abort = () => subscriber.wake?.();

    signal?.addEventListener("abort", abort, { once: true });

    try {
        // pg can leave connect() pending when end() interrupts the handshake.
        const interrupted = new Promise<void>((resolve) => {
            subscriber.wake = resolve;
        });

        await Promise.race([listener.ready, interrupted]);
        subscriber.wake = undefined;

        if (signal?.aborted) return;

        if (subscriber.failure) throw subscriber.failure;

        // Notifications are already buffered before the caller performs its first read.
        yield { id: null, relatedId: null };

        while (!signal?.aborted) {
            if (subscriber.failure) throw subscriber.failure;

            if (subscriber.pending.size === 0) {
                await new Promise<void>((resolve) => {
                    subscriber.wake = resolve;
                });
                subscriber.wake = undefined;
                continue;
            }

            for (const [id, relatedId] of subscriber.pending) {
                subscriber.pending.delete(id);

                if (signal?.aborted) return;

                yield { id, relatedId };
            }
        }
    } catch (error) {
        if (!signal?.aborted) throw error;
    } finally {
        signal?.removeEventListener("abort", abort);
        await leaveChannel(db, channel, listener, subscriber);
    }
}

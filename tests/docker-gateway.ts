import { spawnSync } from "node:child_process";
import { isIP } from "node:net";

/**
 * The Docker bridge gateway: a private host address, like a LAN server, that test servers and
 * containers are reached through, since Clowder refuses loopback.
 */
export function dockerGateway() {
    const gateway = spawnSync(
        "docker",
        ["network", "inspect", "bridge", "-f", "{{(index .IPAM.Config 0).Gateway}}"],
        { encoding: "utf8" },
    ).stdout.trim();

    if (isIP(gateway) !== 4) throw new Error("Unable to find the Docker bridge gateway");

    return gateway;
}

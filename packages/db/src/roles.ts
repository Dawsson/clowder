/** Better Auth stores several roles comma-separated. */
export function isOwner(role: string) {
    return role.split(",").some((item) => item.trim() === "owner");
}

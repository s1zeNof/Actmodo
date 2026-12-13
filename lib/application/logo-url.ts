export function workspaceLogoUrl(
  path: string | null | undefined,
  origin: string | undefined,
) {
  if (!path || !origin || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/.test(path))
    return null;
  return `${origin.replace(/\/$/, "")}/storage/v1/object/public/workspace-logos/${path}`;
}

export function userAvatarUrl(
  path: string | null | undefined,
  origin: string | undefined,
) {
  if (!path || !origin || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/.test(path))
    return null;
  return `${origin.replace(/\/$/, "")}/storage/v1/object/public/user-avatars/${path}`;
}

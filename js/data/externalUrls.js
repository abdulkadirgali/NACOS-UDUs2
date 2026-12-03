const CLASS_INVITE_HOSTS = new Set([
  'chat.whatsapp.com',
  'wa.me',
  't.me',
  'telegram.me',
  'telegram.dog',
]);

export function normalizeClassInviteUrl(value) {
  let url;
  try {
    url = new URL(String(value ?? '').trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' || url.username || url.password || url.port
      || !CLASS_INVITE_HOSTS.has(url.hostname.toLowerCase())) {
    return null;
  }

  return url.toString();
}

export function safeInternalHref(value, origin) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return null;
  try {
    const url = new URL(value, origin);
    return url.origin === origin ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}

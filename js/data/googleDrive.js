export function normalizeGoogleDriveShareUrl(value) {
  let url;
  try {
    url = new URL(String(value || '').trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;

  const fileId = '[A-Za-z0-9_-]+';
  const driveFile = url.hostname === 'drive.google.com'
    && (
      new RegExp(`^/file/d/${fileId}/(view|edit|preview)/?$`).test(url.pathname)
      || (
        /^\/(open|uc)\/?$/.test(url.pathname)
        && new RegExp(`^${fileId}$`).test(url.searchParams.get('id') || '')
      )
    );
  const docsFile = url.hostname === 'docs.google.com'
    && (
      new RegExp(`^/(document|spreadsheets|presentation)/d/${fileId}/(edit|view|preview|copy)/?$`).test(url.pathname)
      || new RegExp(`^/forms/d/(e/)?${fileId}/(edit|viewform)/?$`).test(url.pathname)
    );

  return driveFile || docsFile ? url.toString() : null;
}

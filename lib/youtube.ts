// Keep only channel destinations. Drop sharing parameters and never store an arbitrary host.
export function youtubeChannelUrl(input: string): string | undefined {
  const value = input.trim();
  const root = 'https://www.youtube.com/';
  let path = value;
  if (!value.startsWith('@')) {
    const match = /^(?:https?:\/\/)?(?:(?:www|m)\.)?youtube\.com\/([^?#]+)(?:[?#].*)?$/i.exec(value);
    if (!match) return;
    try {
      path = decodeURIComponent(match[1]).replace(/\/$/, '');
    } catch {
      return;
    }
  }

  if (/^@[\p{L}\p{N}][\p{L}\p{M}\p{N}_.·-]*$/u.test(path)) {
    return root + path.normalize('NFC').toLowerCase().normalize('NFC');
  }
  // Channel IDs are case-sensitive.
  if (/^channel\/UC[\w-]{22}$/.test(path) || /^(?:c|user)\/[\p{L}\p{N}][\p{L}\p{M}\p{N}_.-]*$/u.test(path)) {
    return root + path;
  }
}

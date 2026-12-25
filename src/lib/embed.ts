/* YouTube/Vimeo player address. Started by scrolling into view it's muted and loops (browsers block sound without a tap). */
export function embedUrl(src: string, auto: boolean): string {
  let u: URL;
  try {
    u = new URL(src);
  } catch {
    return src;
  }
  u.searchParams.set("autoplay", "1");
  if (/youtube/.test(u.hostname)) {
    u.searchParams.set("rel", "0");
    u.searchParams.set("playsinline", "1");
    if (auto) {
      u.searchParams.set("mute", "1");
      u.searchParams.set("loop", "1");
      u.searchParams.set("playlist", u.pathname.split("/").pop() ?? "");
    }
  } else if (/vimeo/.test(u.hostname) && auto) {
    u.searchParams.set("muted", "1");
    u.searchParams.set("loop", "1");
  }
  return u.toString();
}

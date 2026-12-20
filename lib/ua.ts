const BOT =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|slack|vkshare|pinterest|lighthouse|pagespeed|gtmetrix|headless|phantom|puppeteer|playwright|selenium|curl|wget|python|axios|node-fetch|go-http|java\/|okhttp|httpclient|preview|monitor|uptime|scan/i;

export function isBot(ua: string): boolean {
  return !ua || BOT.test(ua);
}

export function parseUa(ua: string, screenW: number | null) {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung Internet'
        : /Firefox\/|FxiOS/.test(ua)
          ? 'Firefox'
          : /Chrome\/|CriOS/.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : 'Other';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /iPhone|iPad|iPod/.test(ua)
      ? 'iOS'
      : /Android/.test(ua)
        ? 'Android'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /CrOS/.test(ua)
            ? 'ChromeOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Other';
  const tablet = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua));
  const mobile = /Mobi|iPhone|iPod/.test(ua);
  const device = tablet ? 'Tablet' : mobile ? 'Mobile' : screenW && screenW < 768 ? 'Mobile' : 'Desktop';
  return { browser, os, device };
}

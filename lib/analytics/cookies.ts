// Deletes first-party cookies by name prefix when consent is withdrawn. A tracker may have
// set them on the host or on a parent domain (".varazskep.hu"), so every candidate domain
// is tried; an expiry for a domain that holds no such cookie is a no-op.
export function deleteCookies(prefixes: string[]): void {
  if (typeof document === "undefined") return;

  const names = document.cookie
    .split(";")
    .map((part) => part.split("=")[0]?.trim() ?? "")
    .filter((name) => name && prefixes.some((p) => name.startsWith(p)));
  if (names.length === 0) return;

  const labels = window.location.hostname.split(".");
  const domains: (string | null)[] = [null];
  for (let i = 0; i < labels.length - 1; i++) {
    const domain = labels.slice(i).join(".");
    domains.push(domain, `.${domain}`);
  }

  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ""}`;
    }
  }
}

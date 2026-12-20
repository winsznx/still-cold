/** Caches every built file on the first visit, so the second one needs no network. */
export function registerOffline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const url = new URL('../sw.js', document.baseURI)
  navigator.serviceWorker.register(url).catch((error: unknown) => {
    console.warn('Offline use is not available in this browser.', error)
  })
}

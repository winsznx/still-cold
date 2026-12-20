interface BrandedNavigator {
  userAgent: string
  userAgentData?: { brands: { brand: string }[]; mobile: boolean }
}

export type DeviceClass = 'phone or tablet' | 'computer'

/** For labels in evidence exports only. Detection never branches on the name. */
export function browserName(nav: BrandedNavigator = navigator as BrandedNavigator): string {
  const brands = nav.userAgentData?.brands.map((b) => b.brand) ?? []
  if (brands.includes('Microsoft Edge') || /Edg\//.test(nav.userAgent)) return 'Edge'
  if (brands.includes('Google Chrome')) return 'Chrome'
  if (/Firefox\//.test(nav.userAgent)) return 'Firefox'
  if (/CriOS|FxiOS|iPhone|iPad/.test(nav.userAgent)) return 'iOS browser'
  if (/Chrome\//.test(nav.userAgent)) return brands.length > 0 ? 'Chromium' : 'Chrome'
  if (/Safari\//.test(nav.userAgent)) return 'Safari'
  return 'Browser'
}

export function deviceClass(nav: BrandedNavigator = navigator as BrandedNavigator): DeviceClass {
  const mobile = nav.userAgentData?.mobile ?? /Android|iPhone|iPad|Mobile/.test(nav.userAgent)
  return mobile ? 'phone or tablet' : 'computer'
}

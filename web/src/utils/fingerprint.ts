// web/src/utils/fingerprint.ts

function simpleHash(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash |= 0
  }
  return Math.abs(hash).toString(16).padStart(8, '0')
}

export interface GuestDeviceInfo {
  guestId: string
  displayName: string
  browser: string
  os: string
}

export function getGuestDeviceInfo(): GuestDeviceInfo {
  const STORAGE_KEY = 'weave_guest_fingerprint'
  let storedSeed = ''
  try {
    storedSeed = localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    // ignore
  }

  if (!storedSeed) {
    storedSeed = Math.random().toString(36).slice(2, 10)
    try {
      localStorage.setItem(STORAGE_KEY, storedSeed)
    } catch {
      // ignore
    }
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  let os = '设备'
  if (/Macintosh|Mac OS X/i.test(ua)) os = 'Mac'
  else if (/Windows/i.test(ua)) os = 'Windows'
  else if (/Android/i.test(ua)) os = 'Android'
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS'
  else if (/Linux/i.test(ua)) os = 'Linux'

  let browser = '浏览器'
  if (/Edg\//i.test(ua)) browser = 'Edge'
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome'
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari'
  else if (/Firefox\//i.test(ua)) browser = 'Firefox'

  const screenInfo =
    typeof window !== 'undefined' && window.screen ? `${window.screen.width}x${window.screen.height}` : ''
  const lang = typeof navigator !== 'undefined' ? navigator.language : 'zh'
  let tz = ''
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    // ignore
  }

  const rawFingerprint = `${storedSeed}|${ua}|${screenInfo}|${lang}|${tz}`
  const hash = simpleHash(rawFingerprint).slice(0, 8)
  const shortId = hash.slice(0, 4)

  const guestId = `guest-${hash}`
  const displayName = `访客 (${browser}·${os} #${shortId})`

  return {
    guestId,
    displayName,
    browser,
    os,
  }
}

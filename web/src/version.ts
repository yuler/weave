declare const __BUILD_TIME__: string
declare const __GIT_HASH__: string

export const BUILD_TIME: string = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : 'dev'
export const GIT_HASH: string = typeof __GIT_HASH__ !== 'undefined' ? __GIT_HASH__ : 'local'
export const VERSION: string = `${GIT_HASH} · ${BUILD_TIME}`

export const WEAVE_ASCII_LOGO = `
 _       __                     
| |     / /__  ____ __   _____ 
| | /| / / _ \\/ __ \`/ | / / _ \\
| |/ |/ /  __/ /_/ /| |/ /  __/
|__/|__/\\___/\\__,_/ |___/\\___/ 
`.trim()

export function printConsoleBanner(): void {
  if (typeof window === 'undefined') return

  const bannerStyle = 'color: #6366f1; font-family: monospace; font-size: 11px; font-weight: bold; line-height: 1.25;'
  const titleStyle = 'color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-size: 12px; font-weight: 600;'
  const labelStyle = 'color: #64748b; font-family: monospace; font-size: 11px;'
  const valStyle = 'color: #0f172a; font-family: monospace; font-size: 11px; font-weight: 600;'

  console.log(
    `%c${WEAVE_ASCII_LOGO}\n\n%cWeave Collaborative Workspace\n%cVersion:    %c${GIT_HASH}\n%cBuild Time: %c${BUILD_TIME}`,
    bannerStyle,
    titleStyle,
    labelStyle,
    valStyle,
    labelStyle,
    valStyle,
  )
}

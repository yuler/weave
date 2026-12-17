import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// 字数简化显示：不足千显示原数，千以上以千为单位保留一位小数
export function formatCompactCount(count: number): string {
  if (count < 1000) {
    return String(count)
  }
  const k = count / 1000
  const formatted = k.toFixed(1)
  const clean = formatted.endsWith('.0') ? formatted.slice(0, -2) : formatted
  return `${clean}千`
}

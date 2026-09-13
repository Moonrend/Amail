import { validationError } from '../errors.js'

export function parseAddressField(input: string): { name?: string; address?: string } {
  const trimmed = input.trim()
  if (!trimmed) return {}

  const match = trimmed.match(/^"?([^"<]*)"?\s*<([^>]+)>$/)
  if (match) {
    return { name: match[1].trim() || undefined, address: match[2].trim() }
  }
  if (trimmed.includes('@')) return { address: trimmed }
  return { name: trimmed }
}

export function formatMailAddress(name: string | undefined, address: string): string {
  const n = name?.trim()
  if (n) return `${n} <${address}>`
  return address
}

/** 规范化 to/cc/bcc/reply_to：有显示名时统一成 `名字 <邮箱>`。 */
export function normalizeAddressList(val: string | string[] | undefined): string[] {
  if (!val) return []
  const items = Array.isArray(val) ? val : [val]
  return items.map((item) => {
    const parsed = parseAddressField(item)
    if (parsed.name && parsed.address) return formatMailAddress(parsed.name, parsed.address)
    return parsed.address || item.trim()
  }).filter(Boolean)
}

/**
 * 实际发件邮箱永远用通道配置（from_address，否则 username）。
 * API 的 from 只取显示名；传入的邮箱会被丢掉。
 */
export function resolveFrom(
  inputFrom: string | undefined,
  config: { fromAddress: string | null; fromName: string | null; username: string | null },
): string {
  const sendingEmail = (config.fromAddress || config.username || '').trim()
  if (!sendingEmail) {
    throw validationError('发件通道未配置发件地址，请在后台「发件人覆盖」中填写')
  }

  let name = config.fromName?.trim() || undefined
  if (inputFrom) {
    const parsed = parseAddressField(inputFrom)
    if (parsed.name) name = parsed.name
  }

  return formatMailAddress(name, sendingEmail)
}

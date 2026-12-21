/** The SHA-256 of a file's bytes as lowercase hex, computed in the browser (Web Crypto). */
export async function sha256Hex(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Copies text to the clipboard. Rejects when the browser refuses (no permission, no secure context). */
export async function copyText(value: string): Promise<void> {
  await navigator.clipboard.writeText(value)
}

const TEXT_EXTENSIONS = /\.(txt|csv|tsv|md|json|xml|html?|rtf)$/i
const TEXT_TYPES = ['application/json', 'application/xml', 'application/csv']

/** Whether the browser can read this file as text: a text type or extension. A PDF or a workbook cannot, and is not sent. */
export function isTextFile(file: Pick<File, 'name' | 'type'>): boolean {
  return file.type.startsWith('text/') || TEXT_TYPES.includes(file.type) || TEXT_EXTENSIONS.test(file.name)
}

/** The first 1,000,000 characters of a text file (R-6's limit), or '' when it is not text or cannot be read. */
export async function readText(file: File): Promise<string> {
  if (!isTextFile(file)) return ''
  try {
    return (await file.text()).slice(0, 1_000_000)
  } catch {
    return ''
  }
}

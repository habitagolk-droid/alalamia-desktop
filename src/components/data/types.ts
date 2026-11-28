export interface DataColumn {
  key: string
  label: string
  align?: 'start' | 'center' | 'end'
  className?: string
}

export function alignClass(align: DataColumn['align']): string {
  if (align === 'center') return 'text-center'
  if (align === 'end') return 'text-end'
  return 'text-start'
}

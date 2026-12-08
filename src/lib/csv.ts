export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(';')).join('\r\n')
}

function escapeCsvCell(value: string): string {
  if (/[";\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

import { describe, expect, it } from 'vitest'
import { toCsv } from './csv'

describe('toCsv', () => {
  it('собирает строки через точку с запятой', () => {
    expect(
      toCsv([
        ['Дата', 'Вес'],
        ['2026-01-01', '100'],
      ]),
    ).toBe('Дата;Вес\r\n2026-01-01;100')
  })

  it('экранирует разделитель, кавычки и перевод строки', () => {
    expect(toCsv([['a;b', 'say "hi"', 'line\nbreak']])).toBe(
      '"a;b";"say ""hi""";"line\nbreak"',
    )
  })
})

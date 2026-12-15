import { parseEventDate } from './event-date.util';

describe('parseEventDate', () => {
  it('devuelve null para valores que no son string o están vacíos', () => {
    expect(parseEventDate(null)).toBeNull();
    expect(parseEventDate(123)).toBeNull();
    expect(parseEventDate({})).toBeNull();
    expect(parseEventDate('')).toBeNull();
    expect(parseEventDate('   ')).toBeNull();
  });

  it('interpreta ISO 8601', () => {
    expect(parseEventDate('2026-11-27T15:56:09.000Z')).toBe(
      Date.parse('2026-11-27T15:56:09.000Z'),
    );
  });

  it('devuelve null para un ISO con fecha imposible', () => {
    expect(parseEventDate('2026-13-45T00:00:00.000Z')).toBeNull();
  });

  it('interpreta el formato en-US (M/D/AAAA) con AM/PM', () => {
    expect(parseEventDate('11/27/2026, 10:56:09 AM')).toBe(
      new Date(2026, 10, 27, 10, 56, 9).getTime(),
    );
    expect(parseEventDate('11/27/2026, 10:56:09 PM')).toBe(
      new Date(2026, 10, 27, 22, 56, 9).getTime(),
    );
  });

  it('interpreta el formato español (D/M/AAAA) con p. m. / a. m.', () => {
    expect(parseEventDate('5/5/2026, 2:21:04 p. m.')).toBe(
      new Date(2026, 4, 5, 14, 21, 4).getTime(),
    );
    expect(parseEventDate('5/5/2026, 2:21:04 a. m.')).toBe(
      new Date(2026, 4, 5, 2, 21, 4).getTime(),
    );
  });

  it('maneja los bordes de 12 AM y 12 PM', () => {
    expect(parseEventDate('1/2/2026, 12:00:00 AM')).toBe(
      new Date(2026, 0, 2, 0, 0, 0).getTime(),
    );
    expect(parseEventDate('1/2/2026, 12:30:00 PM')).toBe(
      new Date(2026, 0, 2, 12, 30, 0).getTime(),
    );
  });

  it('invierte día y mes si el mes es imposible', () => {
    // "5/13" en formato español: el 13 como mes no existe -> 13 de mayo
    expect(parseEventDate('5/13/2026, 2:00 p. m.')).toBe(
      new Date(2026, 4, 13, 14, 0, 0).getTime(),
    );
  });

  it('usa segundos 0 si el formato no los trae', () => {
    expect(parseEventDate('5/5/2026, 2:21 p. m.')).toBe(
      new Date(2026, 4, 5, 14, 21, 0).getTime(),
    );
  });

  it('recurre a Date.parse cuando no coincide el patrón local', () => {
    expect(parseEventDate('Nov 27 2026')).toBe(Date.parse('Nov 27 2026'));
  });

  it('devuelve null cuando nada puede interpretarlo', () => {
    expect(parseEventDate('garbage')).toBeNull();
  });
});

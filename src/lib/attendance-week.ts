// A display window for the requested Sabti–Arbaco trend, not a school calendar.
export function attendanceWeek(anchor: string) {
  const start = new Date(`${anchor}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 1) % 7));
  return ["Sabti", "Axad", "Isniin", "Talaado", "Arbaco"].map((day, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    return { day, date: date.toISOString().slice(0, 10) };
  });
}
export function moveAttendanceWeek(anchor: string, direction: number) {
  const date = new Date(`${anchor}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + direction * 7);
  return date.toISOString().slice(0, 10);
}

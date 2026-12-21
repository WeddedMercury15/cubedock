export type CronDescription = {
  key: string
  params?: Record<string, string | number>
}

const WEEKDAYS: Record<string, string> = {
  "0": "sunday",
  "1": "monday",
  "2": "tuesday",
  "3": "wednesday",
  "4": "thursday",
  "5": "friday",
  "6": "saturday",
  "7": "sunday",
  sun: "sunday",
  mon: "monday",
  tue: "tuesday",
  wed: "wednesday",
  thu: "thursday",
  fri: "friday",
  sat: "saturday",
}

function numeric(value: string, min: number, max: number) {
  if (!/^\d+$/.test(value)) {
    return null
  }
  const parsed = Number(value)
  return parsed >= min && parsed <= max ? parsed : null
}

function stepOf(value: string) {
  const match = /^\*\/(\d+)$/.exec(value)
  if (!match) {
    return null
  }
  const n = Number(match[1])
  return n > 0 ? n : null
}

function pad2(value: string) {
  return value.padStart(2, "0")
}

function clock(hour: string, minute: string, second: string) {
  return `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`
}

/** Turns a six-field cron expression (or a supported @alias) into a locale key. */
export function describeCron(expression: string): CronDescription {
  const value = expression.trim().toLowerCase()
  if (!value) {
    return { key: "none" }
  }
  if (value === "@hourly") {
    return { key: "everyHour" }
  }
  if (value === "@daily" || value === "@midnight") {
    return { key: "dailyAt", params: { time: "00:00:00" } }
  }
  if (value === "@weekly") {
    return { key: "weeklyOn", params: { weekday: "sunday", time: "00:00:00" } }
  }
  if (value === "@monthly") {
    return { key: "monthlyOn", params: { day: 1, time: "00:00:00" } }
  }

  const fields = value.split(/\s+/)
  if (fields.length !== 6) {
    return { key: "needsSixFields" }
  }
  const [second, minute, hour, day, month, weekday] = fields
  const restAfterHourIsNominal = day === "*" && month === "*" && weekday === "*"

  const secondStep = stepOf(second)
  if (secondStep !== null && restAfterHourIsNominal && minute === "*" && hour === "*") {
    return secondStep === 1
      ? { key: "everySecond" }
      : { key: "everySeconds", params: { n: secondStep } }
  }

  if (second === "0") {
    const minuteStep = stepOf(minute)
    if (minuteStep !== null && hour === "*" && restAfterHourIsNominal) {
      return minuteStep === 1
        ? { key: "everyMinute" }
        : { key: "everyMinutes", params: { n: minuteStep } }
    }

    if (minute === "0") {
      const hourStep = stepOf(hour)
      if (hourStep !== null && restAfterHourIsNominal) {
        return hourStep === 1
          ? { key: "everyHour" }
          : { key: "everyHours", params: { n: hourStep } }
      }
      if (hour === "*" && restAfterHourIsNominal) {
        return { key: "everyHour" }
      }
    }
  }

  const validSecond = numeric(second, 0, 59)
  const validMinute = numeric(minute, 0, 59)
  const validHour = numeric(hour, 0, 23)
  if (
    validSecond !== null &&
    validMinute !== null &&
    validHour !== null &&
    day === "*" &&
    month === "*"
  ) {
    const time = clock(hour, minute, second)
    if (weekday === "*") {
      return { key: "dailyAt", params: { time } }
    }
    const weekdayName = WEEKDAYS[weekday]
    if (weekdayName) {
      return { key: "weeklyOn", params: { weekday: weekdayName, time } }
    }
  }

  const validDay = numeric(day, 1, 31)
  if (
    validDay !== null &&
    month === "*" &&
    weekday === "*" &&
    validSecond !== null &&
    validMinute !== null &&
    validHour !== null
  ) {
    return {
      key: "monthlyOn",
      params: { day: validDay, time: clock(hour, minute, second) },
    }
  }

  return { key: "custom" }
}

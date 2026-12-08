/** Meters to a centimeter label, one decimal at most. */
export const cm = (m: number) => `${(Math.round(m * 1000) / 10).toString()} cm`

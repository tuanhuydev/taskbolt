import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { formatDay } from "@/shared/lib/calendar-day";

/** Translations with values, and days named in the person's language. */
export function useDayText() {
  const { t, i18n } = useTaskboltTranslation();

  const locale = () => i18n?.language;

  /** A translation with its {{values}} filled in. */
  const say = (key: string, values: Record<string, string>) =>
    Object.entries(values).reduce(
      // A function, so a title containing $& is not read as a pattern.
      (text, [name, value]) => text.replace(`{{${name}}}`, () => value),
      t(key),
    );

  /** e.g. "Tue 29 Dec". */
  const dayName = (day: string) =>
    formatDay(day, locale(), { weekday: "short", day: "numeric", month: "short" });

  /** e.g. "Tue 29", for a column. */
  const shortDay = (day: string) =>
    `${formatDay(day, locale(), { weekday: "short" })} ${Number(day.slice(8))}`;

  return { t, locale, say, dayName, shortDay };
}

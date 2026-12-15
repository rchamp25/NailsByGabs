import { ThemePicker } from "@/components/settings/theme-picker";
import { Band, SectionIntro } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { requireOwner } from "@/lib/auth";
import {
  formatBusinessDayKey,
  getBusinessDateTimeFormatOptions,
  parseBusinessDateTimeLocal,
} from "@/lib/business-timezone";
import { getThemeState } from "@/lib/theme";
import {
  DEFAULT_THEME_ID,
  getThemeMeta,
  isSeasonalTheme,
  THEME_CATALOG,
  type ThemeId,
} from "@/lib/themes";

import "@/styles/owner.css";

/** Next occurrence of each seasonal theme's suggested switch-back day, as a datetime-local value (Eastern). */
function getDefaultRevertAt(): Partial<Record<ThemeId, string>> {
  const now = new Date();
  const year = Number(formatBusinessDayKey(now).slice(0, 4));
  const pad = (n: number) => String(n).padStart(2, "0");
  const defaults: Partial<Record<ThemeId, string>> = {};

  for (const theme of THEME_CATALOG) {
    if (!theme.seasonal) continue;
    const { defaultRevertMonth: m, defaultRevertDay: d } = theme.seasonal;
    let value = `${year}-${pad(m)}-${pad(d)}T00:00`;
    if (parseBusinessDateTimeLocal(value) <= now) {
      value = `${year + 1}-${pad(m)}-${pad(d)}T00:00`;
    }
    defaults[theme.id] = value;
  }
  return defaults;
}

export default async function SettingsPage() {
  await requireOwner();

  const { activeThemeId, revertAt, revertTo } = await getThemeState();
  const defaultRevertTo: ThemeId = isSeasonalTheme(activeThemeId)
    ? (revertTo ?? DEFAULT_THEME_ID)
    : activeThemeId;

  const schedule =
    revertAt && revertTo
      ? {
          label: getThemeMeta(revertTo).label,
          when: new Intl.DateTimeFormat(
            "en-US",
            getBusinessDateTimeFormatOptions({
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })
          ).format(new Date(revertAt)),
        }
      : null;

  return (
    <>
      <SiteHeader title="Appearance" />

      <Band tone="dark" className="own-head-band own-head-title">
        <SectionIntro
          as="h1"
          size="md"
          kicker="Site theme"
          title={
            <>
              Site <em>appearance.</em>
            </>
          }
          lead="Choose a theme for the whole site, or schedule a seasonal switch-back."
        />
      </Band>

      <Band tone="light" className="own-body-band">
        <ThemePicker
          activeThemeId={activeThemeId}
          schedule={schedule}
          defaultRevertAt={getDefaultRevertAt()}
          defaultRevertTo={defaultRevertTo}
        />
      </Band>
    </>
  );
}

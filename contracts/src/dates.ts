import { A } from "@mobily/ts-belt";

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * MINUTE_MS;
const ISO_DATE_LENGTH = 10;
const WIB_SUFFIX = "T00:00:00+07:00";

export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const toWibDate = (instant: Date): string =>
	new Date(instant.getTime() + WIB_OFFSET_MS).toISOString().slice(0, ISO_DATE_LENGTH);

export const wibHour = (instant: Date): number => new Date(instant.getTime() + WIB_OFFSET_MS).getUTCHours();

export const wibDayStart = (isoDate: string): Date => new Date(`${isoDate}${WIB_SUFFIX}`);

export const wibNextDayStart = (isoDate: string): Date => new Date(wibDayStart(isoDate).getTime() + DAY_MS);

export const wibEndOfDay = (isoDate: string): Date => new Date(wibNextDayStart(isoDate).getTime() - 1);

export const addDays = (isoDate: string, days: number): string =>
	new Date(new Date(`${isoDate}T00:00:00Z`).getTime() + days * DAY_MS)
		.toISOString()
		.slice(0, ISO_DATE_LENGTH);

export const daysBetween = (fromIsoDate: string, toIsoDate: string): number =>
	Math.round(
		(new Date(`${toIsoDate}T00:00:00Z`).getTime() - new Date(`${fromIsoDate}T00:00:00Z`).getTime()) / DAY_MS,
	);

export const hoursBetween = (from: Date, to: Date): number =>
	(to.getTime() - from.getTime()) / (60 * MINUTE_MS);

export const datesInRange = (fromIsoDate: string, toIsoDate: string): ReadonlyArray<string> => {
	const count = daysBetween(fromIsoDate, toIsoDate) + 1;
	return count <= 0 ? [] : A.makeWithIndex(count, (index: number): string => addDays(fromIsoDate, index));
};

export const minDate = (a: string, b: string): string => (a < b ? a : b);
export const maxDate = (a: string, b: string): string => (a > b ? a : b);

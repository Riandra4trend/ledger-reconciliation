import { daysBetween } from "@lr/contracts";

const TIME_ZONE = "Asia/Jakarta";
const LOCALE = "en-GB";
const NUMBER_LOCALE = "id-ID";
const RUPIAH = "Rp";
const MINUS = "-";
const PLUS = "+";
const WIB = "WIB";
const BASIS = 100;

const grouped = new Intl.NumberFormat(NUMBER_LOCALE, { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat(NUMBER_LOCALE, { notation: "compact", maximumFractionDigits: 1 });
const dayFormat = new Intl.DateTimeFormat(LOCALE, {
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "UTC",
});
const shortDayFormat = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", timeZone: "UTC" });
const weekdayFormat = new Intl.DateTimeFormat(LOCALE, { weekday: "short", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat(LOCALE, {
	hour: "2-digit",
	minute: "2-digit",
	hour12: false,
	timeZone: TIME_ZONE,
});
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	hour12: false,
	timeZone: TIME_ZONE,
});

const asUtcDate = (isoDate: string): Date => new Date(`${isoDate}T00:00:00Z`);

export const formatNumber = (value: number): string => grouped.format(value);

export const formatRupiah = (amount: number): string =>
	`${amount < 0 ? MINUS : ""}${RUPIAH} ${grouped.format(Math.abs(amount))}`;

export const formatSignedRupiah = (amount: number): string =>
	amount > 0 ? `${PLUS}${formatRupiah(amount)}` : formatRupiah(amount);

export const formatCompactRupiah = (amount: number): string =>
	`${amount < 0 ? MINUS : ""}${RUPIAH} ${compact.format(Math.abs(amount))}`;

export const formatDate = (isoDate: string): string => dayFormat.format(asUtcDate(isoDate));

export const formatShortDate = (isoDate: string): string => shortDayFormat.format(asUtcDate(isoDate));

export const formatWeekday = (isoDate: string): string => weekdayFormat.format(asUtcDate(isoDate));

export const formatDateTime = (isoInstant: string): string =>
	`${dateTimeFormat.format(new Date(isoInstant))} ${WIB}`;

export const formatTime = (isoInstant: string): string => `${timeFormat.format(new Date(isoInstant))} ${WIB}`;

export const formatBasisPoints = (basisPoints: number): string => `${(basisPoints / BASIS).toFixed(2)}%`;

export const formatConfidence = (perMille: number): string => `${Math.round(perMille / 10)}%`;

export const ageInDays = (fromIsoDate: string, toIsoDate: string): number =>
	Math.max(0, daysBetween(fromIsoDate, toIsoDate));

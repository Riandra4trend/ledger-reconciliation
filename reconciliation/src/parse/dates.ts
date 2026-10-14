const DMY = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const DMY_TIME = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/;
const YYMMDD = /^(\d{2})(\d{2})(\d{2})$/;
const CENTURY = "20";
const WIB_ZONE = "+07:00";

const validIso = (iso: string): string | null => {
	const parsed = new Date(`${iso}T00:00:00Z`);
	return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== iso ? null : iso;
};

export const parseDmy = (text: string): string | null => {
	const found = DMY.exec(text.trim());
	return found === null ? null : validIso(`${found[3]}-${found[2]}-${found[1]}`);
};

export const parseYymmdd = (text: string): string | null => {
	const found = YYMMDD.exec(text.trim());
	return found === null ? null : validIso(`${CENTURY}${found[1]}-${found[2]}-${found[3]}`);
};

export const parseDmyTimeWib = (text: string): Date | null => {
	const found = DMY_TIME.exec(text.trim());
	if (found === null) {
		return null;
	}
	const parsed = new Date(
		`${found[3]}-${found[2]}-${found[1]}T${found[4]}:${found[5]}:${found[6]}${WIB_ZONE}`,
	);
	return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const parseInstant = (text: string): Date | null => {
	const parsed = Date.parse(text.trim());
	return Number.isNaN(parsed) ? null : new Date(parsed);
};

const pad = (value: number): string => String(value).padStart(2, "0");

export const formatDmy = (isoDate: string): string => {
	const [year, month, day] = isoDate.split("-");
	return `${day}/${month}/${year}`;
};

export const formatYymmdd = (isoDate: string): string => isoDate.slice(2).replaceAll("-", "");

export const formatDmyTimeWib = (instant: Date): string => {
	const wib = new Date(instant.getTime() + 7 * 3_600_000);
	return `${pad(wib.getUTCDate())}/${pad(wib.getUTCMonth() + 1)}/${wib.getUTCFullYear()} ${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}:${pad(wib.getUTCSeconds())}`;
};

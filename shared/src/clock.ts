export type TClock = {
	readonly now: () => Date;
};

export type TManualClock = TClock & {
	readonly set: (instant: Date) => void;
	readonly advance: (milliseconds: number) => void;
};

export const systemClock: TClock = {
	now: (): Date => new Date(),
};

export const fixedClock = (instant: Date): TClock => ({
	now: (): Date => new Date(instant.getTime()),
});

export const manualClock = (start: Date): TManualClock => {
	let current = start.getTime();
	return {
		now: (): Date => new Date(current),
		set: (instant: Date): void => {
			current = instant.getTime();
		},
		advance: (milliseconds: number): void => {
			current += milliseconds;
		},
	};
};

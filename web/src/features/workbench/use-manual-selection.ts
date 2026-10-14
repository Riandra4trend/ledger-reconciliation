import { A } from "@mobily/ts-belt";
import { useEffect, useState } from "react";

export type TManualSelection = {
	readonly chosen: ReadonlyArray<string>;
	readonly toggle: (id: string) => void;
	readonly reset: () => void;
};

export const useManualSelection = (lineId: string | null): TManualSelection => {
	const [chosen, setChosen] = useState<ReadonlyArray<string>>([]);
	useEffect((): void => {
		setChosen([]);
	}, [lineId]);
	return {
		chosen,
		toggle: (id: string): void =>
			setChosen(
				(current: ReadonlyArray<string>): ReadonlyArray<string> =>
					A.includes(current, id)
						? A.reject(current, (value: string): boolean => value === id)
						: A.append(current, id),
			),
		reset: (): void => setChosen([]),
	};
};

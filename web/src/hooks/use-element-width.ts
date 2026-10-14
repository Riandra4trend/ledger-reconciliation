import { type RefObject, useLayoutEffect, useRef, useState } from "react";

export type TMeasured<T extends HTMLElement> = {
	readonly ref: RefObject<T | null>;
	readonly width: number;
};

export const useElementWidth = <T extends HTMLElement>(fallback: number): TMeasured<T> => {
	const ref = useRef<T | null>(null);
	const [width, setWidth] = useState(fallback);
	useLayoutEffect((): (() => void) | undefined => {
		const element = ref.current;
		if (element === null) {
			return undefined;
		}
		const measure = (): void => {
			const measured = Math.round(element.getBoundingClientRect().width);
			setWidth(measured > 0 ? measured : fallback);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return (): void => observer.disconnect();
	}, [fallback]);
	return { ref, width };
};

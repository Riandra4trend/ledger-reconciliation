import { A, G } from "@mobily/ts-belt";

type TClassPart = string | false | null | undefined;

const SPACE = " ";

export const cn = (...parts: ReadonlyArray<TClassPart>): string =>
	A.join(
		A.filter(parts, (part: TClassPart): part is string => G.isString(part) && part.length > 0),
		SPACE,
	);

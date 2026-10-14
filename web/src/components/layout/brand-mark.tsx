import type { FC, ReactElement } from "react";
import { COLOR } from "../../theme/tokens";

const MARK = {
	VIEW_BOX: "0 0 32 32",
	SIZE: 32,
	RADIUS: 7,
	LEDGER: "M9 9h3v11h11v3H9z",
	LINES: "M15 9h8v3h-8zM15 15h8v3h-8z",
} as const;

export const BrandMark: FC = (): ReactElement => (
	<svg aria-hidden viewBox={MARK.VIEW_BOX} className="size-8 shrink-0">
		<rect width={MARK.SIZE} height={MARK.SIZE} rx={MARK.RADIUS} fill={COLOR.INK_RAISED} />
		<path d={MARK.LEDGER} fill={COLOR.PAPER} />
		<path d={MARK.LINES} fill={COLOR.MINT} />
	</svg>
);

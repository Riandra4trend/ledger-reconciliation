import type { FC, ReactElement } from "react";
import { formatConfidence } from "../../lib/format";

export type TConfidenceMeterProps = {
	readonly perMille: number;
	readonly label: string;
};

const FULL = 1000;
const PERCENT = 100;

export const ConfidenceMeter: FC<TConfidenceMeterProps> = (props): ReactElement => (
	<div className="flex items-center gap-2">
		<meter className="sr-only" aria-label={props.label} min={0} max={FULL} value={props.perMille} />
		<div aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-navy-soft">
			<div
				className="h-full rounded-full bg-ink"
				style={{ width: `${(props.perMille / FULL) * PERCENT}%` }}
			/>
		</div>
		<span className="num text-sm font-semibold text-ink">{formatConfidence(props.perMille)}</span>
	</div>
);

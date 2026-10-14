import { ITEM_KIND, type TWorkbenchItem } from "@lr/contracts";
import { Clock3 } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Amount } from "../../components/ui/amount";
import { formatRupiah, formatShortDate } from "../../lib/format";
import { PROVIDER_LABEL } from "../../messages/labels/message";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";

export type TItemSummaryProps = {
	readonly item: TWorkbenchItem;
};

export const ItemSummary: FC<TItemSummaryProps> = (props): ReactElement => (
	<div className="min-w-0">
		<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
			<span className="ref text-ink">{props.item.label}</span>
			{props.item.late ? (
				<span className="inline-flex items-center gap-1 rounded-sm bg-red-soft px-1 text-label font-medium text-red">
					<Clock3 aria-hidden size={12} />
					{WORKBENCH_MESSAGE.LATE}
				</span>
			) : null}
		</div>
		<p className="text-label text-ink-muted">
			{WORKBENCH_MESSAGE.KIND_AND_PROVIDER(
				props.item.kind === ITEM_KIND.SETTLEMENT_BATCH ? WORKBENCH_MESSAGE.BATCH : WORKBENCH_MESSAGE.CAPTURE,
				PROVIDER_LABEL[props.item.provider],
			)}
		</p>
		{props.item.feeAmount === 0 ? null : (
			<p className="text-label text-ink-subtle">
				{WORKBENCH_MESSAGE.GROSS_FEE(
					formatRupiah(props.item.grossAmount),
					formatRupiah(props.item.feeAmount),
				)}
			</p>
		)}
	</div>
);

export const ItemAmount: FC<TItemSummaryProps> = (props): ReactElement => (
	<div className="text-right">
		<Amount value={props.item.expectedAmount} className="font-medium" />
		<p className="text-label text-ink-subtle">{formatShortDate(props.item.expectedOn)}</p>
	</div>
);

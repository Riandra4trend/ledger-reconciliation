import { isProvider, type TWebhookStatsWire } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { EmptyState } from "../../components/ui/states";
import { Table, Td, Th } from "../../components/ui/table";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { REJECTION_LABEL } from "../../messages/labels/events";
import { PROVIDER_LABEL } from "../../messages/labels/message";
import { PAYMENTS_MESSAGE } from "../../messages/payments/message";

type TRejection = TWebhookStatsWire["rejections"][number];

export type TRejectionTableProps = {
	readonly rows: ReadonlyArray<TRejection>;
};

export const RejectionTable: FC<TRejectionTableProps> = (props): ReactElement =>
	A.isEmpty(props.rows) ? (
		<EmptyState description={PAYMENTS_MESSAGE.SECURITY_EMPTY} />
	) : (
		<Table>
			<thead>
				<tr>
					<Th>{COMMON_MESSAGE.PROVIDER}</Th>
					<Th>{PAYMENTS_MESSAGE.COL_REASON}</Th>
					<Th numeric>{PAYMENTS_MESSAGE.COL_COUNT}</Th>
				</tr>
			</thead>
			<tbody>
				{A.map(
					props.rows,
					(row: TRejection): ReactElement => (
						<tr key={`${row.provider}-${row.reason}`}>
							<Td>{isProvider(row.provider) ? PROVIDER_LABEL[row.provider] : row.provider}</Td>
							<Td>{REJECTION_LABEL[row.reason] ?? row.reason}</Td>
							<Td numeric>{row.count}</Td>
						</tr>
					),
				)}
			</tbody>
		</Table>
	);

import type { TPaymentIntentWire } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Amount } from "../../components/ui/amount";
import { EmptyState } from "../../components/ui/states";
import { Table, Td, Th, Tr } from "../../components/ui/table";
import { formatDateTime } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { PROVIDER_LABEL } from "../../messages/labels/message";
import { PAYMENTS_MESSAGE } from "../../messages/payments/message";
import { PaymentStatus } from "./payment-status";

export type TPaymentListProps = {
	readonly rows: ReadonlyArray<TPaymentIntentWire>;
	readonly selectedId: number | null;
	readonly onSelect: (id: number) => void;
};

export const PaymentList: FC<TPaymentListProps> = (props): ReactElement =>
	A.isEmpty(props.rows) ? (
		<EmptyState description={PAYMENTS_MESSAGE.EMPTY} />
	) : (
		<div className="max-h-[36rem] overflow-auto">
			<Table>
				<thead>
					<tr>
						<Th>{PAYMENTS_MESSAGE.COL_ORDER}</Th>
						<Th className="hidden md:table-cell">{COMMON_MESSAGE.PROVIDER}</Th>
						<Th numeric>{COMMON_MESSAGE.AMOUNT}</Th>
						<Th>{COMMON_MESSAGE.STATUS}</Th>
					</tr>
				</thead>
				<tbody>
					{A.map(
						props.rows,
						(row: TPaymentIntentWire): ReactElement => (
							<Tr
								key={row.id}
								interactive
								selected={row.id === props.selectedId}
								onClick={(): void => props.onSelect(row.id)}
							>
								<Td>
									<span className="ref block">{row.orderRef}</span>
									<span className="text-label text-ink-subtle">{formatDateTime(row.createdAt)}</span>
								</Td>
								<Td className="hidden whitespace-nowrap text-ink-muted md:table-cell">
									{PROVIDER_LABEL[row.provider]}
								</Td>
								<Td numeric>
									<Amount value={row.amount} />
								</Td>
								<Td>
									<PaymentStatus status={row.status} />
								</Td>
							</Tr>
						),
					)}
				</tbody>
			</Table>
		</div>
	);

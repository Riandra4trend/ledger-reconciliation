import {
	AGEING_BUCKETS,
	AGEING_GROUP,
	type TAgeing,
	type TAgeingBucket,
	type TAgeingCell,
	type TAgeingRow,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { match, P } from "ts-pattern";
import { Table, Td, Th } from "../../components/ui/table";
import { formatCompactRupiah, formatRupiah } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { AGEING_BUCKET_LABEL, EXCEPTION_KIND_LABEL, PROVIDER_LABEL } from "../../messages/labels/message";
import { REPORTS_MESSAGE } from "../../messages/reports/message";
import { HEAT_RAMP, textOn } from "../../theme/tokens";
import { heatStep } from "./scale";

export type TAgeingTableProps = {
	readonly ageing: TAgeing;
};

export const rowLabel = (row: TAgeingRow): string =>
	match(row)
		.with({ group: AGEING_GROUP.LEDGER_ITEMS, provider: P.nonNullable }, (entry): string =>
			REPORTS_MESSAGE.ROW_LEDGER(PROVIDER_LABEL[entry.provider]),
		)
		.with({ group: AGEING_GROUP.BANK_LINES }, (): string => REPORTS_MESSAGE.ROW_BANK_LINES)
		.otherwise((entry): string =>
			REPORTS_MESSAGE.ROW_EXCEPTION(
				entry.kind === null ? COMMON_MESSAGE.NONE : EXCEPTION_KIND_LABEL[entry.kind],
			),
		);

const maxCell = (rows: ReadonlyArray<TAgeingRow>): number =>
	A.reduce(rows, 0, (top: number, row: TAgeingRow): number =>
		A.reduce(row.cells, top, (best: number, cell: TAgeingCell): number =>
			Math.max(best, Math.abs(cell.amount)),
		),
	);

export const AgeingTable: FC<TAgeingTableProps> = (props): ReactElement => {
	const max = maxCell(props.ageing.rows);
	return (
		<div className="overflow-x-auto">
			<Table>
				<thead>
					<tr>
						<Th>{REPORTS_MESSAGE.COL_ITEMS}</Th>
						{A.map(
							AGEING_BUCKETS,
							(bucket: TAgeingBucket): ReactElement => (
								<Th key={bucket} numeric>
									{AGEING_BUCKET_LABEL[bucket]}
								</Th>
							),
						)}
						<Th numeric>{COMMON_MESSAGE.TOTAL}</Th>
					</tr>
				</thead>
				<tbody>
					{A.map(
						props.ageing.rows,
						(row: TAgeingRow): ReactElement => (
							<tr key={`${row.group}-${row.provider ?? ""}-${row.kind ?? ""}`}>
								<Td className="whitespace-nowrap text-ink">{rowLabel(row)}</Td>
								{A.map(row.cells, (cell: TAgeingCell): ReactElement => {
									const step = heatStep(Math.abs(cell.amount), max, A.length(HEAT_RAMP));
									const fill = step < 0 ? undefined : HEAT_RAMP[step];
									return (
										<Td key={cell.bucket} numeric className="p-1">
											<div
												title={formatRupiah(cell.amount)}
												className="rounded-sm px-2 py-1.5"
												style={
													fill === undefined ? undefined : { backgroundColor: fill, color: textOn(fill) }
												}
											>
												{cell.count === 0 ? (
													<span className="text-ink-subtle">{COMMON_MESSAGE.NONE}</span>
												) : (
													<>
														<span className="block font-semibold">{formatCompactRupiah(cell.amount)}</span>
														<span className="block text-label opacity-80">
															{REPORTS_MESSAGE.COUNT(cell.count)}
														</span>
													</>
												)}
											</div>
										</Td>
									);
								})}
								<Td numeric className="font-semibold">
									{row.count === 0 ? COMMON_MESSAGE.NONE : formatCompactRupiah(row.amount)}
								</Td>
							</tr>
						),
					)}
				</tbody>
			</Table>
		</div>
	);
};

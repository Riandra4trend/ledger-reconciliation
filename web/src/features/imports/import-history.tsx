import type { TImportHistoryWire, TSettlementBatchWire, TStatementImportWire } from "@lr/contracts";
import { journalNumber } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Link } from "react-router";
import { journalLink } from "../../app/routes";
import { Amount } from "../../components/ui/amount";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/states";
import { Table, Td, Th } from "../../components/ui/table";
import { formatShortDate } from "../../lib/format";
import { IMPORTS_MESSAGE } from "../../messages/imports/message";
import { PROVIDER_LABEL } from "../../messages/labels/message";

export type TImportHistoryProps = {
	readonly history: TImportHistoryWire;
};

export const ImportHistory: FC<TImportHistoryProps> = (props): ReactElement => (
	<div className="grid gap-5 2xl:grid-cols-2">
		<Card title={IMPORTS_MESSAGE.STATEMENTS_TITLE} subtitle={IMPORTS_MESSAGE.STATEMENTS_SUBTITLE} flush>
			{A.isEmpty(props.history.statements) ? (
				<EmptyState description={IMPORTS_MESSAGE.EMPTY_STATEMENTS} />
			) : (
				<div className="overflow-x-auto">
					<Table>
						<thead>
							<tr>
								<Th>{IMPORTS_MESSAGE.COL_PERIOD}</Th>
								<Th>{IMPORTS_MESSAGE.COL_FORMAT}</Th>
								<Th numeric>{IMPORTS_MESSAGE.COL_OPENING}</Th>
								<Th numeric>{IMPORTS_MESSAGE.COL_CLOSING}</Th>
								<Th numeric>{IMPORTS_MESSAGE.COL_LINES}</Th>
							</tr>
						</thead>
						<tbody>
							{A.map(
								props.history.statements,
								(row: TStatementImportWire): ReactElement => (
									<tr key={row.id}>
										<Td>
											<span className="block whitespace-nowrap">
												{IMPORTS_MESSAGE.PERIOD(
													formatShortDate(row.periodStart),
													formatShortDate(row.periodEnd),
												)}
											</span>
											<span className="ref text-ink-subtle">{row.fileName}</span>
										</Td>
										<Td className="uppercase">{row.format}</Td>
										<Td numeric>
											<Amount value={row.openingBalance} />
										</Td>
										<Td numeric>
											<Amount value={row.closingBalance} />
										</Td>
										<Td numeric>{row.lineCount}</Td>
									</tr>
								),
							)}
						</tbody>
					</Table>
				</div>
			)}
		</Card>
		<Card title={IMPORTS_MESSAGE.BATCHES_TITLE} subtitle={IMPORTS_MESSAGE.BATCHES_SUBTITLE} flush>
			{A.isEmpty(props.history.batches) ? (
				<EmptyState description={IMPORTS_MESSAGE.EMPTY_BATCHES} />
			) : (
				<div className="max-h-[28rem] overflow-auto">
					<Table>
						<thead>
							<tr>
								<Th>{IMPORTS_MESSAGE.COL_BATCH}</Th>
								<Th>{IMPORTS_MESSAGE.COL_PAYOUT}</Th>
								<Th numeric>{IMPORTS_MESSAGE.COL_GROSS}</Th>
								<Th numeric>{IMPORTS_MESSAGE.COL_FEE}</Th>
								<Th numeric>{IMPORTS_MESSAGE.COL_NET}</Th>
								<Th>{IMPORTS_MESSAGE.COL_JOURNAL}</Th>
							</tr>
						</thead>
						<tbody>
							{A.map(
								props.history.batches,
								(batch: TSettlementBatchWire): ReactElement => (
									<tr key={batch.id}>
										<Td>
											<span className="ref block">{batch.id}</span>
											<span className="text-label text-ink-subtle">{PROVIDER_LABEL[batch.provider]}</span>
										</Td>
										<Td className="whitespace-nowrap">{formatShortDate(batch.payoutDate)}</Td>
										<Td numeric>
											<Amount value={batch.grossTotal} />
										</Td>
										<Td numeric>
											<Amount value={batch.feeTotal} muted />
										</Td>
										<Td numeric>
											<Amount value={batch.netTotal} strong />
										</Td>
										<Td>
											<Link to={journalLink(batch.journalId)} className="ref underline underline-offset-4">
												{journalNumber(batch.journalId)}
											</Link>
										</Td>
									</tr>
								),
							)}
						</tbody>
					</Table>
				</div>
			)}
		</Card>
	</div>
);

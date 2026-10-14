import type { TFeeAnalysis, TFeeRow } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Link } from "react-router";
import { accountJournalsLink } from "../../app/routes";
import { Amount } from "../../components/ui/amount";
import { Table, Td, Th } from "../../components/ui/table";
import { formatBasisPoints, formatNumber, formatRupiah } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { CHANNEL_LABEL, PROVIDER_LABEL } from "../../messages/labels/message";
import { REPORTS_MESSAGE } from "../../messages/reports/message";

export type TFeeTableProps = {
	readonly analysis: TFeeAnalysis;
};

const contractText = (row: TFeeRow): string =>
	row.contractFlat > 0
		? REPORTS_MESSAGE.CONTRACT_FLAT(formatRupiah(row.contractFlat))
		: formatBasisPoints(row.contractBasisPoints);

export const FeeTable: FC<TFeeTableProps> = (props): ReactElement => (
	<div className="overflow-x-auto">
		<Table>
			<thead>
				<tr>
					<Th>{REPORTS_MESSAGE.COL_CHANNEL}</Th>
					<Th numeric>{REPORTS_MESSAGE.COL_CAPTURES}</Th>
					<Th numeric>{REPORTS_MESSAGE.COL_SETTLED}</Th>
					<Th numeric>{REPORTS_MESSAGE.COL_FEES}</Th>
					<Th numeric>{REPORTS_MESSAGE.COL_CONTRACTED}</Th>
					<Th numeric>{REPORTS_MESSAGE.COL_VARIANCE}</Th>
					<Th numeric>{REPORTS_MESSAGE.EFFECTIVE}</Th>
					<Th numeric>{REPORTS_MESSAGE.CONTRACT}</Th>
				</tr>
			</thead>
			<tbody>
				{A.map(
					props.analysis.rows,
					(row: TFeeRow): ReactElement => (
						<tr key={row.provider}>
							<Td>
								<span className="block font-medium text-ink">{CHANNEL_LABEL[row.channel]}</span>
								<span className="text-label text-ink-muted">{PROVIDER_LABEL[row.provider]}</span>
							</Td>
							<Td numeric>{formatNumber(row.captures)}</Td>
							<Td numeric>
								<Link
									to={accountJournalsLink(row.clearingAccount, props.analysis.to, props.analysis.from)}
									className="hover:underline"
								>
									<Amount value={row.settledGross} />
								</Link>
							</Td>
							<Td numeric>
								<Link
									to={accountJournalsLink(row.feeAccount, props.analysis.to, props.analysis.from)}
									className="hover:underline"
								>
									<Amount value={row.feesCharged} strong />
								</Link>
							</Td>
							<Td numeric>
								<Amount value={row.contractedFees} muted />
							</Td>
							<Td numeric>
								<Amount value={row.variance} signed />
							</Td>
							<Td numeric className="font-semibold">
								{formatBasisPoints(row.effectiveBasisPoints)}
							</Td>
							<Td numeric className="text-ink-muted">
								{contractText(row)}
							</Td>
						</tr>
					),
				)}
				<tr className="bg-paper font-semibold">
					<Td>{COMMON_MESSAGE.TOTAL}</Td>
					<Td numeric>{formatNumber(props.analysis.totals.captures)}</Td>
					<Td numeric>
						<Amount value={props.analysis.totals.settledGross} />
					</Td>
					<Td numeric>
						<Amount value={props.analysis.totals.feesCharged} />
					</Td>
					<Td numeric>
						<Amount value={props.analysis.totals.contractedFees} />
					</Td>
					<Td numeric>
						<Amount value={props.analysis.totals.variance} signed />
					</Td>
					<Td numeric>{formatBasisPoints(props.analysis.totals.effectiveBasisPoints)}</Td>
					<Td />
				</tr>
			</tbody>
		</Table>
	</div>
);

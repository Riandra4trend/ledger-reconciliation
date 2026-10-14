import { ACCOUNT_CODE, type TCashPositionDay } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Link } from "react-router";
import { accountJournalsLink } from "../../app/routes";
import { Amount } from "../../components/ui/amount";
import { Table, Td, Th } from "../../components/ui/table";
import { formatShortDate, formatWeekday } from "../../lib/format";
import { REPORTS_MESSAGE } from "../../messages/reports/message";

export type TCashTableProps = {
	readonly days: ReadonlyArray<TCashPositionDay>;
};

const LINK = "hover:underline";

export const CashTable: FC<TCashTableProps> = (props): ReactElement => (
	<div className="overflow-x-auto">
		<Table>
			<thead>
				<tr>
					<Th>{REPORTS_MESSAGE.COL_DAY}</Th>
					<Th numeric>{REPORTS_MESSAGE.SERIES_BANK}</Th>
					<Th numeric>{REPORTS_MESSAGE.STATEMENT}</Th>
					<Th numeric>{REPORTS_MESSAGE.UNRECONCILED}</Th>
					<Th numeric>{REPORTS_MESSAGE.SERIES_TRANSIT}</Th>
					<Th numeric>{REPORTS_MESSAGE.SERIES_OWED}</Th>
					<Th numeric>{REPORTS_MESSAGE.TOTAL}</Th>
				</tr>
			</thead>
			<tbody>
				{A.map(
					props.days,
					(day: TCashPositionDay): ReactElement => (
						<tr key={day.date}>
							<Td className="whitespace-nowrap">
								<span className="text-ink-muted">{formatWeekday(day.date)}</span> {formatShortDate(day.date)}
							</Td>
							<Td numeric>
								<Link to={accountJournalsLink(ACCOUNT_CODE.BANK_OPERATING, day.date)} className={LINK}>
									<Amount value={day.bankLedger} />
								</Link>
							</Td>
							<Td numeric>
								<Amount value={day.bankStatement} muted />
							</Td>
							<Td numeric>
								<Amount value={day.unreconciled} signed />
							</Td>
							<Td numeric>
								<Link to={accountJournalsLink(ACCOUNT_CODE.CASH_IN_TRANSIT, day.date)} className={LINK}>
									<Amount value={day.inTransit} />
								</Link>
							</Td>
							<Td numeric>
								<Amount value={day.owedByProviders} />
							</Td>
							<Td numeric>
								<Amount value={day.total} strong />
							</Td>
						</tr>
					),
				)}
			</tbody>
		</Table>
	</div>
);

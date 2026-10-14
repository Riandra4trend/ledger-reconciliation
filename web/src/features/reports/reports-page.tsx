import { A } from "@mobily/ts-belt";
import { BarChart3, Table2 } from "lucide-react";
import { type FC, type ReactElement, useState } from "react";
import { BUTTON_SIZE, BUTTON_VARIANT, Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Select } from "../../components/ui/fields";
import { PageHeader } from "../../components/ui/page-header";
import { EmptyState, ErrorState, LoadingRows } from "../../components/ui/states";
import { formatShortDate } from "../../lib/format";
import { REPORTS_MESSAGE } from "../../messages/reports/message";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";
import { CASH_SERIES, COLOR } from "../../theme/tokens";
import { useStatementPeriods } from "../workbench/use-workbench";
import { PERIOD_ALL, periodOf, periodOptions, type TPeriodOption } from "../workbench/use-workbench-view";
import { AgeingTable } from "./ageing-table";
import { CashChart } from "./cash-chart";
import { CashTable } from "./cash-table";
import { FeeBullets } from "./fee-bullets";
import { FeeTable } from "./fee-table";
import { LEGEND_SHAPE, Legend } from "./legend";
import { useAgeing, useCashPosition, useFeeAnalysis } from "./use-reports";

const CASH_LEGEND = [
	{ label: REPORTS_MESSAGE.SERIES_BANK, color: CASH_SERIES[0] ?? COLOR.CHART_1 },
	{ label: REPORTS_MESSAGE.SERIES_TRANSIT, color: CASH_SERIES[1] ?? COLOR.CHART_2 },
	{ label: REPORTS_MESSAGE.SERIES_OWED, color: CASH_SERIES[2] ?? COLOR.CHART_3 },
];

const FEE_LEGEND = [
	{ label: REPORTS_MESSAGE.EFFECTIVE, color: COLOR.CHART_2 },
	{ label: REPORTS_MESSAGE.CONTRACT, color: COLOR.INK, shape: LEGEND_SHAPE.TICK },
];

export const ReportsPage: FC = (): ReactElement => {
	const [periodKey, setPeriodKey] = useState(PERIOD_ALL);
	const [tableView, setTableView] = useState(false);
	const imports = useStatementPeriods();
	const periods = periodOptions(imports.data?.statements ?? []);
	const range = periodOf(periods, periodKey);
	const cash = useCashPosition(range);
	const fees = useFeeAnalysis(range);
	const ageing = useAgeing(undefined);
	return (
		<div className="space-y-5">
			<PageHeader
				title={REPORTS_MESSAGE.TITLE}
				description={REPORTS_MESSAGE.DESCRIPTION}
				actions={
					<Select
						aria-label={REPORTS_MESSAGE.RANGE}
						value={periodKey}
						onChange={(event): void => setPeriodKey(event.target.value)}
					>
						<option value={PERIOD_ALL}>{WORKBENCH_MESSAGE.PERIOD_ALL}</option>
						{A.map(
							periods,
							(period: TPeriodOption): ReactElement => (
								<option key={period.key} value={period.key}>
									{WORKBENCH_MESSAGE.PERIOD_RANGE(formatShortDate(period.from), formatShortDate(period.to))}
								</option>
							),
						)}
					</Select>
				}
			/>
			<Card
				title={REPORTS_MESSAGE.CASH_TITLE}
				subtitle={REPORTS_MESSAGE.CASH_SUBTITLE}
				actions={
					<Button
						size={BUTTON_SIZE.SM}
						variant={BUTTON_VARIANT.SECONDARY}
						icon={tableView ? <BarChart3 aria-hidden size={15} /> : <Table2 aria-hidden size={15} />}
						onClick={(): void => setTableView(!tableView)}
					>
						{tableView ? REPORTS_MESSAGE.SHOW_CHART : REPORTS_MESSAGE.SHOW_TABLE}
					</Button>
				}
			>
				{cash.isPending ? <LoadingRows rows={5} /> : null}
				{cash.isError ? <ErrorState error={cash.error} onRetry={(): void => void cash.refetch()} /> : null}
				{cash.data !== undefined && A.isEmpty(cash.data.days) ? (
					<EmptyState description={REPORTS_MESSAGE.NO_DATA} />
				) : null}
				{cash.data === undefined || A.isEmpty(cash.data.days) ? null : (
					<div
						className={cash.isFetching ? "space-y-3 opacity-60 motion-safe:transition-opacity" : "space-y-3"}
					>
						<Legend entries={CASH_LEGEND} />
						{tableView ? <CashTable days={cash.data.days} /> : <CashChart days={cash.data.days} />}
					</div>
				)}
			</Card>
			<div className="grid gap-5">
				<Card title={REPORTS_MESSAGE.FEES_TITLE} subtitle={REPORTS_MESSAGE.FEES_SUBTITLE}>
					{fees.isPending ? <LoadingRows rows={4} /> : null}
					{fees.isError ? <ErrorState error={fees.error} onRetry={(): void => void fees.refetch()} /> : null}
					{fees.data === undefined ? null : (
						<div className="space-y-4">
							<Legend entries={FEE_LEGEND} />
							<FeeBullets rows={fees.data.rows} />
							<FeeTable analysis={fees.data} />
						</div>
					)}
				</Card>
				<Card title={REPORTS_MESSAGE.AGEING_TITLE} subtitle={REPORTS_MESSAGE.AGEING_SUBTITLE} flush>
					{ageing.isPending ? <LoadingRows rows={5} /> : null}
					{ageing.isError ? (
						<ErrorState error={ageing.error} onRetry={(): void => void ageing.refetch()} />
					) : null}
					{ageing.data === undefined ? null : <AgeingTable ageing={ageing.data} />}
				</Card>
			</div>
		</div>
	);
};

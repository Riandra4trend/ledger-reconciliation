import { Play } from "lucide-react";
import type { FC, ReactElement } from "react";
import { BUTTON_VARIANT, Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { PageHeader } from "../../components/ui/page-header";
import { ErrorState, InlineError, LoadingRows } from "../../components/ui/states";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";
import { MatchPanel } from "./match-panel";
import { OpenItems } from "./open-items";
import { StatementLines } from "./statement-lines";
import { useManualSelection } from "./use-manual-selection";
import {
	useConfirmMatch,
	useManualMatch,
	useRejectMatch,
	useRunMatching,
	useStatementPeriods,
	useWorkbench,
} from "./use-workbench";
import { periodOf, periodOptions, usePeriodKey, useWorkbenchView } from "./use-workbench-view";
import { WorkbenchKpis } from "./workbench-kpis";
import { WorkbenchToolbar } from "./workbench-toolbar";

export const WorkbenchPage: FC = (): ReactElement => {
	const imports = useStatementPeriods();
	const periods = periodOptions(imports.data?.statements ?? []);
	const workbench = useWorkbench(periodOf(periods, usePeriodKey()));
	const view = useWorkbenchView(workbench.data);
	const run = useRunMatching();
	const confirm = useConfirmMatch();
	const reject = useRejectMatch();
	const manual = useManualMatch();
	const selection = useManualSelection(view.selection.line?.id ?? null);
	const decisionError = confirm.error ?? reject.error ?? manual.error ?? null;
	return (
		<div className="space-y-5">
			<PageHeader
				title={WORKBENCH_MESSAGE.TITLE}
				description={WORKBENCH_MESSAGE.DESCRIPTION}
				actions={
					<Button
						variant={BUTTON_VARIANT.PRIMARY}
						icon={<Play aria-hidden size={15} />}
						disabled={run.isPending}
						onClick={(): void => run.mutate()}
					>
						{run.isPending ? WORKBENCH_MESSAGE.RUNNING : WORKBENCH_MESSAGE.RUN}
					</Button>
				}
			/>
			{run.data === undefined ? null : (
				<p role="status" className="rounded-md bg-navy-soft px-3 py-2 text-sm text-ink">
					{WORKBENCH_MESSAGE.RUN_RESULT(run.data.confirmed, run.data.suggested, run.data.exceptionsOpened)}
				</p>
			)}
			{run.error === null ? null : <InlineError error={run.error} />}
			{workbench.isPending ? <LoadingRows rows={3} /> : null}
			{workbench.data === undefined ? null : <WorkbenchKpis summary={workbench.data.summary} />}
			<WorkbenchToolbar view={view} lines={workbench.data?.lines ?? []} periods={periods} />
			<div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
				<Card
					title={WORKBENCH_MESSAGE.LINES_TITLE}
					subtitle={WORKBENCH_MESSAGE.LINES_SUBTITLE(view.visibleLines.length)}
					flush
				>
					{workbench.isPending ? <LoadingRows /> : null}
					{workbench.isError ? (
						<ErrorState error={workbench.error} onRetry={(): void => void workbench.refetch()} />
					) : null}
					{workbench.data === undefined ? null : (
						<StatementLines
							lines={view.visibleLines}
							groups={workbench.data.groups}
							selectedId={view.selection.line?.id ?? null}
							onSelect={view.select}
						/>
					)}
				</Card>
				<div className="space-y-5">
					<MatchPanel
						selection={view.selection}
						onConfirm={(id: number): void => confirm.mutate(id)}
						onReject={(id: number): void => reject.mutate(id)}
						pending={confirm.isPending || reject.isPending}
						error={decisionError}
					/>
					<OpenItems
						items={view.openItems}
						selectable={view.selection.line !== null && view.selection.group === null}
						chosen={selection.chosen}
						onToggle={selection.toggle}
						lineAmount={view.selection.line?.amount ?? null}
						pending={manual.isPending}
						onMatch={(): void =>
							manual.mutate(
								{ lineIds: [view.selection.line?.id ?? ""], itemIds: [...selection.chosen] },
								{ onSuccess: selection.reset },
							)
						}
					/>
				</div>
			</div>
		</div>
	);
};

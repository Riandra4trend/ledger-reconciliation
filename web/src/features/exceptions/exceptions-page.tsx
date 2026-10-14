import type { FC, ReactElement } from "react";
import { Card } from "../../components/ui/card";
import { Select } from "../../components/ui/fields";
import { PageHeader } from "../../components/ui/page-header";
import { Segmented } from "../../components/ui/segmented";
import { ErrorState, LoadingRows } from "../../components/ui/states";
import { useMeta } from "../../hooks/use-meta";
import { EXCEPTIONS_MESSAGE } from "../../messages/exceptions/message";
import { ExceptionDetail } from "./exception-detail";
import { ExceptionList } from "./exception-list";
import { useExceptions } from "./use-exceptions";
import {
	ALL_KINDS,
	kindSegments,
	useExceptionsView,
	useSelectedException,
	VIEW_OPTION,
} from "./use-exceptions-view";

export const ExceptionsPage: FC = (): ReactElement => {
	const view = useExceptionsView();
	const meta = useMeta();
	const page = useExceptions({ view: view.view, kind: view.kind === ALL_KINDS ? null : view.kind });
	const segments = kindSegments(page.data?.countsByKind ?? {});
	const selected = useSelectedException(page.data, view.selectedId);
	return (
		<div className="space-y-5">
			<PageHeader
				title={EXCEPTIONS_MESSAGE.TITLE}
				description={EXCEPTIONS_MESSAGE.DESCRIPTION}
				actions={
					<Select
						aria-label={EXCEPTIONS_MESSAGE.VIEW}
						value={view.view}
						onChange={(event): void => view.setView(event.target.value)}
					>
						<option value={VIEW_OPTION.ACTIVE}>{EXCEPTIONS_MESSAGE.VIEW_ACTIVE}</option>
						<option value={VIEW_OPTION.RESOLVED}>{EXCEPTIONS_MESSAGE.VIEW_RESOLVED}</option>
						<option value={VIEW_OPTION.ALL}>{EXCEPTIONS_MESSAGE.VIEW_ALL}</option>
					</Select>
				}
			/>
			<Segmented
				label={EXCEPTIONS_MESSAGE.KIND_FILTER}
				segments={segments}
				value={view.kind}
				onChange={view.setKind}
			/>
			<div className="grid gap-5 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
				<Card
					title={EXCEPTIONS_MESSAGE.LIST_TITLE}
					subtitle={EXCEPTIONS_MESSAGE.LIST_SUBTITLE(page.data?.total ?? 0)}
					flush
				>
					{page.isPending ? <LoadingRows /> : null}
					{page.isError ? <ErrorState error={page.error} onRetry={(): void => void page.refetch()} /> : null}
					{page.data === undefined ? null : (
						<ExceptionList rows={page.data.items} selectedId={selected?.id ?? null} onSelect={view.select} />
					)}
				</Card>
				<ExceptionDetail exception={selected} team={meta.data?.team ?? []} />
			</div>
		</div>
	);
};

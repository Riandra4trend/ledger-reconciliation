import { isProvider, type TProvider } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { FieldLabel, Select } from "../../components/ui/fields";
import { PageHeader } from "../../components/ui/page-header";
import { ErrorState, LoadingRows } from "../../components/ui/states";
import { IMPORTS_MESSAGE } from "../../messages/imports/message";
import { PROVIDER_LABEL } from "../../messages/labels/message";
import { useStatementPeriods } from "../workbench/use-workbench";
import { ImportHistory } from "./import-history";
import { UploadCard } from "./upload-card";
import { SETTLEMENT_PROVIDERS, useSettlementForm, useStatementForm } from "./use-upload-forms";

export const ImportsPage: FC = (): ReactElement => {
	const history = useStatementPeriods();
	const statement = useStatementForm();
	const settlement = useSettlementForm();
	return (
		<div className="space-y-5">
			<PageHeader title={IMPORTS_MESSAGE.TITLE} description={IMPORTS_MESSAGE.DESCRIPTION} />
			<div className="grid gap-5 lg:grid-cols-2">
				<UploadCard
					title={IMPORTS_MESSAGE.STATEMENT_TITLE}
					hint={IMPORTS_MESSAGE.STATEMENT_HINT}
					accept={IMPORTS_MESSAGE.FILE_ACCEPT}
					fileName={statement.fileName}
					onFile={statement.setFile}
					onSubmit={statement.submit}
					pending={statement.pending}
					result={statement.result}
					error={statement.error}
				/>
				<UploadCard
					title={IMPORTS_MESSAGE.SETTLEMENT_TITLE}
					hint={IMPORTS_MESSAGE.SETTLEMENT_HINT}
					accept={IMPORTS_MESSAGE.SETTLEMENT_ACCEPT}
					fileName={settlement.fileName}
					onFile={settlement.setFile}
					onSubmit={settlement.submit}
					pending={settlement.pending}
					result={settlement.result}
					error={settlement.error}
					extra={
						<FieldLabel text={IMPORTS_MESSAGE.PROVIDER}>
							<Select
								value={settlement.provider}
								onChange={(event): void => {
									if (isProvider(event.target.value)) {
										settlement.setProvider(event.target.value);
									}
								}}
							>
								{A.map(
									SETTLEMENT_PROVIDERS,
									(provider: TProvider): ReactElement => (
										<option key={provider} value={provider}>
											{PROVIDER_LABEL[provider]}
										</option>
									),
								)}
							</Select>
						</FieldLabel>
					}
				/>
			</div>
			{history.isPending ? <LoadingRows /> : null}
			{history.isError ? (
				<ErrorState error={history.error} onRetry={(): void => void history.refetch()} />
			) : null}
			{history.data === undefined ? null : <ImportHistory history={history.data} />}
		</div>
	);
};

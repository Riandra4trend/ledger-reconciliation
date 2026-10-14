import { PAYMENT_STATUS, PROVIDERS, type TProvider } from "@lr/contracts";
import { A, D } from "@mobily/ts-belt";
import { Clock3, ShieldX, Wallet, Webhook } from "lucide-react";
import type { FC, ReactElement } from "react";
import { PARAM } from "../../app/routes";
import { Card } from "../../components/ui/card";
import { Input, Select } from "../../components/ui/fields";
import { KpiTile } from "../../components/ui/kpi-tile";
import { PageHeader } from "../../components/ui/page-header";
import { ErrorState, LoadingRows } from "../../components/ui/states";
import { formatNumber } from "../../lib/format";
import { PAYMENT_STATUS_LABEL, PROVIDER_LABEL } from "../../messages/labels/message";
import { PAYMENTS_MESSAGE } from "../../messages/payments/message";
import { PaymentDetail } from "./payment-detail";
import { PaymentList } from "./payment-list";
import { RejectionTable } from "./rejection-table";
import { usePayment, usePayments, usePaymentsView, useWebhookStats } from "./use-payments";

export const PaymentsPage: FC = (): ReactElement => {
	const view = usePaymentsView();
	const page = usePayments(view.filter);
	const stats = useWebhookStats();
	const first = A.head(page.data?.items ?? [])?.id ?? null;
	const detail = usePayment(view.selectedId ?? first);
	const counts = page.data?.statusCounts ?? {};
	const rejected = A.reduce(stats.data?.rejections ?? [], 0, (sum: number, row): number => sum + row.count);
	return (
		<div className="space-y-5">
			<PageHeader title={PAYMENTS_MESSAGE.TITLE} description={PAYMENTS_MESSAGE.DESCRIPTION} />
			<div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
				<KpiTile
					label={PAYMENTS_MESSAGE.KPI_PAYMENTS}
					value={formatNumber(
						A.reduce(D.values(counts), 0, (sum: number, value: number): number => sum + value),
					)}
					hint={PAYMENTS_MESSAGE.KPI_PAID(counts[PAYMENT_STATUS.PAID] ?? 0)}
					icon={<Wallet aria-hidden size={14} className="text-ink-subtle" />}
				/>
				<KpiTile
					label={PAYMENTS_MESSAGE.KPI_DELIVERIES}
					value={formatNumber(stats.data?.delivered ?? 0)}
					hint={PAYMENTS_MESSAGE.KPI_DUPLICATES(stats.data?.duplicates ?? 0)}
					icon={<Webhook aria-hidden size={14} className="text-ink-subtle" />}
				/>
				<KpiTile
					label={PAYMENTS_MESSAGE.KPI_DEFERRED}
					value={formatNumber(stats.data?.deferred ?? 0)}
					hint={PAYMENTS_MESSAGE.KPI_DEFERRED_HINT}
					icon={<Clock3 aria-hidden size={14} className="text-amber" />}
				/>
				<KpiTile
					label={PAYMENTS_MESSAGE.KPI_REJECTED}
					value={formatNumber(rejected)}
					hint={PAYMENTS_MESSAGE.KPI_REJECTED_HINT}
					icon={<ShieldX aria-hidden size={14} className="text-red" />}
				/>
			</div>
			<div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
				<div className="space-y-5">
					<Card
						title={PAYMENTS_MESSAGE.LIST_TITLE}
						subtitle={PAYMENTS_MESSAGE.LIST_SUBTITLE(page.data?.total ?? 0)}
						flush
					>
						<div className="grid gap-2 border-b border-line p-3 sm:grid-cols-3">
							<Input
								type="search"
								aria-label={PAYMENTS_MESSAGE.SEARCH}
								placeholder={PAYMENTS_MESSAGE.SEARCH}
								value={view.filter.q}
								onChange={(event): void => view.set(PARAM.QUERY, event.target.value)}
							/>
							<Select
								aria-label={PAYMENTS_MESSAGE.ALL_STATUSES}
								value={view.filter.status}
								onChange={(event): void => view.set(PARAM.STATUS, event.target.value)}
							>
								<option value="">{PAYMENTS_MESSAGE.ALL_STATUSES}</option>
								{A.map(
									D.toPairs(PAYMENT_STATUS_LABEL),
									([status, label]: readonly [string, string]): ReactElement => (
										<option key={status} value={status}>
											{label}
										</option>
									),
								)}
							</Select>
							<Select
								aria-label={PAYMENTS_MESSAGE.ALL_PROVIDERS}
								value={view.filter.provider}
								onChange={(event): void => view.set(PARAM.PROVIDER, event.target.value)}
							>
								<option value="">{PAYMENTS_MESSAGE.ALL_PROVIDERS}</option>
								{A.map(
									PROVIDERS,
									(provider: TProvider): ReactElement => (
										<option key={provider} value={provider}>
											{PROVIDER_LABEL[provider]}
										</option>
									),
								)}
							</Select>
						</div>
						{page.isPending ? <LoadingRows /> : null}
						{page.isError ? (
							<ErrorState error={page.error} onRetry={(): void => void page.refetch()} />
						) : null}
						{page.data === undefined ? null : (
							<PaymentList
								rows={page.data.items}
								selectedId={detail.data?.intent.id ?? null}
								onSelect={view.select}
							/>
						)}
					</Card>
					<Card title={PAYMENTS_MESSAGE.SECURITY_TITLE} subtitle={PAYMENTS_MESSAGE.SECURITY_SUBTITLE} flush>
						<RejectionTable rows={stats.data?.rejections ?? []} />
					</Card>
				</div>
				<PaymentDetail detail={detail.data ?? null} />
			</div>
		</div>
	);
};

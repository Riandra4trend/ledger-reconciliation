import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { NavLink } from "react-router";
import { useActiveExceptionCount, useMeta } from "../../hooks/use-meta";
import { cn } from "../../lib/cn";
import { formatDateTime } from "../../lib/format";
import { CURRENT_USER } from "../../lib/session";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { BrandMark } from "./brand-mark";
import { NAV_SECTIONS, type TNavItem, type TNavSection } from "./nav-items";

export type TSidebarProps = {
	readonly onNavigate?: () => void;
};

type TNavEntryProps = {
	readonly item: TNavItem;
	readonly count: number | null;
	readonly onNavigate?: () => void;
};

const NavEntry: FC<TNavEntryProps> = (props): ReactElement => {
	const Icon = props.item.icon;
	return (
		<NavLink
			to={props.item.route}
			onClick={props.onNavigate}
			className={({ isActive }): string =>
				cn(
					"flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium motion-safe:transition-colors",
					isActive
						? "bg-white/12 text-sidebar-text"
						: "text-sidebar-muted hover:bg-white/6 hover:text-sidebar-text",
				)
			}
		>
			<Icon aria-hidden size={17} className="shrink-0" />
			<span className="flex-1">{props.item.label}</span>
			{props.item.badge === true && props.count !== null && props.count > 0 ? (
				<span className="num rounded-sm bg-red px-1.5 text-label font-semibold text-white">
					{props.count}
				</span>
			) : null}
		</NavLink>
	);
};

export const Sidebar: FC<TSidebarProps> = (props): ReactElement => {
	const meta = useMeta();
	const count = useActiveExceptionCount();
	return (
		<div className="flex h-full flex-col bg-ink px-3 py-4 text-sidebar-text">
			<div className="flex items-center gap-2.5 px-2">
				<BrandMark />
				<div className="min-w-0">
					<p className="text-sm leading-tight font-semibold">{COMMON_MESSAGE.APP_NAME}</p>
					<p className="truncate text-xs text-sidebar-muted">{meta.data?.company ?? COMMON_MESSAGE.NONE}</p>
				</div>
			</div>
			<nav className="mt-6 flex-1 space-y-5 overflow-y-auto">
				{A.map(
					NAV_SECTIONS,
					(section: TNavSection): ReactElement => (
						<div key={section.title}>
							<p className="px-2.5 pb-1.5 text-label font-semibold tracking-wider text-sidebar-muted uppercase">
								{section.title}
							</p>
							<div className="space-y-0.5">
								{A.map(
									section.items,
									(item: TNavItem): ReactElement => (
										<NavEntry
											key={item.route}
											item={item}
											count={count}
											{...(props.onNavigate === undefined ? {} : { onNavigate: props.onNavigate })}
										/>
									),
								)}
							</div>
						</div>
					),
				)}
			</nav>
			<div className="mt-4 space-y-3 border-t border-white/10 px-2 pt-4 text-xs text-sidebar-muted">
				<div>
					<p>{COMMON_MESSAGE.AS_OF}</p>
					<p className="font-medium text-sidebar-text">
						{meta.data === undefined ? COMMON_MESSAGE.NONE : formatDateTime(meta.data.now)}
					</p>
				</div>
				<div className="flex items-center gap-2">
					<span className="grid size-7 place-items-center rounded-full bg-white/12 text-label font-semibold text-sidebar-text">
						{CURRENT_USER.initials}
					</span>
					<div className="min-w-0">
						<p className="truncate font-medium text-sidebar-text">{CURRENT_USER.name}</p>
						<p className="truncate">{CURRENT_USER.role}</p>
					</div>
				</div>
				<p>{COMMON_MESSAGE.FOOTER(__APP_VERSION__)}</p>
			</div>
		</div>
	);
};

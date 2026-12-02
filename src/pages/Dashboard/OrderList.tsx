import { useEffect, useRef, useState } from 'react';
import Skeleton from '@/components/Skeleton';
import { useTranslation } from 'react-i18next';
import { orderApi } from '@/api/orderApi';
import type { Order, OrderStatus } from '@/types';
import { Pagination, StatusBadge, DropDownSelector, Avatar } from '@/components';
import { OrderDetailModal } from './OrderView';
import { useSearchParams } from 'react-router-dom';
import { formatPrice, formatDate } from '@/utils/format';
import { ALL_STATUSES } from '@/constants/order';
import { CONFIG } from '@/config';

type SortKey = 'date' | 'status';
type SortDir = 'asc' | 'desc';

const LIMIT = CONFIG.DEFAULT_PAGE_SIZE;

const SORT_COLUMN: Record<SortKey, 'createdAt' | 'status'> = {
    date: 'createdAt',
    status: 'status',
};

export default function OrderList() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();

    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const qSearch = searchParams.get('search') ?? '';

    const rawStatus = searchParams.get('status');
    const statusFilter: OrderStatus | 'all' = ALL_STATUSES.includes(rawStatus as OrderStatus)
        ? (rawStatus as OrderStatus)
        : 'all';

    const sortKey: SortKey = searchParams.get('sort') === 'status' ? 'status' : 'date';
    const sortDir: SortDir = searchParams.get('dir') === 'asc' ? 'asc' : 'desc';

    const updateParams = (mutate: (p: URLSearchParams) => void) => {
        const params = new URLSearchParams(searchParams);
        mutate(params);
        setSearchParams(params);
    };

    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [lastPage, setLastPage] = useState<number>(1);
    const [total, setTotal] = useState<number>(0);
    const [reloadToken, setReloadToken] = useState<number>(0);

    const [search, setSearch] = useState<string>(qSearch);
    const [viewOrder, setViewOrder] = useState<Order | null>(null);

    const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        let cancelled = false;
        const rawStatusParam = searchParams.get('status');
        const statusParam = ALL_STATUSES.includes(rawStatusParam as OrderStatus)
            ? (rawStatusParam as OrderStatus)
            : undefined;
        const sortParam: SortKey = searchParams.get('sort') === 'status' ? 'status' : 'date';
        const dirParam: SortDir = searchParams.get('dir') === 'asc' ? 'asc' : 'desc';

        (async () => {
            try {
                const res = await orderApi.getAllOrders({
                    page: Math.max(1, Number(searchParams.get('page')) || 1),
                    limit: LIMIT,
                    status: statusParam,
                    search: searchParams.get('search') || undefined,
                    sortBy: SORT_COLUMN[sortParam],
                    sortOrder: dirParam,
                });
                if (cancelled) return;
                const data = res?.data ?? [];
                setOrders(data);
                setViewOrder((prev) => (prev ? data.find((o) => o.id === prev.id) ?? prev : prev));
                setLastPage(res?.meta?.lastPage ?? 1);
                setTotal(res?.meta?.total ?? 0);
                setError(null);
            } catch (err) {
                console.error('Failed to load orders:', err);
                if (!cancelled) setError('Failed to load orders. Please try again.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [searchParams, reloadToken]);

    const toggleSort = (key: SortKey) => {
        const nextDir: SortDir = sortKey === key ? (sortDir === 'asc' ? 'desc' : 'asc') : 'desc';
        updateParams((p) => {
            p.set('sort', key);
            p.set('dir', nextDir);
            p.delete('page');
        });
    };

    const changeFilter = (value: OrderStatus | 'all') => {
        updateParams((p) => {
            if (value === 'all') p.delete('status');
            else p.set('status', value);
            p.delete('page');
        });
    };

    const changeSearch = (value: string) => {
        setSearch(value);
        if (searchTimer.current) clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(() => {
            updateParams((p) => {
                const v = value.trim();
                if (v) p.set('search', v);
                else p.delete('search');
                p.delete('page');
            });
        }, 400);
    };

    const goToPage = (p: number) => {
        if (p < 1 || p > lastPage || p === page || loading) return;
        setLoading(true);
        updateParams((params) => {
            if (p <= 1) params.delete('page');
            else params.set('page', String(p));
        });
    };

    return (
        <section className="flex flex-1 flex-col gap-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 pl-4">{t('dashboard.orders.title')}</h1>
                    <p className="text-sm text-slate-500 text-left pl-5">
                        {loading ? t('common.loading') : t('dashboard.orders.count', { count: total })}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <input
                        type="text"
                        value={search}
                        placeholder={t('dashboard.orders.searchPlaceholder')}
                        onChange={(e) => changeSearch(e.target.value)}
                        className="w-70 h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-900"
                    />
                    <DropDownSelector<OrderStatus | 'all'>
                        label={t('orders.status')}
                        value={statusFilter}
                        onChange={changeFilter}
                        options={[
                            { value: 'all', label: t('status.all') },
                            ...ALL_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })),
                        ]}
                        className="capitalize"
                    />
                </div>
            </header>

            <div className="overflow-hidden rounded-xl bg-white shadow-sm">
                {error ? (
                    <div className="p-8 text-center text-sm text-red-600">{error}</div>
                ) : loading ? (
                    <div className="flex flex-col gap-2 p-4">
                        <Skeleton count={10} className="h-12" />
                    </div>
                ) : orders.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-400">{t('dashboard.orders.noOrdersFound')}</div>
                ) : (
                    <>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[900px] text-center text-sm">
                            <thead>
                                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.orders.colId')}</th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.orders.colCustomer')}</th>
                                    <th className="px-4 py-3 font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => toggleSort('date')}
                                            className="inline-flex cursor-pointer items-center justify-center gap-1 border-none bg-transparent p-0 align-middle text-xs font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-900"
                                        >
                                            {t('dashboard.orders.colDate')}
                                        </button>
                                    </th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.orders.colAddress')}</th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.orders.colContact')}</th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.orders.colTotal')}</th>
                                    <th className="px-4 py-3 font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => toggleSort('status')}
                                            className="inline-flex cursor-pointer items-center justify-center gap-1 border-none bg-transparent p-0 align-middle text-xs font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-900"
                                        >
                                            {t('orders.status')}
                                        </button>
                                    </th>
                                    <th className="w-28 px-4 py-3 font-semibold text-right">{t('dashboard.orders.colActions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.map((order) => {
                                    const address = order.address ?? order.user?.address ?? '—';
                                    const contact = order.contact ?? order.user?.contact ?? '—';
                                    return (
                                        <tr
                                            key={order.id}
                                            className="border-b border-slate-100 align-center transition-colors hover:bg-slate-50"
                                        >
                                            <td className="px-4 py-3 font-medium text-slate-900">#{order.id}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <Avatar
                                                        src={order.user?.avatar}
                                                        name={order.user?.name}
                                                        className="h-8 w-8 shrink-0 rounded-full"
                                                        fallbackClassName="bg-slate-200 text-xs text-slate-600"
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="truncate text-left font-medium text-slate-800">
                                                            {order.user?.name ?? `User #${order.userId}`}
                                                        </p>
                                                        {order.user?.email && (
                                                            <p className="truncate text-left text-xs text-slate-400">
                                                                {order.user.email}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">
                                                <div>{formatDate(order.createdAt)}</div>
                                                {order.updatedAt && order.updatedAt !== order.createdAt && (
                                                    <div className="text-xs text-slate-400">
                                                        upd. {formatDate(order.updatedAt)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 max-w-48 truncate text-slate-600">
                                                {address}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{contact}</td>
                                            <td className="px-4 py-3 font-medium text-slate-700">
                                                {formatPrice(order.total)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusBadge status={order.status} />
                                            </td>
                                            <td className="w-28 px-4 py-3">
                                                <div className="flex items-center justify-end">
                                                    <button
                                                        type="button"
                                                        onClick={() => setViewOrder(order)}
                                                        className="inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Detail
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {lastPage > 1 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm">
                            <span className="text-slate-500">
                                Page {page} of {lastPage}
                            </span>
                            <Pagination page={page} totalPages={lastPage} onPageChange={goToPage} />
                        </div>
                    )}
                    </>
                )}
            </div>

            <OrderDetailModal
                key={viewOrder?.id ?? 'none'}
                order={viewOrder}
                onClose={() => setViewOrder(null)}
                onChanged={() => setReloadToken((t) => t + 1)}
            />
        </section>
    );
}

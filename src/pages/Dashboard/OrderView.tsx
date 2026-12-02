import type { Order, OrderStatus, RedeliveryOrder } from '@/types';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { orderApi } from '@/api/orderApi';
import { RedeliveryForm, type RedeliveryFormData } from './Form';
import { formatPrice, formatDate } from '@/utils/format';
import { NEXT_STATUS, PAYMENT_LABELS } from '@/constants/order';
import { FIELD_LIMITS } from '@/constants/commerce';
import { StatusBadge, DropDownSelector, SubmitButton } from '@/components';

interface OrderDetailModalProps {
    order: Order | null;
    onClose: () => void;
    onChanged?: () => void;
}

function getTotalItems(order: Order) {
    return order.items.reduce((count, item) => count + item.quantity, 0);
}

type Tab = 'items' | 'redeliver';

const PAYMENT_LABEL_KEYS: Record<string, string> = {
    delivery: 'payment.deliveryLabel',
    bank: 'payment.bankLabel',
    card: 'payment.cardLabel',
};

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({ order, onClose, onChanged }) => {
    const { t } = useTranslation();
    const [tab, setTab] = useState<Tab>('items');

    const [targetStatus, setTargetStatus] = useState<OrderStatus | null>(null);
    const [updatingStatus, setUpdatingStatus] = useState(false);

    const [redeliveries, setRedeliveries] = useState<RedeliveryOrder[] | null>(null);
    const [loadingReds, setLoadingReds] = useState(false);
    const [redsError, setRedsError] = useState(false);

    const [creating, setCreating] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [redeliveryTargets, setRedeliveryTargets] = useState<Record<number, OrderStatus>>({});
    const [updatingRedeliveryId, setUpdatingRedeliveryId] = useState<number | null>(null);

    const [noteRedelivery, setNoteRedelivery] = useState<RedeliveryOrder | null>(null);
    const [noteDraft, setNoteDraft] = useState('');
    const [reasonDraft, setReasonDraft] = useState('');
    const [savingNote, setSavingNote] = useState(false);

    // Close on Escape.
    useEffect(() => {
        if (!order) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [order, onClose]);

    // Lazy-load redeliveries the first time the Redeliver tab is opened.
    useEffect(() => {
        if (!order || tab !== 'redeliver' || redeliveries !== null) return;
        let cancelled = false;
        (async () => {
            setLoadingReds(true);
            setRedsError(false);
            try {
                const res = await orderApi.getOrderRedeliveries(order.id);
                if (!cancelled) setRedeliveries(res?.data ?? []);
            } catch (err) {
                console.error('Failed to load redeliveries:', err);
                if (!cancelled) {
                    setRedeliveries([]);
                    setRedsError(true);
                }
            } finally {
                if (!cancelled) setLoadingReds(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [order, tab, redeliveries]);

    if (!order) return null;

    const status = order.status;
    const address = order.address ?? order.user?.address ?? '—';
    const contact = order.contact ?? order.user?.contact ?? '—';
    const paymentLabel = order.paymentMethod
        ? (PAYMENT_LABEL_KEYS[order.paymentMethod]
            ? t(PAYMENT_LABEL_KEYS[order.paymentMethod])
            : PAYMENT_LABELS[order.paymentMethod])
        : '—';

    const knownReds = redeliveries ?? order.redeliveries ?? [];
    const hasActiveRedelivery = knownReds.some((r) => r.status !== 'cancelled');
    const canRedeliver = status === 'cancelled' && !hasActiveRedelivery;
    const statusOptions = NEXT_STATUS[status];
    const canUpdateStatus = statusOptions.length > 0;
    const selectedStatus =
        targetStatus && statusOptions.includes(targetStatus) ? targetStatus : statusOptions[0];

    const applyStatus = async (next: OrderStatus) => {
        setUpdatingStatus(true);
        try {
            await orderApi.updateOrder(order.id, { status: next });
            toast.success(t('toast.orderStatusChanged', { id: order.id, status: t(`status.${next}`) }));
            setTargetStatus(null);
            onChanged?.();
        } catch (err) {
            console.error('Failed to update order status:', err);
        } finally {
            setUpdatingStatus(false);
        }
    };

    const submitRedeliver = async (data: RedeliveryFormData) => {
        setSubmitting(true);
        try {
            await orderApi.createRedelivery(order.id, {
                reason: data.reason,
                note: data.note || undefined,
                address: data.address || undefined,
                contact: data.contact || undefined,
            });
            toast.success(t('toast.redeliveryCreated', { id: order.id }));
            setCreating(false);
            try {
                const res = await orderApi.getOrderRedeliveries(order.id);
                setRedeliveries(res?.data ?? []);
            } catch (err) {
                console.error('Failed to refresh redeliveries:', err);
            }
            onChanged?.();
        } catch (err) {
            console.error('Failed to create redelivery:', err);
        } finally {
            setSubmitting(false);
        }
    };

    const applyRedeliveryStatus = async (r: RedeliveryOrder, next: OrderStatus) => {
        setUpdatingRedeliveryId(r.id);
        try {
            await orderApi.updateRedelivery(r.id, { status: next });
            toast.success(t('toast.redeliveryStatusChanged', { id: r.id, status: t(`status.${next}`) }));
            setRedeliveries((prev) =>
                prev ? prev.map((x) => (x.id === r.id ? { ...x, status: next } : x)) : prev,
            );
            setRedeliveryTargets((prev) => {
                const rest = { ...prev };
                delete rest[r.id];
                return rest;
            });
            onChanged?.();
        } catch (err) {
            console.error('Failed to update redelivery status:', err);
        } finally {
            setUpdatingRedeliveryId(null);
        }
    };

    const openNote = (r: RedeliveryOrder) => {
        setNoteRedelivery(r);
        setNoteDraft(r.note ?? '');
        setReasonDraft(r.reason ?? '');
    };

    const saveNote = async () => {
        if (!noteRedelivery) return;
        const r = noteRedelivery;
        const note = noteDraft.trim();
        const reason = reasonDraft.trim();
        setSavingNote(true);
        try {
            await orderApi.updateRedelivery(r.id, {
                note: note || undefined,
                reason: reason || undefined,
            });
            toast.success(t('toast.redeliverySaved', { id: r.id }));
            setRedeliveries((prev) =>
                prev ? prev.map((x) => (x.id === r.id ? { ...x, note, reason } : x)) : prev,
            );
            setNoteRedelivery(null);
        } catch (err) {
            console.error('Failed to save redelivery note:', err);
        } finally {
            setSavingNote(false);
        }
    };

    const tabBtn = (key: Tab) =>
        `relative cursor-pointer border-none bg-transparent px-4 py-2.5 text-sm font-semibold transition-colors ${
            tab === key ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
        }`;

    return (
        <>
            <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
                onClick={onClose}
            >
                <div
                    className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-base font-bold text-slate-900">{t('orders.order')} #{order.id}</h2>
                            <StatusBadge status={status} />
                            {order.createdAt && (
                                <span className="text-xs text-slate-500">{formatDate(order.createdAt)}</span>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label={t('dashboard.actions.closeModal')}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-transparent text-slate-500 transition hover:border-slate-200 hover:bg-white hover:text-slate-900"
                            >
                                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 border-b border-slate-200 px-4">
                        <button type="button" className={tabBtn('items')} onClick={() => setTab('items')}>
                            {t('dashboard.orderView.tabItems')}
                            {tab === 'items' && (
                                <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-slate-900" />
                            )}
                        </button>
                        <button type="button" className={tabBtn('redeliver')} onClick={() => setTab('redeliver')}>
                            {t('dashboard.orderView.tabRedeliver')}
                            {knownReds.length > 0 && (
                                <span className="ml-1.5 inline-flex items-center rounded-full bg-slate-200 px-1.5 text-[10px] font-bold text-slate-600">
                                    {knownReds.length}
                                </span>
                            )}
                            {tab === 'redeliver' && (
                                <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-slate-900" />
                            )}
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto">
                        {tab === 'items' ? (
                            <div className="grid grid-cols-1 lg:grid-cols-12">
                                <div className="flex flex-col border-b border-slate-200 px-6 py-4 lg:col-span-8 lg:border-b-0 lg:border-r">
                                    <div className="mb-2 flex items-center justify-between gap-2">
                                        <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-800">
                                            <svg className="h-4 w-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                            </svg>
                                            {t('dashboard.orderView.orderItems', { count: getTotalItems(order) })}
                                        </h3>
                                        {canUpdateStatus && (
                                            <div className="flex shrink-0 items-center gap-2">
                                                <DropDownSelector
                                                    variant="compact"
                                                    className="capitalize"
                                                    value={selectedStatus}
                                                    onChange={(v) => setTargetStatus(v as OrderStatus)}
                                                    disabled={updatingStatus}
                                                    aria-label={t('dashboard.actions.orderStatus')}
                                                    options={statusOptions.map((s) => ({ value: s, label: t(`status.${s}`) }))}
                                                />
                                                <SubmitButton
                                                    type="button"
                                                    onClick={() => selectedStatus && applyStatus(selectedStatus)}
                                                    loading={updatingStatus}
                                                    loadingText={t('dashboard.actions.updating')}
                                                    disabled={!selectedStatus}
                                                    className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-transparent bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    {t('dashboard.actions.updateStatus')}
                                                </SubmitButton>
                                            </div>
                                        )}
                                    </div>

                                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                                        <table className="w-full border-collapse text-left text-sm">
                                            <thead>
                                                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                    <th className="px-4 py-3">{t('dashboard.orderView.colProduct')}</th>
                                                    <th className="px-3 py-3 text-center">{t('dashboard.orderView.colSize')}</th>
                                                    <th className="px-3 py-3 text-center">{t('dashboard.orderView.colColor')}</th>
                                                    <th className="px-3 py-3 text-center">{t('dashboard.orderView.colUnits')}</th>
                                                    <th className="px-4 py-3 text-right">{t('dashboard.orderView.colPrice')}</th>
                                                    <th className="px-4 py-3 text-right">{t('dashboard.orderView.colTotal')}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {order.items.map((item) => (
                                                    <tr key={item.id} className="hover:bg-slate-50/60">
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-3">
                                                                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                                                                    {item.image ? (
                                                                        <img
                                                                            src={item.image}
                                                                            alt={item.title}
                                                                            className="h-full w-full object-cover"
                                                                        />
                                                                    ) : (
                                                                        <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                                                                            {t('orders.noImage')}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="line-clamp-2 font-medium text-slate-900">
                                                                        {item.title}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>

                                                        <td className="px-3 py-3 text-center text-slate-600">
                                                            {item.stock?.size ? (
                                                                <span className="px-2 py-0.5 text-xs font-medium">
                                                                    {item.stock.size}
                                                                </span>
                                                            ) : (
                                                                '—'
                                                            )}
                                                        </td>

                                                        <td className="px-3 py-3 text-center text-slate-600">
                                                            {item.stock?.color || '—'}
                                                        </td>

                                                        <td className="px-3 py-3 text-center font-semibold text-slate-800">
                                                            {item.quantity}
                                                        </td>

                                                        <td className="px-4 py-3 text-center text-slate-600">
                                                            {formatPrice(item.priceAtPurchase)}
                                                        </td>

                                                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                                                            {formatPrice(
                                                                item.totalPrice ?? item.priceAtPurchase * item.quantity,
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div className="flex flex-col justify-between bg-slate-50/40 px-6 py-4 lg:col-span-4">
                                    <div className="space-y-4">
                                        <div>
                                            <h4 className="mt-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                                                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <rect x="2" y="5" width="20" height="14" rx="2" />
                                                    <line x1="2" y1="10" x2="22" y2="10" />
                                                </svg>
                                                {t('dashboard.orderView.payment')}
                                            </h4>
                                            <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm">
                                                <span className="font-medium text-slate-800">{paymentLabel}</span>
                                            </div>
                                        </div>

                                        <div>
                                            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                                                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                                                    <circle cx="12" cy="7" r="4" />
                                                </svg>
                                                {t('dashboard.orderView.contact')}
                                            </h4>
                                            <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5 text-sm">
                                                {order.user?.name && (
                                                    <div className="flex items-start gap-2">
                                                        <svg className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                                                            <circle cx="12" cy="7" r="4" />
                                                        </svg>
                                                        <div>
                                                            <p className="pl-2 text-left text-xs text-slate-400">{t('dashboard.orderView.customer')}</p>
                                                            <p className="pl-2 text-left font-medium text-slate-800">{order.user.name}</p>
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="flex items-start gap-2">
                                                    <svg className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                                                        <circle cx="12" cy="10" r="3" />
                                                    </svg>
                                                    <div>
                                                        <p className="pl-2 text-left text-xs text-slate-400">{t('dashboard.orderView.address')}</p>
                                                        <p className="pl-2 text-left leading-relaxed text-slate-700">{address}</p>
                                                    </div>
                                                </div>

                                                <div className="flex items-start gap-2">
                                                    <svg className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" />
                                                    </svg>
                                                    <div>
                                                        <p className="pl-2 text-left text-xs text-slate-400">{t('dashboard.orderView.contact')}</p>
                                                        <p className="pl-2 text-left font-medium text-slate-800">{contact}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-4 border-t border-slate-200 pt-4">
                                        <div className="space-y-2 text-sm">
                                            <div className="flex items-center justify-between text-slate-600">
                                                <span>{t('dashboard.orderView.subtotal')}</span>
                                                <span className="font-medium text-slate-800">${formatPrice(order.subtotal)}</span>
                                            </div>
                                            {order.discount > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>{t('dashboard.orderView.discount')}</span>
                                                    <span className="font-medium text-red-600">
                                                        -${formatPrice(order.discount)}
                                                    </span>
                                                </div>
                                            )}
                                            <div className="flex items-center justify-between text-slate-600">
                                                <span>{t('dashboard.orderView.shipping')}</span>
                                                <span className="font-medium text-slate-800">
                                                    {order.deliveryFee === 0 ? t('dashboard.orderView.free') : '$' + formatPrice(order.deliveryFee)}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
                                                <span>{t('dashboard.orderView.total')}</span>
                                                <span>${formatPrice(order.total)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-2 px-6 py-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-800">
                                        <svg className="h-4 w-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                        </svg>
                                        {t('dashboard.orderView.redeliveriesTitle')}{redeliveries ? ` (${redeliveries.length})` : ''}
                                    </h3>
                                    {canRedeliver && (
                                        <button
                                            type="button"
                                            onClick={() => setCreating(true)}
                                            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-transparent bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                                        >
                                            {t('dashboard.orderView.newRedelivery')}
                                        </button>
                                    )}
                                </div>

                                {status !== 'cancelled' && (
                                    <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-400">
                                        {t('dashboard.orderView.redeliveryOnlyCancelled')}
                                    </p>
                                )}

                                {loadingReds ? (
                                    <p className="py-8 text-center text-sm text-slate-400">
                                        {t('dashboard.orderView.loadingRedeliveries')}
                                    </p>
                                ) : redsError ? (
                                    <p className="py-8 text-center text-sm text-red-600">
                                        {t('dashboard.orderView.failedRedeliveries')}
                                    </p>
                                ) : !redeliveries || redeliveries.length === 0 ? (
                                    <p className="py-8 text-center text-sm text-slate-400">
                                        {t('dashboard.orderView.noRedeliveries')}
                                    </p>
                                ) : (
                                    <ul className="flex flex-col gap-3 py-0 p-0 m-0">
                                        {redeliveries.map((r) => (
                                            <li
                                                key={r.id}
                                                className="rounded-lg border border-slate-200 bg-white p-4 text-left list-none"
                                            >
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold text-slate-800">R#{r.id}</span>
                                                        <StatusBadge status={r.status} />
                                                    </div>
                                                    <span className="text-xs text-slate-500">
                                                        {formatDate(r.createdAt)}
                                                    </span>
                                                </div>

                                                <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                                                    <div>
                                                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                                            {t('dashboard.form.reason')}
                                                        </dt>
                                                        <dd className="text-slate-700 ml-0">{r.reason || '—'}</dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                                            {t('dashboard.orderView.address')}
                                                        </dt>
                                                        <dd className="text-slate-700 ml-0">{r.address || '—'}</dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                                            {t('dashboard.orderView.contact')}
                                                        </dt>
                                                        <dd className="text-slate-700 ml-0">{r.contact || '—'}</dd>
                                                    </div>
                                                    <div className="sm:col-span-2">
                                                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                                            {t('dashboard.form.noteLabel')}
                                                        </dt>
                                                        <dd className="text-slate-700 ml-0">
                                                            {r.note || t('dashboard.orderView.emptyNote')}
                                                        </dd>
                                                    </div>
                                                </dl>

                                                <div className="mt-3 flex items-center justify-end gap-2">
                                                    {(() => {
                                                        const opts = NEXT_STATUS[r.status];
                                                        if (opts.length === 0) return null;
                                                        const target = redeliveryTargets[r.id];
                                                        const sel = target && opts.includes(target) ? target : opts[0];
                                                        const busy = updatingRedeliveryId === r.id;
                                                        return (
                                                            <>
                                                                <DropDownSelector
                                                                    variant="compact"
                                                                    className="capitalize"
                                                                    value={sel}
                                                                    onChange={(v) =>
                                                                        setRedeliveryTargets((prev) => ({
                                                                            ...prev,
                                                                            [r.id]: v as OrderStatus,
                                                                        }))
                                                                    }
                                                                    disabled={busy}
                                                                    aria-label={t('dashboard.actions.redeliveryStatus')}
                                                                    options={opts.map((s) => ({ value: s, label: t(`status.${s}`) }))}
                                                                />
                                                                <SubmitButton
                                                                    type="button"
                                                                    onClick={() => applyRedeliveryStatus(r, sel)}
                                                                    loading={busy}
                                                                    loadingText={t('dashboard.actions.updating')}
                                                                    className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-transparent bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                                                                >
                                                                    {t('dashboard.actions.updateStatus')}
                                                                </SubmitButton>
                                                            </>
                                                        );
                                                    })()}
                                                    <button
                                                        type="button"
                                                        onClick={() => openNote(r)}
                                                        className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                                    >
                                                        {r.note ? t('dashboard.orderView.editNote') : t('dashboard.orderView.note')}
                                                    </button>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {noteRedelivery && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
                    onClick={() => !savingNote && setNoteRedelivery(null)}
                >
                    <div
                        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="text-base font-bold text-slate-900">
                            {t('dashboard.orderView.redeliveryTitle', { id: noteRedelivery.id })}
                        </h3>

                        <label className="mt-4 block pl-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {t('dashboard.form.reason')}
                        </label>
                        <input
                            type="text"
                            value={reasonDraft}
                            onChange={(e) => setReasonDraft(e.target.value)}
                            disabled={savingNote}
                            maxLength={FIELD_LIMITS.redeliveryReason}
                            placeholder={t('dashboard.orderView.reasonPlaceholder')}
                            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-900 disabled:opacity-50"
                        />
                        <div className="mt-1 text-right text-xs text-slate-400">{reasonDraft.length}/100</div>

                        <label className="mt-3 block pl-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {t('dashboard.form.noteLabel')}
                        </label>
                        <textarea
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            disabled={savingNote}
                            rows={4}
                            maxLength={FIELD_LIMITS.redeliveryNote}
                            placeholder={t('dashboard.orderView.notePlaceholder')}
                            className="mt-1.5 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-900 disabled:opacity-50"
                        />
                        <div className="mt-1 text-right text-xs text-slate-400">{noteDraft.length}/255</div>

                        <div className="mt-4 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setNoteRedelivery(null)}
                                disabled={savingNote}
                                className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {t('dashboard.actions.cancel')}
                            </button>
                            <SubmitButton
                                type="button"
                                onClick={saveNote}
                                loading={savingNote}
                                loadingText={t('dashboard.actions.saving')}
                                className="cursor-pointer rounded-md border border-transparent bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {t('dashboard.orderView.saveNote')}
                            </SubmitButton>
                        </div>
                    </div>
                </div>
            )}

            {creating && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
                    onClick={() => !submitting && setCreating(false)}
                >
                    <div
                        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <RedeliveryForm
                            orderId={order.id}
                            isSubmitting={submitting}
                            currentAddress={order.address ?? order.user?.address}
                            currentContact={order.contact ?? order.user?.contact}
                            onSubmit={submitRedeliver}
                            onCancel={() => setCreating(false)}
                        />
                    </div>
                </div>
            )}
        </>
    );
};

export default OrderDetailModal;
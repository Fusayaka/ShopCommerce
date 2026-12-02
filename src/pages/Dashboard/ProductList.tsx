import { useEffect, useRef, useState } from 'react';
import Skeleton from '@/components/Skeleton';
import { useTranslation } from 'react-i18next';
import { productApi } from '@/api/productApi';
import type { Product } from '@/types';
import plhImg from '/images/cloth-placeholder.jpeg';
import trashIcon from '@/assets/trash-icon.svg';
import eyeIcon from '@/assets/eye-icon.svg';
import boxIcon from '@/assets/box-icon.svg';
import upArrow from '@/assets/up-arrow.svg';
import downArrow from '@/assets/down-arrow.svg';
import filterMenu from '@/assets/filter.svg';
import { ConfirmModal, Pagination, PriceRangeSlider } from '@/components';
import { toast } from 'react-toastify';
import { ProductForm, type ProductFormData } from './Form';
import StockEditor from './StockEditor';
import * as fs from '../ProductList/filterStyles';
import { useSearchParams } from 'react-router-dom';
import { formatPrice } from '@/utils/format';
import { CONFIG } from '@/config';

interface PriceRange {
    minPrice: number;
    maxPrice: number;
}

function displayPrice(product: Product): PriceRange | undefined {
    if (!product.stocks || product.stocks.length === 0) return undefined;
    const prices = product.stocks.map((s) => Number(s.promotionPrice ?? s.originalPrice));
    return prices.length ? {
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices)
    } : undefined;
}

function totalStock(product: Product) {
    if (!product.stocks || product.stocks.length === 0) return null;
    return product.stocks.reduce((sum, s) => sum + (s.stock ?? 0), 0);
}

const LIMIT = CONFIG.DEFAULT_PAGE_SIZE;

export default function ProductList() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();

    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const qSearch = searchParams.get('search') ?? '';
    const qMin = searchParams.get('minPrice');
    const qMax = searchParams.get('maxPrice');
    const qDiscount = searchParams.get('hasDiscount') === 'true';
    const qSort = searchParams.get('sort') || 'latest';

    const updateParams = (mutate: (p: URLSearchParams) => void) => {
        const params = new URLSearchParams(searchParams);
        mutate(params);
        setSearchParams(params);
    };

    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>(qSearch);
    const [lastPage, setLastPage] = useState<number>(1);
    const [total, setTotal] = useState<number>(0);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
    const [deleting, setDeleting] = useState<boolean>(false);
    const [reloadToken, setReloadToken] = useState<number>(0);
    const [formOpen, setFormOpen] = useState<boolean>(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [stockProduct, setStockProduct] = useState<Product | null>(null);

    const [minLimit, setMinLimit] = useState<number>(0);
    const [maxLimit, setMaxLimit] = useState<number>(500);
    const [minPrice, setMinPrice] = useState<number>(qMin ? Number(qMin) : 0);
    const [maxPrice, setMaxPrice] = useState<number>(qMax ? Number(qMax) : 500);
    const [discountDraft, setDiscountDraft] = useState<boolean>(qDiscount);
    const [sortDraft, setSortDraft] = useState<string>(qSort);
    const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
    const [isPriceOpen, setIsPriceOpen] = useState<boolean>(true);
    const [isDiscountOpen, setIsDiscountOpen] = useState<boolean>(true);
    const [isSortOpen, setIsSortOpen] = useState<boolean>(true);

    const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        let cancelled = false;
        productApi
            .getRoundRange()
            .then(({ min, max }) => {
                if (cancelled) return;
                setMinLimit(min);
                setMaxLimit(max);
                setMinPrice((prev) => (prev === 0 ? min : prev));
                setMaxPrice((prev) => (prev === 500 ? max : prev));
            })
            .catch((err) => console.error('Error loading price range:', err));
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        const min = searchParams.get('minPrice');
        const max = searchParams.get('maxPrice');

        (async () => {
            try {
                const res = await productApi.getProducts({
                    page: Math.max(1, Number(searchParams.get('page')) || 1),
                    limit: LIMIT,
                    sortBy: searchParams.get('sort') || 'latest',
                    search: searchParams.get('search') || undefined,
                    minPrice: min ? Number(min) : undefined,
                    maxPrice: max ? Number(max) : undefined,
                    hasDiscount: searchParams.get('hasDiscount') === 'true' || undefined,
                });
                if (cancelled) return;
                setProducts(res?.data ?? []);
                setLastPage(res?.meta?.lastPage ?? 1);
                setTotal(res?.meta?.total ?? 0);
                setError(null);
            } catch (err) {
                toast.error(t('toast.failedToLoadProducts', { error: String(err) }));
                if (!cancelled) setError(t('dashboard.loadError'));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [searchParams, reloadToken, t]);

    const onSearchChange = (value: string) => {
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

    const applyFilters = () => {
        updateParams((p) => {
            if (minPrice > minLimit) p.set('minPrice', String(minPrice));
            else p.delete('minPrice');
            if (maxPrice < maxLimit) p.set('maxPrice', String(maxPrice));
            else p.delete('maxPrice');
            if (discountDraft) p.set('hasDiscount', 'true');
            else p.delete('hasDiscount');
            if (sortDraft && sortDraft !== 'latest') p.set('sort', sortDraft);
            else p.delete('sort');
            p.delete('page');
        });
    };

    const clearFilters = () => {
        setMinPrice(minLimit);
        setMaxPrice(maxLimit);
        setDiscountDraft(false);
        setSortDraft('latest');
        updateParams((p) => {
            p.delete('minPrice');
            p.delete('maxPrice');
            p.delete('hasDiscount');
            p.delete('sort');
            p.delete('page');
        });

        if (searchParams.get('search')){
            searchParams.delete('search');
            setSearch('');
        }
    };

    const hasActiveFilters =
        qMin !== null || qMax !== null || qDiscount || qSort !== 'latest';

    const openCreateForm = () => {
        setEditingProduct(null);
        setFormOpen(true);
    };

    const editProduct = (product: Product) => {
        setEditingProduct(product);
        setFormOpen(true);
    };

    const closeForm = () => {
        if (submitting) return;
        setFormOpen(false);
        setEditingProduct(null);
    };

    const handleFormSubmit = async (data: ProductFormData) => {
        setSubmitting(true);
        try {
            // Price/stock live on ProductStock variants, not the product itself,
            // so the product form only handles title, description and image.
            const payload = {
                title: data.title,
                description: data.description,
                image: data.image || undefined,
            };

            if (editingProduct) {
                await productApi.updateProduct(editingProduct.id, payload);
                toast.success(t('toast.productUpdated'));
            } else {
                await productApi.createProduct(payload);
                toast.success(t('toast.productCreated'));
                updateParams((p) => p.delete('page'));
            }
            setFormOpen(false);
            setEditingProduct(null);
            setReloadToken((t) => t + 1);
            clearFilters();
        } catch (err) {
            // axiosClient already surfaces an error toast.
            console.error('Failed to save product:', err);
        } finally {
            setSubmitting(false);
        }
    };

    const openDeleteModal = (product: Product) => {
        setSelectedProduct(product);
        setShowConfirmModal(true);
    };

    const closeDeleteModal = () => {
        if (deleting) return;
        setShowConfirmModal(false);
        setSelectedProduct(null);
    };

    const handleConfirmDelete = async () => {
        if (!selectedProduct) return;
        setDeleting(true);
        try {
            await productApi.deleteProduct(selectedProduct.id);
            toast.success(t('toast.productDeleted'));
            setShowConfirmModal(false);
            setSelectedProduct(null);
            if (products.length === 1 && page > 1) {
                updateParams((p) => {
                    const prev = page - 1;
                    if (prev <= 1) p.delete('page');
                    else p.set('page', String(prev));
                });
            } else {
                setReloadToken((t) => t + 1);
            }
        } catch (err) {
            console.error('Failed to delete product:', err);
        } finally {
            setDeleting(false);
        }
    };


    return (
        <section className="flex flex-1 flex-col gap-5">
            <div className="relative">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 pl-4">{t('dashboard.products.title')}</h1>
                    <p className="text-sm text-slate-500 text-left pl-5">
                        {loading ? t('common.loading') : t('dashboard.products.count', { count: total })}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder={t('dashboard.products.searchPlaceholder')}
                        className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-900"
                    />
                    <button
                        type="button"
                        onClick={() => setFiltersOpen((o) => !o)}
                        aria-expanded={filtersOpen}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                            filtersOpen || hasActiveFilters
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                        Filters
                        <span className="text-xs">{filtersOpen ? '▲' : '▼'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={openCreateForm}
                        className="shrink-0 cursor-pointer rounded-lg border-none bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                    >
                        {t('dashboard.actions.addNew')}
                    </button>
                </div>
            </header>

            {filtersOpen && (
                <div className="absolute right-0 top-full z-[30] mt-2 flex w-full justify-end">
                    <div className={`${fs.filterCard} shadow-xl`} style={{ width: 340, maxWidth: '100%' }}>
                        <div className={fs.filterHeader}>
                            <h3>{t('dashboard.products.filters')}</h3>
                            <img src={filterMenu} alt="" className={fs.filterMainIcon} />
                        </div>

                        <hr className={fs.filterDivider} />

                        <div className={fs.filterGroup}>
                            <div className={fs.filterGroupHeader} onClick={() => setIsPriceOpen(!isPriceOpen)}>
                                <span>{t('dashboard.products.priceRange')}</span>
                                <img src={isPriceOpen ? upArrow : downArrow} alt="toggle" className={fs.filterArrowIcon} />
                            </div>
                            {isPriceOpen && (
                                <PriceRangeSlider
                                    minPrice={minPrice}
                                    maxPrice={maxPrice}
                                    minLimit={minLimit}
                                    maxLimit={maxLimit}
                                    onMinChange={(val) => { if (val <= maxPrice) setMinPrice(val); }}
                                    onMaxChange={(val) => { if (val >= minPrice) setMaxPrice(val); }}
                                />
                            )}
                        </div>

                        <hr className={fs.filterDivider} />

                        <div className={fs.filterGroup}>
                            <div className={fs.filterGroupHeader} onClick={() => setIsDiscountOpen(!isDiscountOpen)}>
                                <span>{t('dashboard.products.onlyDiscount')}</span>
                                <img src={isDiscountOpen ? upArrow : downArrow} alt="toggle" className={fs.filterArrowIcon} />
                            </div>
                            {isDiscountOpen && (
                                <label className={fs.filterSwitch}>
                                    <input
                                        type="checkbox"
                                        checked={discountDraft}
                                        onChange={(e) => setDiscountDraft(e.target.checked)}
                                        className={fs.filterSwitchInput}
                                    />
                                    <span className={fs.filterSlider}></span>
                                </label>
                            )}
                        </div>

                        <hr className={fs.filterDivider} />

                        <div className={fs.filterGroup}>
                            <div className={fs.filterGroupHeader} onClick={() => setIsSortOpen(!isSortOpen)}>
                                <span>{t('dashboard.products.sortBy')}</span>
                                <img src={isSortOpen ? upArrow : downArrow} alt="toggle" className={fs.filterArrowIcon} />
                            </div>
                            {isSortOpen && (
                                <div className={fs.filterSelectWrapper}>
                                    <select
                                        value={sortDraft}
                                        onChange={(e) => setSortDraft(e.target.value)}
                                        className={fs.filterSelect}
                                    >
                                        <option value="latest">{t('dashboard.products.latest')}</option>
                                        <option value="rating-desc">{t('dashboard.products.sortRatingDesc')}</option>
                                        <option value="rating-asc">{t('dashboard.products.sortRatingAsc')}</option>
                                        <option value="price-asc">{t('dashboard.products.sortPriceAsc')}</option>
                                        <option value="price-desc">{t('dashboard.products.sortPriceDesc')}</option>
                                        <option value="title-asc">{t('dashboard.products.sortNameAsc')}</option>
                                        <option value="title-desc">{t('dashboard.products.sortNameDesc')}</option>
                                    </select>
                                </div>
                            )}
                        </div>

                        <button className={fs.filterApplyBtn} onClick={applyFilters}>
                            Apply Filter
                        </button>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                style={{
                                    width: '100%',
                                    marginTop: 10,
                                    background: 'transparent',
                                    border: '1px solid #d1d1d1',
                                    borderRadius: 24,
                                    padding: 10,
                                    cursor: 'pointer',
                                    fontSize: 14,
                                    color: '#555',
                                }}
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>
            )}
            </div>

            <div className="overflow-hidden rounded-xl bg-white shadow-sm">
                {error ? (
                    <div className="p-8 text-center text-sm text-red-600">{error}</div>
                ) : loading ? (
                    <div className="flex flex-col gap-2 p-4">
                        <Skeleton count={10} className="h-12" />
                    </div>
                ) : products.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-400">{t('dashboard.products.noProductsFound')}</div>
                ) : (
                    <>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] text-center text-sm">
                            <thead>
                                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.products.colProduct')}</th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.products.colDescription')}</th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.products.colPrice')}</th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.products.colRating')}</th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.products.colStock')}</th>
                                    <th className="px-4 py-3 font-semibold">{t('dashboard.products.colActions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {products.map((product) => {
                                    const stock = totalStock(product);
                                    const prices = displayPrice(product);
                                    let priceString;
                                    if (!prices) {priceString = '-';}
                                    else 
                                        {
                                            priceString = (prices.minPrice === prices.maxPrice) ? `${formatPrice(prices.minPrice)}`
                                             : `${formatPrice(prices.minPrice)} - ${formatPrice(prices.maxPrice)}`;
                                        }
                                    return (
                                        <tr
                                            key={product.id}
                                            className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50"
                                        >
                                            <td className="px-4 py-3 max-w-40">
                                                <div className="flex items-center gap-3">
                                                    <img
                                                        src={product.image || plhImg}
                                                        alt={product.title}
                                                        onError={(e) => {
                                                            e.currentTarget.src = plhImg;
                                                        }}
                                                        className="h-11 w-11 shrink-0 rounded-lg object-cover"
                                                    />
                                                    <span className="font-medium text-slate-900">{product.title}</span>
                                                </div>
                                            </td>
                                            <td className='truncate max-w-20'>
                                                {product.description}
                                            </td>
                                            <td className="px-4 py-3 font-medium text-slate-700">
                                                {priceString}
                                            </td>
                                            <td className="px-4 py-3 text-slate-700">
                                                <span className="inline-flex items-center gap-1">
                                                    {product.rating > 0 ? Number(product.rating).toFixed(1) : '-'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                {stock === null ? (
                                                    <span className="text-slate-400">—</span>
                                                ) : (
                                                    <span
                                                        className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
                                                            stock > 0
                                                                ? 'bg-green-50 text-green-700'
                                                                : 'bg-red-50 text-red-700'
                                                        }`}
                                                    >
                                                        {stock > 0 ? `${stock}` : '0'}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => editProduct(product)}
                                                        title={t('dashboard.actions.viewEdit')}
                                                        aria-label={t('dashboard.actions.viewEdit')}
                                                        className="cursor-pointer border-none bg-transparent p-1.5 transition-opacity hover:opacity-60"
                                                    >
                                                        <img src={eyeIcon} alt="" className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setStockProduct(product)}
                                                        title={t('dashboard.actions.editStockPricing')}
                                                        aria-label={t('dashboard.actions.editStockPricing')}
                                                        className="cursor-pointer border-none bg-transparent p-1.5 transition-opacity hover:opacity-60"
                                                    >
                                                        <img src={boxIcon} alt="" className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openDeleteModal(product)}
                                                        title={t('dashboard.actions.removeProduct')}
                                                        aria-label={t('dashboard.actions.removeProduct')}
                                                        className="cursor-pointer border-none bg-transparent p-1.5 transition-opacity hover:opacity-60"
                                                    >
                                                        <img src={trashIcon} alt="" className="h-4 w-4" />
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
            <ConfirmModal
                isOpen={showConfirmModal}
                title={t('components.confirmModal.removeProduct.title')}
                content={t('components.confirmModal.removeProduct.content', { title: selectedProduct?.title })}
                confirmText={t('components.confirmModal.removeProduct.confirm')}
                cancelText={t('components.confirmModal.cancel')}
                variant="danger"
                isLoading={deleting}
                onClose={closeDeleteModal}
                onConfirm={handleConfirmDelete}
            />

            {formOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
                    onClick={closeForm}
                >
                    <div
                        className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <ProductForm
                            key={editingProduct?.id ?? 'new'}
                            isEditing={!!editingProduct}
                            isSubmitting={submitting}
                            initialValues={
                                editingProduct
                                    ? {
                                          title: editingProduct.title,
                                          description: editingProduct.description ?? '',
                                          image: editingProduct.image ?? '',
                                      }
                                    : undefined
                            }
                            onSubmit={handleFormSubmit}
                            onCancel={closeForm}
                        />
                    </div>
                </div>
            )}

            {stockProduct && (
                <StockEditor
                    productId={stockProduct.id}
                    productTitle={stockProduct.title}
                    onClose={() => setStockProduct(null)}
                    onSaved={() => setReloadToken((t) => t + 1)}
                />
            )}
        </section>
    );
}

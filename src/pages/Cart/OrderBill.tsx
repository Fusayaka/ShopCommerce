import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import promo from '@/assets/promo-code.svg';
import { promoApi } from '@/api/promoApi';
import type { CartLineItem } from '@/types';
import { formatPrice } from '@/utils/format';
import { DELIVERY_FEE } from '@/constants/commerce';
import { ROUTES } from '@/constants/routes';
import { SubmitButton } from '@/components';

interface OrderBillProps {
  items: CartLineItem[];
}

export default function OrderBill({ items }: OrderBillProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0),
    0
  );

  const [discount, setDiscount] = useState<number>(0);
  const [promoInput, setPromoInput] = useState<string>('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [validatingPromo, setValidatingPromo] = useState<boolean>(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const deliveryFee = subtotal > 0 ? DELIVERY_FEE : 0;
  const total = Math.max(0, subtotal - discount + deliveryFee);

  useEffect(() => {
    if (!appliedCode) return;

    const revalidatePromo = async () => {
      if (subtotal === 0) {
        setDiscount(0);
        setAppliedCode(null);
        setMessage(null);
        return;
      }

      try {
        const data = await promoApi.validateCode(appliedCode, subtotal);

        if (data.isValid) {
          const newDiscount = Number(data.discount || 0);
          setDiscount(newDiscount);
          setMessage({
            text: t('promo.discountSaved', { amount: formatPrice(newDiscount) }),
            type: 'success',
          });
        } else {
          setDiscount(0);
          setAppliedCode(null);
          setMessage({
            text: data.message || t('promo.noLongerApplicable'),
            type: 'error',
          });
        }
      } catch {
        setDiscount(0);
        setAppliedCode(null);
        setMessage({
          text: t('promo.noLongerApplicable'),
          type: 'error',
        });
      }
    };

    revalidatePromo();
  }, [subtotal, appliedCode, t]);

  const handlePromoCode = async () => {
    setMessage(null);
    const code = promoInput.trim();

    if (!code) {
      setMessage({ text: t('promo.typeCode'), type: 'error' });
      return;
    }

    if (appliedCode === code) {
      setMessage({ text: t('promo.alreadyInUse'), type: 'error' });
      return;
    }

    setValidatingPromo(true);
    try {
      const data = await promoApi.validateCode(code, subtotal);

      if (data.isValid) {
        const discount = Number(data.discount || 0);
        setDiscount(discount);
        setAppliedCode(code);
        setMessage({
          text: t('promo.appliedSaved', { amount: formatPrice(discount) }),
          type: 'success',
        });
      } else {
        setDiscount(0);
        setAppliedCode(null);
        setMessage({
          text: data.message || t('promo.invalidOrExpired'),
          type: 'error',
        });
      }
    } catch (err: unknown) {
      setDiscount(0);
      setAppliedCode(null);
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      const msg = apiErr?.response?.data?.message || apiErr?.message || t('promo.invalidOrExpired');
      setMessage({ text: typeof msg === 'string' ? msg : t('promo.errorValidating'), type: 'error' });
    } finally {
      setValidatingPromo(false);
    }
  };

  const billRow = "mb-4 flex items-center justify-between text-base max-md:mb-3 max-md:text-sm";

  return (
    <div className="flex flex-col rounded-[20px] border border-[#e0e0e0] p-6 text-left max-md:p-4">
      <h2 className="m-0 mb-6 text-2xl font-bold text-black max-md:mb-4 max-md:text-xl">{t('cart.orderSummary')}</h2>

      <div className={billRow}>
        <span className="text-[#666]">{t('cart.subtotal')}</span>
        <span className="font-semibold text-black">${formatPrice(subtotal)}</span>
      </div>

      {discount > 0 && (
        <div className={billRow}>
          <span className="text-[#666]">{t('cart.discount')}</span>
          <span className="font-semibold text-[#ff3333]">-${formatPrice(discount)}</span>
        </div>
      )}

      <div className={billRow}>
        <span className="text-[#666]">{t('cart.deliveryFee')}</span>
        <span className="font-semibold text-black">${formatPrice(deliveryFee)}</span>
      </div>

      <div className="mt-2 mb-6 h-px bg-[#e0e0e0]"></div>

      <div className="mb-6 flex items-center justify-between text-xl font-bold text-black max-md:mb-5 max-md:text-lg">
        <span>{t('cart.total')}</span>
        <span>${formatPrice(total)}</span>
      </div>

      <div className="mb-6 box-border flex w-full items-center rounded-3xl bg-[#f0f0f0] py-1.5 pr-1.5 pl-4 max-md:py-1 max-md:pr-1 max-md:pl-3 [&_input]:min-w-0 [&_input]:flex-1 [&_input]:border-none [&_input]:bg-transparent [&_input]:px-[5px] [&_input]:text-sm [&_input]:text-black [&_input]:uppercase [&_input]:outline-none [&_input::placeholder]:text-[#888] [&_input::placeholder]:normal-case">
        <img src={promo} alt="Promo code" />
        <input
          type="text"
          placeholder={t('cart.promoCodePlaceholder')}
          value={promoInput}
          onChange={(e) => setPromoInput(e.target.value)}
        />
        <SubmitButton
          className="shrink-0 cursor-pointer rounded-[20px] border-none bg-black px-2.5 py-1.5 md:px-3.5 font-base text-white transition-opacity hover:opacity-80 max-md:px-4"
          type="button"
          loading={validatingPromo}
          loadingText="..."
          onClick={handlePromoCode}
        >
          {t('cart.applyButton')}
        </SubmitButton>
      </div>

      {message && (
        <p
          style={{
            color: message.type === 'success' ? '#2e7d32' : '#ff3333',
            fontSize: '13px',
            marginTop: '-12px',
            marginBottom: '16px',
            textAlign: 'left',
          }}
        >
          {message.text}
        </p>
      )}

      <button className="flex w-full cursor-pointer items-center justify-center rounded-3xl border-none bg-black px-4 py-2 text-base font-medium text-white transition-opacity hover:opacity-80 hover:shadow-[0_4px_12px_rgba(0,0,0,0.15)]" onClick={() => navigate(ROUTES.CHECKOUT)}>
        {t('cart.goToCheckout')} <span className="ml-2 text-lg">→</span>
      </button>
    </div>
  );
}
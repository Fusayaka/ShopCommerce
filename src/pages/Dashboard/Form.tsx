import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { productApi } from '@/api/productApi';
import { ImageUploader, FormField, SubmitButton } from '@/components';
import plhImg from '/images/cloth-placeholder.jpeg';

export interface ProductFormData {
  title: string;
  description: string;
  image: string;
}

interface ProductFormProps {
  initialValues?: ProductFormData;
  onSubmit: (data: ProductFormData) => void;
  onCancel: () => void;
  isEditing?: boolean;
  isSubmitting?: boolean;
}

export const ProductForm: React.FC<ProductFormProps> = ({
  initialValues,
  onSubmit,
  onCancel,
  isEditing = false,
  isSubmitting = false,
}) => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState<ProductFormData>(
    () => initialValues ?? { title: '', description: '', image: '' }
  );
  const [uploading, setUploading] = useState(false);

  const handleImageSelect = async (file: File) => {
    setUploading(true);
    try {
      const { url } = await productApi.uploadImage(file);
      setFormData((prev) => ({ ...prev, image: url }));
    } catch (err) {
      // axiosClient already surfaces an error toast.
      console.error('Image upload failed:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit({
      title: formData.title.trim(),
      description: formData.description.trim(),
      image: formData.image.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <h2 className="text-xl font-bold text-slate-900">
        {isEditing ? t('dashboard.form.editProduct') : t('dashboard.form.newProduct')}
      </h2>

      <div className="flex flex-col gap-5 sm:flex-row">
        {/* Left: image upload + preview */}
        <ImageUploader
          className="shrink-0 sm:w-48"
          imageUrl={formData.image}
          onSelect={handleImageSelect}
          uploading={uploading}
          maxSizeMB={5}
          fallbackSrc={plhImg}
          ariaLabel={t('dashboard.form.uploadProductImage')}
          helperText={t('dashboard.form.uploadHelper')}
          errorText={t('dashboard.form.uploadError')}
        />

        {/* Right: fields */}
        <div className="flex flex-1 flex-col gap-3">
          <FormField
            label={t('dashboard.form.titleLabel')}
            required
            type="text"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder={t('dashboard.form.productNamePlaceholder')}
          />

          <FormField
            as="textarea"
            label={t('dashboard.form.descriptionLabel')}
            rows={4}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder={t('dashboard.form.descriptionPlaceholder')}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="cursor-pointer rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {t('dashboard.actions.cancel')}
        </button>
        <SubmitButton
          loading={isSubmitting}
          loadingText={t('dashboard.actions.saving')}
          className="cursor-pointer rounded-md border-none bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isEditing ? t('dashboard.form.saveChanges') : t('dashboard.form.createProduct')}
        </SubmitButton>
      </div>
    </form>
  );
};

export interface RedeliveryFormData {
  reason: string;
  note: string;
  address: string;
  contact: string;
}

interface RedeliveryFormProps {
  orderId: number;
  onSubmit: (data: RedeliveryFormData) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
  currentAddress?: string;
  currentContact?: string;
}

export const RedeliveryForm: React.FC<RedeliveryFormProps> = ({
  orderId,
  onSubmit,
  onCancel,
  isSubmitting = false,
  currentAddress,
  currentContact,
}) => {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [address, setAddress] = useState('');
  const [contact, setContact] = useState('');
  const [attempted, setAttempted] = useState(false);

  const reasonMissing = !reason.trim();

  const LABEL = 'block pl-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (reasonMissing) {
      setAttempted(true);
      toast.error(t('toast.reasonRequired'));
      return;
    }
    onSubmit({
      reason: reason.trim(),
      note: note.trim(),
      address: address.trim(),
      contact: contact.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <h3 className="text-base font-bold text-slate-900">{t('dashboard.form.redeliverForOrder', { id: orderId })}</h3>
      <p className="mt-1 text-sm text-slate-500">{t('dashboard.form.createRedelivery')}</p>

      <FormField
        label={<>{t('dashboard.form.reason')} <span className="text-red-500">*</span></>}
        type="text"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t('dashboard.form.reasonPlaceholder')}
        error={attempted && reasonMissing ? t('toast.reasonRequired') : undefined}
        wrapperClassName="mt-4"
        labelClassName={LABEL}
      />

      <FormField
        as="textarea"
        label={t('dashboard.form.noteLabel')}
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={t('dashboard.form.notePlaceholder')}
        wrapperClassName="mt-4"
        labelClassName={LABEL}
      />

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          label={t('dashboard.form.newAddress')}
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder={currentAddress || t('dashboard.form.keepCurrentAddress')}
          labelClassName={LABEL}
        />
        <FormField
          label={t('dashboard.form.newContact')}
          type="text"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder={currentContact || t('dashboard.form.keepCurrentContact')}
          labelClassName={LABEL}
        />
      </div>
      <p className="mt-1 text-xs text-slate-400">
        {t('dashboard.form.locationHelper')}
      </p>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t('dashboard.actions.cancel')}
        </button>
        <SubmitButton
          loading={isSubmitting}
          loadingText={t('dashboard.actions.creating')}
          className="cursor-pointer rounded-md border-none bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t('dashboard.form.createRedeliveryBtn')}
        </SubmitButton>
      </div>
    </form>
  );
};

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import avatarPlaceholder from '@/assets/avatar-placeholder.svg';
import cameraIcon from '@/assets/camera.svg';
import { userApi } from '@/api/userApi';
import { useAuth, setAuth, getToken } from '@/utils/auth';
import { ImageUploader, FormField, SubmitButton } from '@/components';

type Tab = 'profile' | 'password';

export default function Profile() {
    const { t } = useTranslation();
    const { user: currentUser } = useAuth();

    const [activeTab, setActiveTab] = useState<Tab>('profile');

    // Profile form
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [avatar, setAvatar] = useState('');
    const [contact, setContact] = useState('');
    const [address, setAddress] = useState('');
    const [description, setDescription] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);

    // Password form
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    // Load the current profile once.
    useEffect(() => {
        let active = true;
        userApi
            .getMe()
            .then((user) => {
                if (!active) return;
                setName(user.name ?? '');
                setEmail(user.email ?? '');
                setAvatar(user.avatar ?? '');
                setContact(user.contact ?? '');
                setAddress(user.address ?? '');
                setDescription(user.description ?? '');
            })
            .catch(() => {
                if (!active || !currentUser) return;
                setName(currentUser.name ?? '');
                setEmail(currentUser.email ?? '');
                setAvatar(currentUser.avatar ?? '');
                setContact(currentUser.contact ?? '');
                setAddress(currentUser.address ?? '');
                setDescription(currentUser.description ?? '');
            });
        return () => {
            active = false;
        };
    }, [currentUser]);

    const handleAvatarSelect = (file: File) => {
        setSelectedFile(file);
        setAvatar(URL.createObjectURL(file));
    };

    const handleSaveProfile = async (e: React.SyntheticEvent) => {
        e.preventDefault();
        setSavingProfile(true);

        try {
            const updated = await userApi.updateProfile({
                name: name.trim(),
                email: email.trim(),
                contact: contact.trim() || undefined,
                address: address.trim() || undefined,
                description: description.trim() || undefined,
            }, selectedFile);

            const token = getToken();
            if (token) {
                setAuth(token, updated);
            }

            setSelectedFile(null);
            toast.success(t('toast.profileUpdated'));
        } catch {
            // Toast catch error
        } finally {
            setSavingProfile(false);
        }
    };

    const handleChangePassword = async (e: React.SyntheticEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            toast.error(t('toast.passwordMismatch'));
            return;
        }
        if (newPassword.length < 6) {
            toast.error(t('toast.passwordTooShort'));
            return;
        }
        setSavingPassword(true);
        try {
            await userApi.changePassword({ currentPassword, newPassword });
            toast.success(t('toast.passwordChanged'));
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch {
            // axiosClient handles the error toast.
        } finally {
            setSavingPassword(false);
        }
    };

    const SAVE = "mt-2 cursor-pointer self-end rounded-lg border-none bg-[#08060d] px-6 py-2 text-[15px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 max-sm:self-stretch";

    const tabCls = (active: boolean) =>
        `cursor-pointer border-none border-b-2 border-transparent bg-none px-[18px] py-2.5 text-[15px] font-semibold text-[#6b7280] transition-colors hover:text-[#111827] ${
            active ? "border-b-[#08060d] text-[#08060d]" : ""
        }`;

    return (
        <section className="mx-auto max-w-[1200px] px-[5%] py-8 max-md:px-[30px]">
            <div className="mb-5 flex gap-2 border-b border-[#e5e7eb]">
                <button type="button" className={tabCls(activeTab === 'profile')} onClick={() => setActiveTab('profile')}>
                    {t('profile.tabProfile')}
                </button>
                <button type="button" className={tabCls(activeTab === 'password')} onClick={() => setActiveTab('password')}>
                    {t('profile.changePassword')}
                </button>
            </div>

            {activeTab === 'profile' ? (
                <form className="flex gap-7 rounded-xl border border-[#e5e7eb] bg-white p-7 shadow-[0_6px_20px_rgba(0,0,0,0.05)] max-sm:flex-col max-sm:items-center" onSubmit={handleSaveProfile}>
                    <div className="flex w-[35%] shrink-0 flex-col items-center gap-3 max-sm:w-full max-sm:max-w-[320px]">
                        <ImageUploader
                            className="w-full"
                            shape="circle"
                            appearance="bare"
                            imageUrl={avatar || avatarPlaceholder}
                            fallbackSrc={avatarPlaceholder}
                            imgClassName="border border-[#e5e7eb] bg-[#f3f4f6]"
                            onSelect={handleAvatarSelect}
                            ariaLabel="Upload avatar"
                            overlay={<img src={cameraIcon} alt="" className="h-8 w-8" />}
                        />
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-3 max-sm:w-full">
                        <FormField
                            label={t('profile.name')}
                            type="text"
                            value={name}
                            onChange={(ev) => setName(ev.target.value)}
                            required
                        />

                        <FormField
                            label={t('profile.email')}
                            type="email"
                            value={email}
                            onChange={(ev) => setEmail(ev.target.value)}
                            required
                        />

                        <FormField
                            label={t('profile.contact')}
                            type="tel"
                            value={contact}
                            onChange={(ev) => setContact(ev.target.value)}
                            placeholder={t('profile.contactPlaceholder')}
                        />

                        <FormField
                            label={t('profile.address')}
                            type="text"
                            value={address}
                            onChange={(ev) => setAddress(ev.target.value)}
                        />

                        <FormField
                            as="textarea"
                            label={t('profile.description')}
                            rows={4}
                            placeholder={t('profile.aboutPlaceholder')}
                            value={description}
                            onChange={(ev) => setDescription(ev.target.value)}
                            inputClassName="min-h-[96px] leading-normal"
                        />

                        <SubmitButton loading={savingProfile} loadingText={t('profile.saving')} className={SAVE}>
                            {t('profile.save')}
                        </SubmitButton>
                    </div>
                </form>
            ) : (
                <form className="flex gap-7 rounded-xl border border-[#e5e7eb] bg-white p-7 shadow-[0_6px_20px_rgba(0,0,0,0.05)] max-sm:flex-col max-sm:items-center" onSubmit={handleChangePassword}>
                    <div className="flex min-w-0 flex-1 flex-col gap-3 max-sm:w-full">
                        <FormField
                            label={t('profile.currentPassword')}
                            type="password"
                            value={currentPassword}
                            onChange={(ev) => setCurrentPassword(ev.target.value)}
                            autoComplete="current-password"
                            required
                        />

                        <FormField
                            label={t('profile.newPassword')}
                            type="password"
                            value={newPassword}
                            onChange={(ev) => setNewPassword(ev.target.value)}
                            autoComplete="new-password"
                            required
                        />

                        <FormField
                            label={t('profile.confirmNewPassword')}
                            type="password"
                            value={confirmPassword}
                            onChange={(ev) => setConfirmPassword(ev.target.value)}
                            autoComplete="new-password"
                            required
                        />

                        <SubmitButton loading={savingPassword} loadingText={t('profile.saving')} className={SAVE}>
                            {t('profile.changePassword')}
                        </SubmitButton>
                    </div>
                </form>
            )}
        </section>
    );
}

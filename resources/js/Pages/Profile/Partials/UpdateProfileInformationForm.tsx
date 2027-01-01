import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { apiCall, getToken } from '@/services/api';

export default function UpdateProfileInformationForm({ className = '' }) {
    const { user } = useAuth();
    const [name, setName] = useState(user?.name || '');
    const [email, setEmail] = useState(user?.email || '');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [success, setSuccess] = useState(false);

    const mutation = useMutation({
        mutationFn: async () => {
            const token = getToken();
            return apiCall('cmd_update_profile', { token, name, email });
        },
        onSuccess: () => {
            setErrors({});
            setSuccess(true);
            setTimeout(() => setSuccess(false), 3000);
        },
        onError: (err: any) => {
            try {
                const parsed = JSON.parse(err.message);
                setErrors(parsed);
            } catch {
                setErrors({ name: err.message });
            }
        },
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        setSuccess(false);
        mutation.mutate();
    };

    return (
        <section className={className}>
            <header>
                <h2 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                    Profile Information
                </h2>

                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                    Update your account's profile information and email address.
                </p>
            </header>

            <form onSubmit={submit} className="mt-6 space-y-6">
                <div>
                    <InputLabel htmlFor="name" value="Name" />

                    <TextInput
                        id="name"
                        className="mt-1 block w-full"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        isFocused
                        autoComplete="name"
                    />

                    <InputError className="mt-2" message={errors.name} />
                </div>

                <div>
                    <InputLabel htmlFor="email" value="Email" />

                    <TextInput
                        id="email"
                        type="email"
                        className="mt-1 block w-full"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoComplete="username"
                    />

                    <InputError className="mt-2" message={errors.email} />
                </div>

                <div className="flex items-center gap-4">
                    <PrimaryButton disabled={mutation.isPending}>Save</PrimaryButton>

                    {success && (
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                            Saved.
                        </p>
                    )}
                </div>
            </form>
        </section>
    );
}

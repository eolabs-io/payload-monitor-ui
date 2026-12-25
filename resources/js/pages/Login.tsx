import { Form, Head } from '@inertiajs/react';

import { ErrorText } from '../components/Commands';

export default function Login() {
    return (
        <main className="grid min-h-screen place-items-center p-4">
            <Head title="Log in" />
            <Form action="/login" method="post" resetOnError={['password']} className="card grid w-full max-w-sm gap-4">
                {({ errors, processing }) => (
                    <>
                        <h1 className="text-xl font-semibold">Starfall Monitor</h1>
                        <label className="grid gap-1">
                            Email
                            <input type="email" name="email" autoComplete="username" required className="field" />
                            <ErrorText text={errors.email} />
                        </label>
                        <label className="grid gap-1">
                            Password
                            <input
                                type="password"
                                name="password"
                                autoComplete="current-password"
                                required
                                className="field"
                            />
                            <ErrorText text={errors.password} />
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" name="remember" className="size-4" />
                            Keep me logged in
                        </label>
                        <button className="button" disabled={processing}>
                            Log in
                        </button>
                    </>
                )}
            </Form>
        </main>
    );
}

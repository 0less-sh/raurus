import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const Document = ({
    path,
    title,
    dashboard = false,
    wide = false,
    children,
}: {
    path: string;
    title: string;
    dashboard?: boolean;
    wide?: boolean;
    children: ReactNode;
}) => (
    <html lang="en" className="dark">
        <head>
            <meta charSet="utf-8" />
            <meta
                name="viewport"
                content="width=device-width, initial-scale=1"
            />
            <meta name="referrer" content="same-origin" />
            <title>{title}</title>
            <link rel="stylesheet" href={`${path}/style.css`} />
        </head>
        <body>
            <main className={wide ? "wide" : undefined}>{children}</main>
            {dashboard ? <script defer src={`${path}/dashboard.js`} /> : null}
        </body>
    </html>
);

const renderPage = (
    path: string,
    title: string,
    children: ReactNode,
    dashboard = false,
    wide = false
): string =>
    `<!doctype html>${renderToStaticMarkup(
        <Document path={path} title={title} dashboard={dashboard} wide={wide}>
            {children}
        </Document>
    )}`;

const Alert = ({ message }: { message: string }) => (
    <p className="alert" role="alert">
        {message}
    </p>
);

const Notice = ({ message }: { message: string }) => (
    <output className="notice">{message}</output>
);

const Field = ({
    label,
    name,
    type = "text",
    defaultValue,
    autoComplete,
    minLength,
    maxLength,
}: {
    label: string;
    name: string;
    type?: string;
    defaultValue?: string;
    autoComplete: string;
    minLength?: number;
    maxLength?: number;
}) => (
    <label>
        {label}{" "}
        <input
            name={name}
            type={type}
            defaultValue={defaultValue}
            autoComplete={autoComplete}
            minLength={minLength}
            maxLength={maxLength}
            required
        />
    </label>
);

const Form = ({
    action,
    children,
}: {
    action: string;
    children: ReactNode;
}) => (
    <form className="stack" method="post" action={action}>
        {children}
    </form>
);

const SubmitButton = ({
    children,
    variant = "primary",
}: {
    children: ReactNode;
    variant?: "primary" | "secondary";
}) => (
    <button className={variant} type="submit">
        {children}
    </button>
);

const HiddenField = ({
    name,
    defaultValue,
}: {
    name: string;
    defaultValue: string;
}) => <input type="hidden" name={name} defaultValue={defaultValue} />;

export interface SetupPageInput {
    path: string;
    token: string;
    name?: string | undefined;
    email?: string | undefined;
    error?: string | undefined;
}

export const renderSetupPage = ({
    path,
    token,
    name = "",
    email = "",
    error,
}: SetupPageInput): string =>
    renderPage(
        path,
        "Set up Raurus",
        <>
            <h1>Set up Raurus</h1>
            <p className="muted">
                Create the owner account for this site. This setup page works
                once and closes after the first user is created.
            </p>
            {error === undefined ? null : <Alert message={error} />}
            <section className="card">
                <Form action={`${path}/setup`}>
                    <Field
                        label="Setup token"
                        name="token"
                        defaultValue={token}
                        autoComplete="off"
                    />
                    <Field
                        label="Name"
                        name="name"
                        defaultValue={name}
                        autoComplete="name"
                        maxLength={100}
                    />
                    <Field
                        label="Email"
                        name="email"
                        type="email"
                        defaultValue={email}
                        autoComplete="username"
                        maxLength={254}
                    />
                    <Field
                        label="Password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
                    />
                    <SubmitButton>Create owner account</SubmitButton>
                </Form>
            </section>
        </>
    );

export interface LoginPageInput {
    path: string;
    next: string;
    email?: string | undefined;
    error?: string | undefined;
    notice?: string | undefined;
    showForgotPassword?: boolean | undefined;
}

export const renderLoginPage = ({
    path,
    next,
    email = "",
    error,
    notice,
    showForgotPassword = false,
}: LoginPageInput): string =>
    renderPage(
        path,
        "Log in to Raurus",
        <>
            <h1>Log in to Raurus</h1>
            <p className="muted">
                Sign in to edit this site and open the owner dashboard.
            </p>
            {notice === undefined ? null : <Notice message={notice} />}
            {error === undefined ? null : <Alert message={error} />}
            <section className="card">
                <Form action={`${path}/login`}>
                    <HiddenField name="next" defaultValue={next} />
                    <Field
                        label="Email"
                        name="email"
                        type="email"
                        defaultValue={email}
                        autoComplete="username"
                        maxLength={254}
                    />
                    <Field
                        label="Password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        maxLength={128}
                    />
                    <SubmitButton>Log in</SubmitButton>
                </Form>
                {showForgotPassword ? (
                    <p className="muted">
                        <a href={`${path}/forgot-password`}>Forgot password?</a>
                    </p>
                ) : null}
            </section>
        </>
    );

export interface ForgotPasswordPageInput {
    path: string;
    email?: string | undefined;
    error?: string | undefined;
}

export const renderForgotPasswordPage = ({
    path,
    email = "",
    error,
}: ForgotPasswordPageInput): string =>
    renderPage(
        path,
        "Recover your Raurus password",
        <>
            <h1>Recover your password</h1>
            <p className="muted">
                Enter the owner email address for this site. If it matches an
                account, we will send a one-time password reset link.
            </p>
            {error === undefined ? null : <Alert message={error} />}
            <section className="card">
                <Form action={`${path}/forgot-password`}>
                    <Field
                        label="Email"
                        name="email"
                        type="email"
                        defaultValue={email}
                        autoComplete="username"
                        maxLength={254}
                    />
                    <SubmitButton>Send reset link</SubmitButton>
                </Form>
                <p className="muted">
                    <a href={`${path}/login`}>Back to login</a>
                </p>
            </section>
        </>
    );

export interface ResetPasswordPageInput {
    path: string;
    token: string;
    error?: string | undefined;
}

export const renderResetPasswordPage = ({
    path,
    token,
    error,
}: ResetPasswordPageInput): string =>
    renderPage(
        path,
        "Reset your Raurus password",
        <>
            <h1>Reset your password</h1>
            <p className="muted">
                Enter a new password for the owner account. Resetting the
                password logs out existing sessions.
            </p>
            {error === undefined ? null : <Alert message={error} />}
            <section className="card">
                <Form action={`${path}/reset-password`}>
                    <HiddenField name="token" defaultValue={token} />
                    <Field
                        label="New password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
                    />
                    <SubmitButton>Update password</SubmitButton>
                </Form>
                <p className="muted">
                    <a href={`${path}/forgot-password`}>
                        Request a new reset link
                    </a>
                </p>
            </section>
        </>
    );

export interface DashboardPageInput {
    path: string;
    email: string;
}

export const renderDashboardPage = ({
    path,
    email,
}: DashboardPageInput): string =>
    renderPage(
        path,
        "Raurus dashboard",
        <div
            id="raurus-dashboard-root"
            data-admin-path={path}
            data-email={email}
        >
            <p className="muted">Loading dashboard…</p>
        </div>,
        true,
        true
    );

export interface NoticePageInput {
    path: string;
    title: string;
    message: string;
    link?: { href: string; label: string } | undefined;
}

export const renderNoticePage = ({
    path,
    title,
    message,
    link,
}: NoticePageInput): string =>
    renderPage(
        path,
        title,
        <>
            <h1>{title}</h1>
            <section className="card">
                <p>{message}</p>
                {link === undefined ? null : (
                    <p>
                        <a className="button primary" href={link.href}>
                            {link.label}
                        </a>
                    </p>
                )}
            </section>
        </>
    );

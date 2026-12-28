import {
    getRaurusDashboardMessages,
    RAURUS_MESSAGE_KEY_ENUM,
    translateRaurusMessage,
} from "@raurus/shared";
import type {
    RaurusMessageKey,
    RaurusMessageValues,
    RaurusTranslator,
} from "@raurus/shared";
import { createElement } from "react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ADMIN_BUTTON_VARIANT_ENUM } from "./constants";
import type { AdminButtonVariant } from "./constants";

type Copy = (key: RaurusMessageKey, values?: RaurusMessageValues) => string;

const createCopy: (translator: RaurusTranslator | undefined) => Copy =
    (translator) => (key, values) =>
        translateRaurusMessage(translator, key, values);

const Document = ({
    path,
    title,
    dashboard = false,
    wide = false,
    locale = "en",
    children,
}: {
    path: string;
    title: string;
    dashboard?: boolean;
    wide?: boolean;
    locale?: string;
    children: ReactNode;
}) => (
    <html lang={locale} className="dark">
        {createElement(
            "head",
            null,
            <meta charSet="utf-8" />,
            <meta
                name="viewport"
                content="width=device-width, initial-scale=1"
            />,
            <meta name="referrer" content="same-origin" />,
            <title>{title}</title>,
            <link rel="stylesheet" href={`${path}/style.css`} />
        )}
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
    wide = false,
    locale?: string
) =>
    `<!doctype html>${renderToStaticMarkup(
        <Document
            path={path}
            title={title}
            dashboard={dashboard}
            wide={wide}
            {...(locale === undefined ? {} : { locale })}
        >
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
    variant = ADMIN_BUTTON_VARIANT_ENUM.PRIMARY,
}: {
    children: ReactNode;
    variant?: AdminButtonVariant;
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
    email?: string | undefined;
    error?: string | undefined;
    locale?: string | undefined;
    translator?: RaurusTranslator | undefined;
}

export const renderSetupPage = ({
    path,
    token,
    email = "",
    error,
    locale,
    translator,
}: SetupPageInput) => {
    const t = createCopy(translator);

    return renderPage(
        path,
        t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_SETUP_TITLE),
        <>
            <h1>{t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_SETUP_TITLE)}</h1>
            <p className="muted">
                {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_SETUP_DESCRIPTION)}
            </p>
            {error === undefined ? null : <Alert message={error} />}
            <section className="card">
                <Form action={`${path}/setup`}>
                    <Field
                        label={t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_SETUP_TOKEN)}
                        name="token"
                        defaultValue={token}
                        autoComplete="off"
                    />
                    <Field
                        label={t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_EMAIL)}
                        name="email"
                        type="email"
                        defaultValue={email}
                        autoComplete="username"
                        maxLength={254}
                    />
                    <Field
                        label={t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_PASSWORD)}
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
                    />
                    <SubmitButton>
                        {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_CREATE_OWNER)}
                    </SubmitButton>
                </Form>
            </section>
        </>,
        false,
        false,
        locale
    );
};

export interface LoginPageInput {
    path: string;
    next: string;
    email?: string | undefined;
    error?: string | undefined;
    notice?: string | undefined;
    showForgotPassword?: boolean | undefined;
    locale?: string | undefined;
    translator?: RaurusTranslator | undefined;
}

export const renderLoginPage = ({
    path,
    next,
    email = "",
    error,
    notice,
    showForgotPassword = false,
    locale,
    translator,
}: LoginPageInput) => {
    const t = createCopy(translator);

    return renderPage(
        path,
        t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_LOGIN_TITLE),
        <>
            <h1>{t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_LOGIN_TITLE)}</h1>
            <p className="muted">
                {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_LOGIN_DESCRIPTION)}
            </p>
            {notice === undefined ? null : <Notice message={notice} />}
            {error === undefined ? null : <Alert message={error} />}
            <section className="card">
                <Form action={`${path}/login`}>
                    <HiddenField name="next" defaultValue={next} />
                    <Field
                        label={t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_EMAIL)}
                        name="email"
                        type="email"
                        defaultValue={email}
                        autoComplete="username"
                        maxLength={254}
                    />
                    <Field
                        label={t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_PASSWORD)}
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        maxLength={128}
                    />
                    <SubmitButton>
                        {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_LOGIN_SUBMIT)}
                    </SubmitButton>
                </Form>
                {showForgotPassword ? (
                    <p className="muted">
                        <a href={`${path}/forgot-password`}>
                            {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_FORGOT_PASSWORD)}
                        </a>
                    </p>
                ) : null}
            </section>
        </>,
        false,
        false,
        locale
    );
};

export interface ForgotPasswordPageInput {
    path: string;
    email?: string | undefined;
    error?: string | undefined;
    locale?: string | undefined;
    translator?: RaurusTranslator | undefined;
}

export const renderForgotPasswordPage = ({
    path,
    email = "",
    error,
    locale,
    translator,
}: ForgotPasswordPageInput) => {
    const t = createCopy(translator);

    return renderPage(
        path,
        t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_FORGOT_TITLE),
        <>
            <h1>{t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_FORGOT_HEADING)}</h1>
            <p className="muted">
                {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_FORGOT_DESCRIPTION)}
            </p>
            {error === undefined ? null : <Alert message={error} />}
            <section className="card">
                <Form action={`${path}/forgot-password`}>
                    <Field
                        label={t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_EMAIL)}
                        name="email"
                        type="email"
                        defaultValue={email}
                        autoComplete="username"
                        maxLength={254}
                    />
                    <SubmitButton>
                        {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_SEND_RESET_LINK)}
                    </SubmitButton>
                </Form>
                <p className="muted">
                    <a href={`${path}/login`}>
                        {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_BACK_TO_LOGIN)}
                    </a>
                </p>
            </section>
        </>,
        false,
        false,
        locale
    );
};

export interface ResetPasswordPageInput {
    path: string;
    token: string;
    error?: string | undefined;
    locale?: string | undefined;
    translator?: RaurusTranslator | undefined;
}

export const renderResetPasswordPage = ({
    path,
    token,
    error,
    locale,
    translator,
}: ResetPasswordPageInput) => {
    const t = createCopy(translator);

    return renderPage(
        path,
        t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_RESET_TITLE),
        <>
            <h1>{t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_RESET_HEADING)}</h1>
            <p className="muted">
                {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_RESET_DESCRIPTION)}
            </p>
            {error === undefined ? null : <Alert message={error} />}
            <section className="card">
                <Form action={`${path}/reset-password`}>
                    <HiddenField name="token" defaultValue={token} />
                    <Field
                        label={t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_NEW_PASSWORD)}
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
                    />
                    <SubmitButton>
                        {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_UPDATE_PASSWORD)}
                    </SubmitButton>
                </Form>
                <p className="muted">
                    <a href={`${path}/forgot-password`}>
                        {t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_REQUEST_NEW_RESET)}
                    </a>
                </p>
            </section>
        </>,
        false,
        false,
        locale
    );
};

export interface DashboardPageInput {
    path: string;
    email: string;
    viewSiteHref?: string | undefined;
    locale?: string | undefined;
    translator?: RaurusTranslator | undefined;
}

export const renderDashboardPage = ({
    path,
    email,
    viewSiteHref = "/",
    locale,
    translator,
}: DashboardPageInput) => {
    const t = createCopy(translator);
    const messages = getRaurusDashboardMessages(translator);

    return renderPage(
        path,
        t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_DOCUMENT_TITLE),
        <div
            id="raurus-dashboard-root"
            data-admin-path={path}
            data-email={email}
            data-view-site-href={viewSiteHref}
            data-raurus-messages={JSON.stringify(messages)}
        >
            <p className="muted">
                {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_LOADING)}
            </p>
        </div>,
        true,
        true,
        locale
    );
};

export interface NoticePageInput {
    path: string;
    title: string;
    message: string;
    link?: { href: string; label: string } | undefined;
    locale?: string | undefined;
}

export const renderNoticePage = ({
    path,
    title,
    message,
    link,
    locale,
}: NoticePageInput) =>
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
        </>,
        false,
        false,
        locale
    );

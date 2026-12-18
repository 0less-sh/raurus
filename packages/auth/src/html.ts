const PAGE_STYLE = `
:root { color-scheme: light; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; background: #fafafa; color: #18181b; }
main { width: min(100% - 2rem, 42rem); margin: 0 auto; padding: 3.5rem 0; }
header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 2rem; }
h1 { margin: 0; font-size: 1.5rem; letter-spacing: -0.02em; }
h2 { margin: 0 0 0.75rem; font-size: 1rem; }
p { line-height: 1.6; }
.muted { color: #71717a; font-size: 0.875rem; }
.card { background: #fff; border: 1px solid #e4e4e7; border-radius: 0.875rem; padding: 1.25rem; box-shadow: 0 1px 2px rgb(0 0 0 / 0.04); }
form.stack { display: flex; flex-direction: column; gap: 1rem; }
label { display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.875rem; font-weight: 600; color: #3f3f46; }
input { height: 2.5rem; border: 1px solid #d4d4d8; border-radius: 0.55rem; padding: 0 0.75rem; font: inherit; font-weight: 400; background: #fff; }
input:focus { outline: 2px solid #3b82f6; outline-offset: 1px; border-color: #3b82f6; }
button, a.button { display: inline-flex; align-items: center; justify-content: center; height: 2.5rem; border-radius: 0.55rem; border: 0; padding: 0 1rem; font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; text-decoration: none; }
button.primary, a.button.primary { background: #2563eb; color: #fff; }
button.primary:hover, a.button.primary:hover { background: #1d4ed8; }
button.secondary { background: #fff; color: #3f3f46; border: 1px solid #d4d4d8; }
.alert { margin: 0 0 1rem; border: 1px solid #fecaca; background: #fef2f2; color: #991b1b; border-radius: 0.55rem; padding: 0.75rem; font-size: 0.875rem; }
.notice { margin: 0 0 1rem; border: 1px solid #bbf7d0; background: #f0fdf4; color: #166534; border-radius: 0.55rem; padding: 0.75rem; font-size: 0.875rem; }
.muted a { color: #2563eb; text-decoration: none; }
.muted a:hover { text-decoration: underline; }
.layout { display: grid; grid-template-columns: minmax(12rem, 15rem) 1fr; gap: 1.5rem; align-items: start; }
@media (max-width: 720px) { .layout { grid-template-columns: 1fr; } }
nav.pages ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.25rem; }
nav.pages a { display: flex; justify-content: space-between; gap: 0.5rem; border-radius: 0.55rem; padding: 0.55rem 0.7rem; color: #3f3f46; text-decoration: none; font-size: 0.875rem; }
nav.pages a:hover, nav.pages a[aria-current="page"] { background: #f4f4f5; color: #18181b; }
nav.pages span.count { color: #71717a; font-variant-numeric: tabular-nums; }
.placeholder-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
.placeholder { border: 1px solid #e4e4e7; border-radius: 0.75rem; padding: 0.9rem; background: #fff; }
.placeholder-header { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.4rem; }
.placeholder-id { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.75rem; font-weight: 600; overflow-wrap: anywhere; }
.badge { border: 1px solid #e4e4e7; border-radius: 999px; padding: 0.1rem 0.5rem; font-size: 0.65rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #52525b; }
.placeholder-content { margin: 0; font-size: 0.875rem; color: #52525b; overflow-wrap: anywhere; }
.topnav { display: flex; align-items: center; gap: 1rem; font-size: 0.875rem; }
.topnav a { color: #2563eb; text-decoration: none; }
.topnav a:hover { text-decoration: underline; }
.empty { color: #71717a; font-size: 0.875rem; }
`;

const escapeHtml = (value: string): string =>
    value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

interface PageOptions {
    title: string;
    body: string;
}

const renderDocument = ({ title, body }: PageOptions): string =>
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="same-origin">
<title>${escapeHtml(title)}</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>`;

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
    renderDocument({
        title: "Set up Raurus",
        body: `<h1>Set up Raurus</h1>
<p class="muted">Create the owner account for this site. This setup page works once and closes after the first user is created.</p>
${error === undefined ? "" : `<p class="alert" role="alert">${escapeHtml(error)}</p>`}
<section class="card">
<form class="stack" method="post" action="${escapeHtml(path)}/setup">
<label>Setup token <input name="token" type="text" value="${escapeHtml(token)}" autocomplete="off" required></label>
<label>Name <input name="name" type="text" value="${escapeHtml(name)}" autocomplete="name" maxlength="100" required></label>
<label>Email <input name="email" type="email" value="${escapeHtml(email)}" autocomplete="username" maxlength="254" required></label>
<label>Password <input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>
<button class="primary" type="submit">Create owner account</button>
</form>
</section>`,
    });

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
    renderDocument({
        title: "Log in to Raurus",
        body: `<h1>Log in to Raurus</h1>
<p class="muted">Sign in to edit this site and open the owner dashboard.</p>
${notice === undefined ? "" : `<p class="notice" role="status">${escapeHtml(notice)}</p>`}
${error === undefined ? "" : `<p class="alert" role="alert">${escapeHtml(error)}</p>`}
<section class="card">
<form class="stack" method="post" action="${escapeHtml(path)}/login">
<input type="hidden" name="next" value="${escapeHtml(next)}">
<label>Email <input name="email" type="email" value="${escapeHtml(email)}" autocomplete="username" maxlength="254" required></label>
<label>Password <input name="password" type="password" autocomplete="current-password" maxlength="128" required></label>
<button class="primary" type="submit">Log in</button>
</form>
${showForgotPassword ? `<p class="muted"><a href="${escapeHtml(path)}/forgot-password">Forgot password?</a></p>` : ""}
</section>`,
    });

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
    renderDocument({
        title: "Recover your Raurus password",
        body: `<h1>Recover your password</h1>
<p class="muted">Enter the owner email address for this site. If it matches an account, we will send a one-time password reset link.</p>
${error === undefined ? "" : `<p class="alert" role="alert">${escapeHtml(error)}</p>`}
<section class="card">
<form class="stack" method="post" action="${escapeHtml(path)}/forgot-password">
<label>Email <input name="email" type="email" value="${escapeHtml(email)}" autocomplete="username" maxlength="254" required></label>
<button class="primary" type="submit">Send reset link</button>
</form>
<p class="muted"><a href="${escapeHtml(path)}/login">Back to login</a></p>
</section>`,
    });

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
    renderDocument({
        title: "Reset your Raurus password",
        body: `<h1>Reset your password</h1>
<p class="muted">Enter a new password for the owner account. Resetting the password logs out existing sessions.</p>
${error === undefined ? "" : `<p class="alert" role="alert">${escapeHtml(error)}</p>`}
<section class="card">
<form class="stack" method="post" action="${escapeHtml(path)}/reset-password">
<input type="hidden" name="token" value="${escapeHtml(token)}">
<label>New password <input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>
<button class="primary" type="submit">Update password</button>
</form>
<p class="muted"><a href="${escapeHtml(path)}/forgot-password">Request a new reset link</a></p>
</section>`,
    });

export interface DashboardPageInput {
    path: string;
    email: string;
    pages: readonly { pageId: string; placeholderCount: number }[];
    selectedPageId: string | null;
    placeholders: readonly {
        placeholder_id: string;
        type: string;
        summary: string;
    }[];
}

export const renderDashboardPage = ({
    path,
    email,
    pages,
    selectedPageId,
    placeholders,
}: DashboardPageInput): string => {
    const pageLinks = pages
        .map((page) => {
            const params = new URLSearchParams({ page: page.pageId });
            const current =
                page.pageId === selectedPageId ? ' aria-current="page"' : "";
            return `<li><a href="${escapeHtml(path)}/dashboard?${params.toString()}"${current}><span>${escapeHtml(page.pageId)}</span><span class="count">${page.placeholderCount}</span></a></li>`;
        })
        .join("");

    const placeholderItems = placeholders
        .map(
            (placeholder) =>
                `<li class="placeholder"><div class="placeholder-header"><span class="placeholder-id">${escapeHtml(placeholder.placeholder_id)}</span><span class="badge">${escapeHtml(placeholder.type)}</span></div><p class="placeholder-content">${escapeHtml(placeholder.summary)}</p></li>`
        )
        .join("");

    const selectedTitle =
        selectedPageId === null
            ? "Placeholders"
            : `Placeholders on ${escapeHtml(selectedPageId)}`;

    return renderDocument({
        title: "Raurus dashboard",
        body: `<header><div><h1>Raurus dashboard</h1><p class="muted" style="margin: 0.25rem 0 0">Signed in as ${escapeHtml(email)}</p></div><div class="topnav"><a href="/">View site</a><form method="post" action="${escapeHtml(path)}/logout"><button class="secondary" type="submit">Log out</button></form></div></header>
<div class="layout">
<nav class="pages" aria-label="Pages"><h2>Pages</h2>${
            pages.length === 0
                ? '<p class="empty">No saved Placeholders yet.</p>'
                : `<ul>${pageLinks}</ul>`
        }</nav>
<section aria-labelledby="placeholders-heading"><h2 id="placeholders-heading">${selectedTitle}</h2>${
            placeholders.length === 0
                ? '<p class="empty">This page has no Placeholders saved yet.</p>'
                : `<ul class="placeholder-list">${placeholderItems}</ul>`
        }</section>
</div>`,
    });
};

export interface NoticePageInput {
    title: string;
    message: string;
    link?: { href: string; label: string } | undefined;
}

export const renderNoticePage = ({
    title,
    message,
    link,
}: NoticePageInput): string =>
    renderDocument({
        title,
        body: `<h1>${escapeHtml(title)}</h1>
<section class="card">
<p>${escapeHtml(message)}</p>
${link === undefined ? "" : `<p><a class="button primary" href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>`}
</section>`,
    });

export { escapeHtml };

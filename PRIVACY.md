# Privacy policy

CC Shield is a personal experimental open-source tool operated locally by
its user. The project does not operate a telemetry or configuration-upload
service. This policy covers CC Shield, not software launched through it.

## Local data

Your proxy URL, optional proxy credentials, network rules, monitoring options,
and launch commands are stored in your Windows user profile under
`.cc-shield/config.json`. Alternative data directories can be explicitly
selected using `SHIELD_DATA_DIR`.

Proxy credentials are masked in the page and state responses. They remain
present in your local configuration and in the environment of managed
processes that need them. Do not share those files or process environments.
CC Shield does not import proxy subscriptions, browser profiles, or account
cookies. The program's local service binds to `127.0.0.1`.

## Network requests you enable

When you request an exit check or a managed launch, CC Shield queries
`https://ipwho.is/` through your configured proxy and through the default
route, as appropriate for your selected mode. If monitoring is enabled,
these checks are repeated at your selected interval while a managed process
is running. The receiving IP metadata service sees the corresponding public
exit IP and ordinary connection metadata. A direct comparison intentionally
contacts that service through the default route, which may reveal your ISP
IP if a VPN has not taken over that route.

The application does not include proxy passwords, launch commands, or the
configuration file in these lookup requests. A remote proxy you configure
will necessarily receive its own connection and authentication traffic.

The browser diagnostics buttons open `https://browserleaks.com/webrtc` and
`https://dnsleaktest.com` only when clicked. These independent sites apply
their own privacy policies and can observe the network/browser information
needed for the tests you run there. Visiting the GitHub project or downloading
updates is also subject to GitHub's privacy policy.

## No background analytics

CC Shield has no analytics SDK, account-registration requirement, advertising,
automatic update download, or maintainer-operated collection endpoint.
Saved settings alone do not initiate checks: the user must request a check,
start a managed program, or enable monitoring during managed operation.

Programs launched through CC Shield may make their own network requests and
store their own data. Consult the policies of those programs and services.

## Deleting data and uninstalling

Stop any managed programs using the app, then close the `CC-Shield.exe`
background process in Windows Task Manager. Delete the EXE and, if desired,
the `.cc-shield` directory in your user profile, including any configuration
backups you made. No proxy software or VPN configuration is uninstalled or
changed by deleting CC Shield.

For project questions, use the public GitHub repository:
https://github.com/cenly08-sudo/CC-Shield/issues

Never include proxy credentials, private keys, or personal configuration
files in a public issue.

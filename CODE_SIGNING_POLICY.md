# Code signing policy

CC Shield is a personal experimental open-source project maintained by
[cenly08-sudo](https://github.com/cenly08-sudo), licensed under MIT.

## Current status

We are preparing an application for the free SignPath Foundation open-source
program. No approval, signing certificate, or signing sponsorship has been
obtained. The currently published Windows EXE is unsigned. A published
SHA-256 checksum verifies file contents and is not a publisher certificate.

If the project is accepted and signing is enabled, the attribution will be:

> Free code signing provided by [SignPath.io](https://signpath.io/),
> certificate by [SignPath Foundation](https://signpath.org/).

This attribution describes the intended program, not an existing endorsement.
Under that program the certificate publisher would be SignPath Foundation,
not the maintainer's personal name or a company owned by the maintainer.

## Maintainer roles

- Author and committer: [cenly08-sudo](https://github.com/cenly08-sudo).
- Reviewer of contributions: [cenly08-sudo](https://github.com/cenly08-sudo).
- Proposed signing approver: [cenly08-sudo](https://github.com/cenly08-sudo).

Contributions are reviewed before inclusion. Multi-factor authentication is
required for repository and signing access before signing is activated;
enrollment has not been verified as part of the current preparation.

## Build and release provenance

The [Windows build workflow](.github/workflows/build.yml) builds from the
checked-out Git commit on a standard GitHub-hosted Windows runner. Dependencies
are installed from `package-lock.json`; referenced GitHub Actions are pinned
to commit hashes. The build adds CC Shield product/version metadata, checks
the packaged program with a fresh local configuration, and uploads an
unsigned EXE with license notices and SHA-256 checksums.

The workflow does not currently request signatures or hold signing keys.
If accepted, SignPath project identifiers and approval policies will be
configured separately, with manual release approval and verification of
signed output before publication. Signing keys and credentials never belong
in this repository. Third-party components retain their own licenses; see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Privacy

See [PRIVACY.md](PRIVACY.md) for local configuration, user-triggered network
checks, optional scheduled checks, and third-party browser diagnostics.
CC Shield does not upload the user's proxy configuration or run telemetry.
IP metadata requests occur only when requested by the user or as part of
the monitoring and managed-launch functions the user enables.

## Verification

The current release is unsigned. For any future signed release, check
Authenticode validity, the published certificate subject, and the release
checksum. Checksum files are regenerated after signing, since signing changes
the EXE bytes. Do not treat an unsigned build artifact as a signed release.

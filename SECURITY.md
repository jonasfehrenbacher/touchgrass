# Security Policy

The security and privacy of touchgrass users matter. Thank you for helping identify and resolve potential vulnerabilities responsibly.

## Supported Versions

Security fixes are prioritized for the latest stable release of touchgrass on Windows and Linux.

| Version | Security support |
| --- | --- |
| [Latest stable release](https://github.com/jonasfehrenbacher/touchgrass/releases/latest) | Supported |
| Older releases | Upgrade recommended |
| Development builds | Best effort |

Users are encouraged to keep touchgrass up to date. Older versions do not receive guaranteed backports of security fixes.

## Reporting a Vulnerability

If you discover a potential security vulnerability in touchgrass, please report it privately through [GitHub Security Advisories](https://github.com/jonasfehrenbacher/touchgrass/security/advisories/new).

If the private reporting form is unavailable, contact the [maintainer](https://github.com/jonasfehrenbacher) using any private contact method listed on the profile. Do not include vulnerability details in a public request for contact.

**Do not report undisclosed vulnerabilities through public GitHub Issues, Discussions, or pull requests.**

To help investigate your report, please include:

- A short description of the vulnerability and its potential impact.
- The affected touchgrass version and operating system.
- Relevant configuration, prerequisites, and steps to reproduce the issue.
- A minimal, non-destructive proof of concept, if available.
- Any relevant log excerpts or screenshots with personal information removed.
- Suggested mitigations or fixes, if you have identified any.

Please do not include passwords, tokens, private keys, or other sensitive information in your report.

## Scope

Security reports may include issues such as:

- Unintended access to local files or disclosure of user data.
- Unsafe handling of configuration files, persisted workday data, or other inputs.
- Unexpected command execution or unsafe frontend-to-native communication through Tauri.
- Vulnerabilities in desktop integration, permissions, or startup behavior.
- Supply-chain risks affecting dependencies, official builds, or release artifacts.
- Dependency vulnerabilities that have a plausible impact on touchgrass users.

Normal application bugs, visual issues, feature requests, and configuration questions should be submitted through [GitHub Issues](https://github.com/jonasfehrenbacher/touchgrass/issues) or [Discussions](https://github.com/jonasfehrenbacher/touchgrass/discussions).

## Responsible Disclosure

Please:

- Test only on systems and installations you own or have explicit permission to test.
- Avoid accessing other people's data or disrupting services.
- Keep vulnerability details private while a fix or mitigation is being investigated.
- Coordinate disclosure with the maintainer so users have an opportunity to update.

The maintainer will review reports, assess their impact, and work toward an appropriate fix or mitigation. A public security advisory may be published when appropriate. Response and resolution times depend on the severity and complexity of the issue and maintainer availability.

## Privacy and Local Data

touchgrass is designed to work offline and stores configuration, active workday state, and logs locally.

Please review and redact these files before sharing them in a report. See the [README](README.md) for their locations on Windows and Linux.

For your own security, obtain touchgrass from the project's [official GitHub releases](https://github.com/jonasfehrenbacher/touchgrass/releases) or build it from the official source repository.

---

Thank you for helping keep touchgrass safe. 🌱

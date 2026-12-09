# StadiaRef 3.6.0

**The `titan` and `record` profiles now match Titan 3.8 and SDS 3.8.**

## What's new

- **Titan element roles.** `richtext`, `img`, `button`, `embed`, `video`, `nav`, `product`, `products`, `meta`, `spec` and `item` are element nouns now, so `hom-hero-richtext-01-01-body` reads as an element, as Titan files it.
- **Bare `loop` and `form` wrappers are blocks,** such as `pdp-related-loop`.
- **Record addresses are checked as SDS checks them.** A tenant is one segment of 2 to 12 letters and digits with at least one letter, and a sequence number has at most 12 digits. SDS's address vectors ship as a test fixture.

## Upgrading

One behaviour change: a record address with a hyphenated tenant, such as `acme-north-inv-0007`, is now refused, as SDS refuses it. Core spec 1.3 treats this as a fix, since SDS never accepted those addresses. Otherwise update the package (`npm install --save-dev stadiaref@3.6.0`) or the WordPress plugin as usual.

The full list of changes is in the [changelog](https://github.com/segurudigital/stadiaref/blob/main/CHANGELOG.md).

## Assets

- `stadiaref.min.js`: the script-tag build
- `stadiaref-wp-v3.6.0.zip`: the WordPress plugin
- `seguru-debug-toolbar-wp-v2.5.1.zip`: the last Seguru Debug Toolbar release, for sites still on 2.x
